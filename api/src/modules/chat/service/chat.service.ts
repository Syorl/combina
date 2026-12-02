import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Readable } from 'node:stream';
import { Subject } from 'rxjs';
import { TipoAnexoMensagem, TipoNotificacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { AgrupadorMensagensEmailService } from '../../emails/service/agrupador-mensagens-email.service';
import { ChatRepository, type ContextoConversa, type MensagemComAnexos } from '../repository/chat.repository';
import {
  ArmazenamentoAnexosService,
  MAXIMO_ANEXOS_POR_MENSAGEM,
  sanitizarNomeArquivo,
  type AnexoProcessado,
} from './armazenamento-anexos.service';
import { LimiteEnvio } from './limite-envio';
import { PresencaService, salaDaConversa } from './presenca.service';

export type PapelChat = 'ORGANIZADOR' | 'FORNECEDOR';

export interface AnexoMensagemPublico {
  id: string;
  tipo: TipoAnexoMensagem;
  nome: string;
  tamanho: number;
  largura?: number;
  altura?: number;
}

export interface MensagemPublica {
  id: string;
  solicitacaoId: string;
  autor: PapelChat;
  texto: string | null;
  ocultada?: boolean;
  criadoEm: Date;
  lidaEm: Date | null;
  anexos: AnexoMensagemPublico[];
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

export interface ArquivoAnexoAberto {
  fluxo: Readable;
  tamanho: number;
  mimeType: string;
  nomeDownload: string;
  tipo: TipoAnexoMensagem;
}

export const LIMITE_PADRAO_PAGINA = 30;
export const TAMANHO_MAXIMO_TEXTO = 2000;

@Injectable()
export class ChatService {
  /** Novas mensagens e leituras, para o gateway repassar às salas (HTTP e socket seguem o mesmo caminho). */
  readonly novasMensagens$ = new Subject<MensagemPublica>();
  readonly leituras$ = new Subject<{ solicitacaoId: string; por: PapelChat }>();

  private readonly limite = new LimiteEnvio(20, 60_000);
  private readonly limiteAnexos = new LimiteEnvio(20, 60_000);

  constructor(
    private readonly repo: ChatRepository,
    private readonly presenca: PresencaService,
    private readonly notificacoes: NotificacoesService,
    private readonly prisma: PrismaService,
    private readonly armazenamento: ArmazenamentoAnexosService,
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

  async enviar(
    usuarioId: string,
    solicitacaoId: string,
    textoBruto?: string,
    arquivosBrutos?: Express.Multer.File[],
  ): Promise<MensagemPublica> {
    const acesso = await this.exigirAcesso(usuarioId, solicitacaoId);
    const texto = typeof textoBruto === 'string' ? textoBruto.trim() : '';
    const arquivos = arquivosBrutos ?? [];

    if (arquivos.length > MAXIMO_ANEXOS_POR_MENSAGEM) {
      throw new BadRequestException(`A mensagem pode ter no máximo ${MAXIMO_ANEXOS_POR_MENSAGEM} anexos.`);
    }

    if (texto.length === 0 && arquivos.length === 0) {
      throw new BadRequestException('A mensagem deve conter texto ou pelo menos um anexo.');
    }

    if (texto.length > TAMANHO_MAXIMO_TEXTO) {
      throw new BadRequestException(`A mensagem deve ter no máximo ${TAMANHO_MAXIMO_TEXTO} caracteres.`);
    }

    if (!acesso.podeEscrever) {
      throw new ConflictException('Esta conversa está encerrada: o evento foi cancelado');
    }

    if (!this.limite.permitir(usuarioId)) {
      throw new HttpException('Muitas mensagens em pouco tempo. Aguarde um instante.', HttpStatus.TOO_MANY_REQUESTS);
    }

    if (arquivos.length > 0 && !this.limiteAnexos.permitir(usuarioId)) {
      throw new HttpException('Muitos anexos enviados em pouco tempo. Aguarde um instante.', HttpStatus.TOO_MANY_REQUESTS);
    }

    // Processa os anexos recebidos
    const anexosProcessados: AnexoProcessado[] = [];
    for (const arq of arquivos) {
      const processado = await this.armazenamento.processarArquivo(arq);
      anexosProcessados.push(processado);
    }

    // Grava no disco
    if (anexosProcessados.length > 0) {
      await this.armazenamento.gravarEmDisco(anexosProcessados);
    }

    try {
      const criada = await this.repo.criarComAnexos(
        solicitacaoId,
        usuarioId,
        texto.length > 0 ? texto : null,
        anexosProcessados,
      );
      const publica = this.projetar(criada, acesso.contexto);
      this.novasMensagens$.next(publica);
      await this.notificarOutraParte(acesso, usuarioId).catch(() => undefined);
      await this.agrupadorEmail?.processarNovaMensagem(solicitacaoId, usuarioId).catch(() => undefined);
      return publica;
    } catch (erro) {
      // Rollback dos arquivos em caso de falha no banco
      const nomes = anexosProcessados.flatMap((a) => (a.miniaturaNome ? [a.arquivoNome, a.miniaturaNome] : [a.arquivoNome]));
      await this.armazenamento.apagar(...nomes);
      throw erro;
    }
  }

  async marcarLidas(usuarioId: string, solicitacaoId: string): Promise<void> {
    const acesso = await this.exigirAcesso(usuarioId, solicitacaoId);
    const res = await this.repo.marcarLidas(solicitacaoId, usuarioId, new Date());
    if (res.count > 0) this.leituras$.next({ solicitacaoId, por: acesso.papel });
  }

  async obterAnexo(
    usuarioId: string,
    solicitacaoId: string,
    anexoId: string,
    miniatura = false,
  ): Promise<ArquivoAnexoAberto> {
    const acesso = await this.obterAcesso(usuarioId, solicitacaoId);
    if (!acesso) {
      throw new NotFoundException('Anexo não encontrado');
    }

    const anexo = await this.repo.buscarAnexoPorId(anexoId);
    if (!anexo || anexo.mensagem.solicitacaoId !== solicitacaoId) {
      throw new NotFoundException('Anexo não encontrado');
    }

    // Se a mensagem foi ocultada pela moderação, o anexo também fica oculto (404)
    if (anexo.mensagem.ocultadaEm !== null) {
      throw new NotFoundException('Anexo não encontrado');
    }

    if (miniatura) {
      if (!anexo.miniatura) {
        throw new NotFoundException('Miniatura não disponível para este anexo');
      }
      const aberto = await this.armazenamento.abrir(anexo.miniatura);
      if (!aberto) throw new NotFoundException('Arquivo da miniatura não encontrado');
      return {
        fluxo: aberto.fluxo,
        tamanho: aberto.tamanho,
        mimeType: 'image/webp',
        nomeDownload: `miniatura_${sanitizarNomeArquivo(anexo.nomeOriginal)}.webp`,
        tipo: anexo.tipo,
      };
    }

    const aberto = await this.armazenamento.abrir(anexo.arquivo);
    if (!aberto) throw new NotFoundException('Arquivo do anexo não encontrado');

    return {
      fluxo: aberto.fluxo,
      tamanho: aberto.tamanho,
      mimeType: anexo.mimeType,
      nomeDownload: sanitizarNomeArquivo(anexo.nomeOriginal),
      tipo: anexo.tipo,
    };
  }

  async apagarAnexosDoUsuario(usuarioId: string): Promise<void> {
    const anexos = await this.repo.buscarAnexosDoUsuario(usuarioId);
    const nomes: string[] = [];
    for (const a of anexos) {
      if (a.arquivo) nomes.push(a.arquivo);
      if (a.miniatura) nomes.push(a.miniatura);
    }
    await this.armazenamento.apagar(...nomes);
    await this.prisma.anexoMensagem.deleteMany({
      where: { mensagem: { autorId: usuarioId } },
    });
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
      eventoId: contexto.evento.id,
    });
  }

  private projetar(m: MensagemComAnexos, contexto: ContextoConversa): MensagemPublica {
    const ocultada = Boolean(m.ocultadaEm);
    return {
      id: m.id,
      solicitacaoId: m.solicitacaoId,
      autor: m.autorId === contexto.evento.organizadorId ? 'ORGANIZADOR' : 'FORNECEDOR',
      texto: ocultada ? null : m.texto,
      ocultada,
      criadoEm: m.criadoEm,
      lidaEm: m.lidaEm,
      anexos: ocultada
        ? []
        : (m.anexos ?? []).map((a) => ({
            id: a.id,
            tipo: a.tipo,
            nome: a.nomeOriginal,
            tamanho: a.tamanho,
            ...(a.largura != null ? { largura: a.largura } : {}),
            ...(a.altura != null ? { altura: a.altura } : {}),
          })),
    };
  }
}
