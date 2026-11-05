import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Subject } from 'rxjs';
import { TipoNotificacao, type Mensagem } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { AgrupadorMensagensEmailService } from '../../emails/service/agrupador-mensagens-email.service';
import { ChatRepository, type ContextoConversa } from '../repository/chat.repository';
import { LimiteEnvio } from './limite-envio';
import { PresencaService, salaDaConversa } from './presenca.service';

export type PapelChat = 'ORGANIZADOR' | 'FORNECEDOR';

export interface MensagemPublica {
  id: string;
  solicitacaoId: string;
  autor: PapelChat;
  texto: string | null;
  ocultada?: boolean;
  criadoEm: Date;
  lidaEm: Date | null;
}

export interface PaginaMensagens {
  dados: MensagemPublica[];
  /** Id da mensagem mais antiga desta página, se houver mais antigas; senão null. */
  proximoCursor: string | null;
  podeEscrever: boolean;
  silenciada: boolean;
  /** Quem conversa (nome e foto, para os avatares): o fornecedor usa a logo da loja e, sem ela, a foto da conta. */
  participantes: {
    ORGANIZADOR: { nome: string; fotoUrl: string | null };
    FORNECEDOR: { nome: string; fotoUrl: string | null };
  };
}

export interface AcessoConversa {
  solicitacaoId: string;
  papel: PapelChat;
  podeEscrever: boolean;
  contexto: ContextoConversa;
}

export const LIMITE_PADRAO_PAGINA = 30;
export const TAMANHO_MAXIMO_TEXTO = 2000;

@Injectable()
export class ChatService {
  /** Novas mensagens e leituras, para o gateway repassar às salas (HTTP e socket seguem o mesmo caminho). */
  readonly novasMensagens$ = new Subject<MensagemPublica>();
  readonly leituras$ = new Subject<{ solicitacaoId: string; por: PapelChat }>();

  private readonly limite = new LimiteEnvio(20, 60_000);

  constructor(
    private readonly repo: ChatRepository,
    private readonly presenca: PresencaService,
    private readonly notificacoes: NotificacoesService,
    private readonly prisma: PrismaService,
    @Optional() private readonly agrupadorEmail?: AgrupadorMensagensEmailService,
  ) {}

  /** Só o organizador dono do evento e o fornecedor destinatário têm acesso; qualquer outro caso é "não existe". */
  async obterAcesso(usuarioId: string, solicitacaoId: string): Promise<AcessoConversa | null> {
    const contexto = await this.repo.buscarContexto(solicitacaoId);
    if (!contexto) return null;
    let papel: PapelChat;
    if (contexto.evento.organizadorId === usuarioId) papel = 'ORGANIZADOR';
    else if (contexto.perfilFornecedor.usuarioId === usuarioId) papel = 'FORNECEDOR';
    else return null;
    return { solicitacaoId, papel, podeEscrever: contexto.evento.status !== 'CANCELADO', contexto };
  }

  private async exigirAcesso(usuarioId: string, solicitacaoId: string): Promise<AcessoConversa> {
    const acesso = await this.obterAcesso(usuarioId, solicitacaoId);
    if (!acesso) throw new NotFoundException('Conversa não encontrada');
    return acesso;
  }

  async listar(usuarioId: string, solicitacaoId: string, antes?: string, limite?: number): Promise<PaginaMensagens> {
    const acesso = await this.exigirAcesso(usuarioId, solicitacaoId);
    if (antes && !(await this.repo.existeNaConversa(solicitacaoId, antes))) {
      throw new BadRequestException('Cursor inválido');
    }
    const tamanho = Math.min(Math.max(limite ?? LIMITE_PADRAO_PAGINA, 1), 50);
    const registros = await this.repo.listarAntesDe(solicitacaoId, antes, tamanho + 1);
    const haMais = registros.length > tamanho;
    const pagina = registros.slice(0, tamanho).reverse();

    const conversaSilenciada = this.prisma
      ? await this.prisma.conversaSilenciada.findUnique({
          where: {
            usuarioId_solicitacaoId: {
              usuarioId,
              solicitacaoId,
            },
          },
        })
      : null;

    return {
      dados: pagina.map((m) => this.projetar(m, acesso.contexto)),
      proximoCursor: haMais ? pagina[0].id : null,
      podeEscrever: acesso.podeEscrever,
      silenciada: Boolean(conversaSilenciada),
      participantes: {
        ORGANIZADOR: { nome: acesso.contexto.evento.organizador.nome, fotoUrl: acesso.contexto.evento.organizador.fotoUrl },
        FORNECEDOR: {
          nome: acesso.contexto.perfilFornecedor.nomeComercial,
          fotoUrl: acesso.contexto.perfilFornecedor.logoUrl ?? acesso.contexto.perfilFornecedor.usuario.fotoUrl,
        },
      },
    };
  }

