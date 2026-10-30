import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventosService } from '../../eventos/service/eventos.service';
import { AtualizarItemCronogramaDto } from '../dto/atualizar-item-cronograma.dto';
import { CriarItemCronogramaDto } from '../dto/criar-item-cronograma.dto';
import {
  AgendaRepository,
  ItemCronogramaProjetado,
} from '../repository/agenda.repository';

export type OrigemItemCronograma = 'MANUAL' | 'CONTRATACAO';

export interface ItemCronogramaVisualizacao {
  id: string;
  eventoId: string;
  inicio: Date;
  fim: Date | null;
  atividade: string;
  local: string | null;
  observacao: string | null;
  origem: OrigemItemCronograma;
  criadoEm?: Date;
  atualizadoEm?: Date;
}

@Injectable()
export class AgendaService {
  constructor(
    private readonly repository: AgendaRepository,
    private readonly eventosService: EventosService,
  ) {}

  async criar(
    usuarioId: string,
    eventoId: string,
    dto: CriarItemCronogramaDto,
  ): Promise<ItemCronogramaVisualizacao> {
    await this.eventosService.exigirAcessoEvento(usuarioId, eventoId, { escrita: true });

    const inicio = new Date(dto.inicio);
    if (Number.isNaN(inicio.getTime())) {
      throw new BadRequestException('Data/hora de início inválida');
    }

    let fim: Date | null = null;
    if (dto.fim) {
      fim = new Date(dto.fim);
      if (Number.isNaN(fim.getTime())) {
        throw new BadRequestException('Data/hora de fim inválida');
      }
      if (fim < inicio) {
        throw new BadRequestException(
          'A data/hora de fim deve ser posterior ou igual ao início',
        );
      }
    }

    const item = await this.repository.criar({
      eventoId,
      inicio,
      fim,
      atividade: dto.atividade,
      local: dto.local,
      observacao: dto.observacao,
    });

    return {
      ...item,
      origem: 'MANUAL',
    };
  }

  async listar(
    usuarioId: string,
    eventoId: string,
  ): Promise<ItemCronogramaVisualizacao[]> {
    const evento = await this.eventosService.exigirAcessoEvento(usuarioId, eventoId, { escrita: false });

    const [itensManuais, contratacoes] = await Promise.all([
      this.repository.listarPorEvento(eventoId),
      this.repository.listarContratacoesAtivasPorEvento(eventoId),
    ]);

    const formatadosManuais: ItemCronogramaVisualizacao[] = itensManuais.map(
      (item: ItemCronogramaProjetado) => ({
        id: item.id,
        eventoId: item.eventoId,
        inicio: item.inicio,
        fim: item.fim,
        atividade: item.atividade,
        local: item.local,
        observacao: item.observacao,
        origem: 'MANUAL',
        criadoEm: item.criadoEm,
        atualizadoEm: item.atualizadoEm,
      }),
    );

    const formatadosContratacao: ItemCronogramaVisualizacao[] = contratacoes.map(
      (c) => {
        const servicoTitulo = c.proposta?.solicitacao?.servico?.titulo;
        // Membro da equipe vê só o fornecedor e o serviço; o texto da proposta fica com o dono.
        const detalhe = servicoTitulo ?? (evento.organizadorId === usuarioId ? c.proposta.descricao : null);
        const atividade = detalhe ? `${c.perfilFornecedor.nomeComercial} - ${detalhe}` : c.perfilFornecedor.nomeComercial;

        return {
          id: c.id,
          eventoId: c.eventoId,
          inicio: evento.data ?? c.criadoEm,
          fim: null,
          atividade,
          local: null,
          observacao: null,
          origem: 'CONTRATACAO',
          criadoEm: c.criadoEm,
          atualizadoEm: c.atualizadoEm,
        };
      },
    );

    const todos = [...formatadosManuais, ...formatadosContratacao];
    todos.sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());

    return todos;
  }

  async atualizar(
    usuarioId: string,
    eventoId: string,
    itemId: string,
    dto: AtualizarItemCronogramaDto,
  ): Promise<ItemCronogramaVisualizacao> {
    await this.eventosService.exigirAcessoEvento(usuarioId, eventoId, { escrita: true });

    const item = await this.repository.buscarPorId(itemId);
    if (!item || item.eventoId !== eventoId) {
      throw new NotFoundException('Item do cronograma não encontrado');
    }

    const inicio = dto.inicio ? new Date(dto.inicio) : item.inicio;
    if (dto.inicio && Number.isNaN(inicio.getTime())) {
      throw new BadRequestException('Data/hora de início inválida');
    }

    let fim: Date | null = item.fim;
    if (dto.fim !== undefined) {
      fim = dto.fim ? new Date(dto.fim) : null;
      if (fim && Number.isNaN(fim.getTime())) {
        throw new BadRequestException('Data/hora de fim inválida');
      }
    }

    if (fim && fim < inicio) {
      throw new BadRequestException(
        'A data/hora de fim deve ser posterior ou igual ao início',
      );
    }

    const atualizado = await this.repository.atualizar(itemId, {
      ...(dto.inicio !== undefined && { inicio }),
      ...(dto.fim !== undefined && { fim }),
      ...(dto.atividade !== undefined && { atividade: dto.atividade }),
      ...(dto.local !== undefined && { local: dto.local }),
      ...(dto.observacao !== undefined && { observacao: dto.observacao }),
    });

    return {
      ...atualizado,
      origem: 'MANUAL',
    };
  }

  async excluir(
    usuarioId: string,
    eventoId: string,
    itemId: string,
  ): Promise<{ id: string }> {
    await this.eventosService.exigirAcessoEvento(usuarioId, eventoId, { escrita: true });

    const item = await this.repository.buscarPorId(itemId);
    if (!item || item.eventoId !== eventoId) {
      throw new NotFoundException('Item do cronograma não encontrado');
    }

    return this.repository.excluir(itemId);
  }
}
