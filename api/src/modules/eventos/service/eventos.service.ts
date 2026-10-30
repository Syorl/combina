import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { StatusEvento, type Evento } from '../../../generated/prisma/client';
import type { RespostaPaginada, PaginacaoDto } from '../../../shared/dto/paginacao.dto';
import { AtualizarEventoDto } from '../dto/atualizar-evento.dto';
import { CriarEventoDto } from '../dto/criar-evento.dto';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { EquipeRepository } from '../../equipe/repository/equipe.repository';
import { LocalidadesService } from '../../localidades/service/localidades.service';
import { EventosRepository } from '../repository/eventos.repository';

@Injectable()
export class EventosService {
  constructor(
    private readonly eventos: EventosRepository,
    private readonly equipe: EquipeRepository,
    private readonly auditoria: AuditoriaService,
    private readonly localidades: LocalidadesService,
  ) {}

  async criar(organizadorId: string, dto: CriarEventoDto): Promise<Evento> {
    const dataEvento = new Date(dto.data);
    if (Number.isNaN(dataEvento.getTime()) || dataEvento <= new Date()) {
      throw new BadRequestException('A data do evento deve ser futura');
    }

    const municipio = await this.localidades.buscarPorCodigo(dto.municipioId);

    return this.eventos.criar({
      organizadorId,
      nome: dto.nome,
      descricao: dto.descricao,
      data: dataEvento,
      municipioId: municipio.codigoIbge,
      cidade: municipio.nome,
      uf: municipio.uf,
      endereco: dto.endereco,
      convidadosEstimados: dto.convidadosEstimados,
      status: StatusEvento.ATIVO,
    });
  }

  async listar(organizadorId: string, paginacao: PaginacaoDto): Promise<RespostaPaginada<Evento>> {
    const pagina = paginacao.pagina ?? 1;
    const porPagina = paginacao.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.eventos.listarPorOrganizador(organizadorId, skip, porPagina),
      this.eventos.contarPorOrganizador(organizadorId),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async buscarPorId(organizadorId: string, id: string): Promise<Evento> {
    const evento = await this.eventos.buscarPorId(id);
    if (!evento || evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Evento não encontrado');
    }
    return evento;
  }

  async exigirOrganizadorDono(usuarioId: string, eventoId: string): Promise<Evento> {
    return this.buscarPorId(usuarioId, eventoId);
  }

  async exigirOrganizadorDonoParaEscrita(usuarioId: string, eventoId: string): Promise<Evento> {
    const evento = await this.exigirOrganizadorDono(usuarioId, eventoId);
    if (evento.status === StatusEvento.CANCELADO) {
      throw new BadRequestException('Evento cancelado não permite alterações');
    }
    return evento;
  }

  /**
   * Dono OU membro ativo da equipe. Usado só em tarefas e cronograma; orçamento, solicitações, contratações,
   * cancelamento e chat seguem exclusivos do dono. Sem acesso (inclusive membro removido) → 404.
   */
  async exigirAcessoEvento(usuarioId: string, eventoId: string, opcoes: { escrita: boolean }): Promise<Evento> {
    const evento = await this.eventos.buscarPorId(eventoId);
    if (!evento) throw new NotFoundException('Evento não encontrado');
    if (evento.organizadorId !== usuarioId && !(await this.equipe.ehMembroAtivo(eventoId, usuarioId))) {
      throw new NotFoundException('Evento não encontrado');
    }
    if (opcoes.escrita && evento.status === StatusEvento.CANCELADO) {
      throw new BadRequestException('Evento cancelado não permite alterações');
    }
    return evento;
  }

  /** Dono do evento ou membro ativo (para validar responsável de tarefa). */
  async ehDonoOuMembroAtivo(eventoId: string, evento: Evento, usuarioId: string): Promise<boolean> {
    return evento.organizadorId === usuarioId || this.equipe.ehMembroAtivo(eventoId, usuarioId);
  }

  async atualizar(organizadorId: string, id: string, dto: AtualizarEventoDto): Promise<Evento> {
    const evento = await this.buscarPorId(organizadorId, id);

    if (evento.status === StatusEvento.CANCELADO) {
      throw new BadRequestException('Evento cancelado não pode ser editado');
    }

    let dataEvento: Date | undefined;
    if (dto.data) {
      dataEvento = new Date(dto.data);
      if (Number.isNaN(dataEvento.getTime()) || dataEvento <= new Date()) {
        throw new BadRequestException('A data do evento deve ser futura');
      }
    }

    let municipioAtualizado: { codigoIbge: number; nome: string; uf: string } | undefined;
    if (dto.municipioId !== undefined) {
      municipioAtualizado = await this.localidades.buscarPorCodigo(dto.municipioId);
    }

    return this.eventos.atualizar(id, {
      ...(dto.nome !== undefined && { nome: dto.nome }),
      ...(dto.descricao !== undefined && { descricao: dto.descricao }),
      ...(dataEvento !== undefined && { data: dataEvento }),
      ...(municipioAtualizado !== undefined && {
        municipioId: municipioAtualizado.codigoIbge,
        cidade: municipioAtualizado.nome,
        uf: municipioAtualizado.uf,
      }),
      ...(dto.endereco !== undefined && { endereco: dto.endereco }),
      ...(dto.convidadosEstimados !== undefined && { convidadosEstimados: dto.convidadosEstimados }),
    });
  }

  async cancelar(organizadorId: string, id: string): Promise<Evento> {
    const evento = await this.buscarPorId(organizadorId, id);
    if (evento.status === StatusEvento.CANCELADO) {
      return evento;
    }

    const temContratacaoAtiva = await this.eventos.temContratacaoAtiva(id);
    if (temContratacaoAtiva) {
      throw new ConflictException('Cancele as contratações antes de cancelar o evento');
    }

    const cancelado = await this.eventos.atualizar(id, { status: StatusEvento.CANCELADO });
    await this.auditoria.registrar({ acao: 'EVENTO_CANCELADO', atorId: organizadorId, alvoTipo: 'evento', alvoId: id });
    return cancelado;
  }
}
