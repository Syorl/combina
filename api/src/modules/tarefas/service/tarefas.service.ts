import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Evento } from '../../../generated/prisma/client';
import { EventosService } from '../../eventos/service/eventos.service';
import { AtualizarTarefaDto } from '../dto/atualizar-tarefa.dto';
import { CriarTarefaDto } from '../dto/criar-tarefa.dto';
import { FiltroTarefasDto } from '../dto/filtro-tarefas.dto';
import {
  TarefaProjetada,
  TarefasRepository,
} from '../repository/tarefas.repository';

@Injectable()
export class TarefasService {
  constructor(
    private readonly repository: TarefasRepository,
    private readonly eventosService: EventosService,
  ) {}

  async criar(
    usuarioId: string,
    eventoId: string,
    dto: CriarTarefaDto,
  ): Promise<TarefaProjetada> {
    const evento = await this.eventosService.exigirAcessoEvento(usuarioId, eventoId, { escrita: true });

    let prazoDate: Date | undefined;
    if (dto.prazo) {
      prazoDate = new Date(dto.prazo);
      if (Number.isNaN(prazoDate.getTime())) {
        throw new BadRequestException('Prazo da tarefa inválido');
      }
    }

    if (dto.responsavelId) await this.validarResponsavel(eventoId, evento, dto.responsavelId);

    return this.repository.criar({
      eventoId,
      titulo: dto.titulo,
      descricao: dto.descricao,
      prazo: prazoDate,
      responsavel: dto.responsavel,
      responsavelId: dto.responsavelId ?? undefined,
      status: dto.status,
      ordem: dto.ordem ?? 0,
    });
  }

  private async validarResponsavel(eventoId: string, evento: Evento, responsavelId: string): Promise<void> {
    if (!(await this.eventosService.ehDonoOuMembroAtivo(eventoId, evento, responsavelId))) {
      throw new BadRequestException('O responsável deve ser o organizador ou um membro ativo da equipe do evento');
    }
  }

  async listar(
    usuarioId: string,
    eventoId: string,
    filtro: FiltroTarefasDto,
  ): Promise<TarefaProjetada[]> {
    await this.eventosService.exigirAcessoEvento(usuarioId, eventoId, { escrita: false });
    return this.repository.listar(eventoId, filtro.status);
  }

  async atualizar(
    usuarioId: string,
    eventoId: string,
    tarefaId: string,
    dto: AtualizarTarefaDto,
  ): Promise<TarefaProjetada> {
    const evento = await this.eventosService.exigirAcessoEvento(usuarioId, eventoId, { escrita: true });

    const tarefa = await this.repository.buscarPorId(tarefaId);
    if (!tarefa || tarefa.eventoId !== eventoId) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    if (dto.responsavelId) await this.validarResponsavel(eventoId, evento, dto.responsavelId);

    let prazoDate: Date | undefined;
    if (dto.prazo !== undefined) {
      prazoDate = new Date(dto.prazo);
      if (Number.isNaN(prazoDate.getTime())) {
        throw new BadRequestException('Prazo da tarefa inválido');
      }
    }

    return this.repository.atualizar(tarefaId, {
      ...(dto.titulo !== undefined && { titulo: dto.titulo }),
      ...(dto.descricao !== undefined && { descricao: dto.descricao }),
      ...(prazoDate !== undefined && { prazo: prazoDate }),
      ...(dto.responsavel !== undefined && { responsavel: dto.responsavel }),
      ...(dto.responsavelId !== undefined && {
        responsavelUsuario: dto.responsavelId === null ? { disconnect: true } : { connect: { id: dto.responsavelId } },
      }),
      ...(dto.status !== undefined && { status: dto.status }),
      ...(dto.ordem !== undefined && { ordem: dto.ordem }),
    });
  }

  async excluir(
    usuarioId: string,
    eventoId: string,
    tarefaId: string,
  ): Promise<{ id: string }> {
    await this.eventosService.exigirAcessoEvento(usuarioId, eventoId, { escrita: true });

    const tarefa = await this.repository.buscarPorId(tarefaId);
    if (!tarefa || tarefa.eventoId !== eventoId) {
      throw new NotFoundException('Tarefa não encontrada');
    }

    return this.repository.excluir(tarefaId);
  }
}
