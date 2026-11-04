import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { StatusEvento, StatusMembro, TipoNotificacao } from '../../../generated/prisma/client';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { EquipeRepository } from '../repository/equipe.repository';

export const LIMITE_MEMBROS = 20;
export const MENSAGEM_CONVITE = 'Se o e-mail pertencer a uma conta de organizador, o convite foi enviado.';

@Injectable()
export class EquipeService {
  constructor(
    private readonly repo: EquipeRepository,
    private readonly notificacoes: NotificacoesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** Só o dono convida. A resposta é a mesma exista a conta ou não (não revela quem tem cadastro). */
  async convidar(donoId: string, eventoId: string, email: string): Promise<{ mensagem: string }> {
    const evento = await this.repo.buscarEvento(eventoId);
    if (!evento || evento.organizadorId !== donoId) throw new NotFoundException('Evento não encontrado');
    if (evento.status === StatusEvento.CANCELADO) {
      throw new BadRequestException('Evento cancelado não permite alterações');
    }
    // Checagens que não dependem da conta convidada vêm antes da busca por e-mail.
    if ((await this.repo.contarVagasOcupadas(eventoId)) >= LIMITE_MEMBROS) {
      throw new ConflictException(`A equipe já tem o máximo de ${LIMITE_MEMBROS} membros`);
    }

    const convidado = await this.repo.buscarOrganizadorPorEmail(email);
    if (convidado && convidado.id !== donoId) {
      const atual = await this.repo.buscarMembro(eventoId, convidado.id);
      const jaNaEquipe = atual && (atual.status === StatusMembro.ATIVO || atual.status === StatusMembro.CONVIDADO);
      if (!jaNaEquipe) {
        await this.repo.convidar(eventoId, convidado.id, new Date());
        await this.auditoria.registrar({ acao: 'EQUIPE_CONVITE', atorId: donoId, alvoTipo: 'evento', alvoId: eventoId, detalhes: { convidadoId: convidado.id } });
        await this.notificacoes.notificar({
          usuarioId: convidado.id,
          tipo: TipoNotificacao.CONVITE_EQUIPE,
          titulo: 'Convite para equipe de evento',
          mensagem: `${evento.organizador.nome} convidou você para a equipe do evento "${evento.nome.slice(0, 120)}".`,
          link: '/painel',
        });
      }
    }
    return { mensagem: MENSAGEM_CONVITE };
  }

  listarConvites(usuarioId: string) {
    return this.repo.listarConvitesPendentes(usuarioId);
  }

  async aceitar(usuarioId: string, conviteId: string): Promise<void> {
    await this.responder(usuarioId, conviteId, 'ATIVO');
  }

  async recusar(usuarioId: string, conviteId: string): Promise<void> {
    await this.responder(usuarioId, conviteId, 'RECUSADO');
  }

  private async responder(usuarioId: string, conviteId: string, status: 'ATIVO' | 'RECUSADO'): Promise<void> {
    const r = await this.repo.responderConvite(conviteId, usuarioId, status, new Date());
    if (r.count !== 1) throw new NotFoundException('Convite não encontrado');
    await this.auditoria.registrar({
      acao: status === 'ATIVO' ? 'EQUIPE_ACEITE' : 'EQUIPE_RECUSA',
      atorId: usuarioId,
      alvoTipo: 'convite',
      alvoId: conviteId,
    });
  }

  /** Dono vê membros e convites pendentes (com e-mail); membro ativo vê só a equipe ativa, sem e-mails. */
  async listarEquipe(usuarioId: string, eventoId: string) {
    const evento = await this.repo.buscarEvento(eventoId);
    if (!evento) throw new NotFoundException('Evento não encontrado');
    const ehDono = evento.organizadorId === usuarioId;
    if (!ehDono && !(await this.repo.ehMembroAtivo(eventoId, usuarioId))) {
      throw new NotFoundException('Evento não encontrado');
    }
    const membros = await this.repo.listarDoEvento(eventoId, !ehDono);
    return {
      dono: { usuarioId: evento.organizadorId, nome: evento.organizador.nome, fotoUrl: evento.organizador.fotoUrl },
      souDono: ehDono,
      membros: membros.map((m) => ({
        id: m.id,
        usuarioId: m.usuario.id,
        nome: m.usuario.nome,
        fotoUrl: m.usuario.fotoUrl,
        status: m.status,
        convidadoEm: m.convidadoEm,
        ...(ehDono && { email: m.usuario.email }),
      })),
    };
  }

  async removerMembro(donoId: string, eventoId: string, membroId: string): Promise<void> {
    const evento = await this.repo.buscarEvento(eventoId);
    if (!evento || evento.organizadorId !== donoId) throw new NotFoundException('Evento não encontrado');
    const r = await this.repo.remover(eventoId, membroId, new Date());
    if (r.count !== 1) throw new NotFoundException('Membro não encontrado');
    await this.auditoria.registrar({ acao: 'EQUIPE_REMOCAO', atorId: donoId, alvoTipo: 'evento', alvoId: eventoId, detalhes: { membroId } });
  }

  async sair(usuarioId: string, eventoId: string): Promise<void> {
    const r = await this.repo.sair(eventoId, usuarioId, new Date());
    if (r.count !== 1) throw new NotFoundException('Evento não encontrado');
    await this.auditoria.registrar({ acao: 'EQUIPE_SAIDA', atorId: usuarioId, alvoTipo: 'evento', alvoId: eventoId });
  }

  async listarEventosDaEquipe(usuarioId: string) {
    const registros = await this.repo.listarEventosDaEquipe(usuarioId);
    return registros.map(({ evento }) => ({
      id: evento.id,
      nome: evento.nome,
      data: evento.data,
      cidade: evento.cidade,
      uf: evento.uf,
      status: evento.status,
      organizador: { nome: evento.organizador.nome },
    }));
  }
}