  async enviar(usuarioId: string, solicitacaoId: string, textoBruto: string): Promise<MensagemPublica> {
    const acesso = await this.exigirAcesso(usuarioId, solicitacaoId);
    const texto = typeof textoBruto === 'string' ? textoBruto.trim() : '';
    if (texto.length < 1 || texto.length > TAMANHO_MAXIMO_TEXTO) {
      throw new BadRequestException(`A mensagem deve ter entre 1 e ${TAMANHO_MAXIMO_TEXTO} caracteres`);
    }
    if (!acesso.podeEscrever) {
      throw new ConflictException('Esta conversa está encerrada: o evento foi cancelado');
    }
    if (!this.limite.permitir(usuarioId)) {
      throw new HttpException('Muitas mensagens em pouco tempo. Aguarde um instante.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const criada = await this.repo.criar(solicitacaoId, usuarioId, texto);
    const publica = this.projetar(criada, acesso.contexto);
    this.novasMensagens$.next(publica);
    await this.notificarOutraParte(acesso, usuarioId).catch(() => undefined);
    await this.agrupadorEmail?.processarNovaMensagem(solicitacaoId, usuarioId).catch(() => undefined);
    return publica;
  }

  async marcarLidas(usuarioId: string, solicitacaoId: string): Promise<void> {
    const acesso = await this.exigirAcesso(usuarioId, solicitacaoId);
    const res = await this.repo.marcarLidas(solicitacaoId, usuarioId, new Date());
    if (res.count > 0) this.leituras$.next({ solicitacaoId, por: acesso.papel });
  }

  /** Notifica só se a outra parte não está conectada na conversa e se não há notificação de chat pendente. */
  private async notificarOutraParte(acesso: AcessoConversa, autorId: string): Promise<void> {
    const { contexto } = acesso;
    const destinatarioId =
      acesso.papel === 'ORGANIZADOR' ? contexto.perfilFornecedor.usuarioId : contexto.evento.organizadorId;
    if (destinatarioId === autorId) return;

    const silenciada = await this.prisma.conversaSilenciada.findUnique({
      where: {
        usuarioId_solicitacaoId: {
          usuarioId: destinatarioId,
          solicitacaoId: acesso.solicitacaoId,
        },
      },
    });
    if (silenciada) return;

    if (this.presenca.estaConectado(salaDaConversa(acesso.solicitacaoId), destinatarioId)) return;

    const link =
      acesso.papel === 'ORGANIZADOR'
        ? `/fornecedor/solicitacoes/${acesso.solicitacaoId}`
        : `/organizador/solicitacoes/${acesso.solicitacaoId}`;
    if (await this.notificacoes.temNaoLida(destinatarioId, TipoNotificacao.MENSAGEM_RECEBIDA, link)) return;

    const quem = acesso.papel === 'ORGANIZADOR' ? 'O organizador' : contexto.perfilFornecedor.nomeComercial;
    await this.notificacoes.notificar({
      usuarioId: destinatarioId,
      tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
      titulo: 'Nova mensagem',
      mensagem: `${quem} enviou uma mensagem na conversa do evento "${contexto.evento.nome.slice(0, 120)}".`,
      link,
    });
  }

  private projetar(m: Mensagem, contexto: ContextoConversa): MensagemPublica {
    const ocultada = Boolean(m.ocultadaEm);
    return {
      id: m.id,
      solicitacaoId: m.solicitacaoId,
      autor: m.autorId === contexto.evento.organizadorId ? 'ORGANIZADOR' : 'FORNECEDOR',
      texto: ocultada ? null : m.texto,
      ocultada,
      criadoEm: m.criadoEm,
      lidaEm: m.lidaEm,
    };
  }
}
