import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CategoriaServico,
  Prisma,
} from '../../../generated/prisma/client';
import { EventosService } from '../../eventos/service/eventos.service';
import { AtualizarGastoManualDto } from '../dto/atualizar-gasto-manual.dto';
import { CriarGastoManualDto } from '../dto/criar-gasto-manual.dto';
import { DefinirOrcamentoDto } from '../dto/definir-orcamento.dto';
import {
  GastoManualProjetado,
  OrcamentoRepository,
} from '../repository/orcamento.repository';

export interface ResumoCategoriaOrcamento {
  categoria: CategoriaServico;
  teto: Prisma.Decimal | null;
  gasto: Prisma.Decimal;
  saldo: Prisma.Decimal | null;
}

export interface ResumoOrcamento {
  teto: Prisma.Decimal | null;
  gastoTotal: Prisma.Decimal;
  saldo: Prisma.Decimal | null;
  categorias: ResumoCategoriaOrcamento[];
  /** Lista de convidados (f9-01): confirmados e total de pessoas (com acompanhantes), para estimar quantidades. */
  convidados: { estimados: number | null; confirmados: number; pessoasConfirmadas: number };
}

@Injectable()
export class OrcamentoService {
  constructor(
    private readonly repository: OrcamentoRepository,
    private readonly eventosService: EventosService,
  ) {}

  async definirOrcamento(
    usuarioId: string,
    eventoId: string,
    dto: DefinirOrcamentoDto,
  ): Promise<ResumoOrcamento> {
    await this.eventosService.exigirOrganizadorDonoParaEscrita(usuarioId, eventoId);

    const categoriasParaSalvar: {
      categoria: CategoriaServico;
      teto: Prisma.Decimal;
    }[] = [];

    if (dto.categorias && dto.categorias.length > 0) {
      const categoriasVistas = new Set<CategoriaServico>();
      for (const item of dto.categorias) {
        if (categoriasVistas.has(item.categoria)) {
          throw new BadRequestException(
            `Categoria ${item.categoria} duplicada no orçamento`,
          );
        }
        categoriasVistas.add(item.categoria);
        categoriasParaSalvar.push({
          categoria: item.categoria,
          teto: new Prisma.Decimal(item.teto),
        });
      }
    }

    await this.repository.definirOrcamento(
      eventoId,
      new Prisma.Decimal(dto.teto),
      categoriasParaSalvar,
    );

    return this.obterOrcamento(usuarioId, eventoId);
  }

  async obterOrcamento(
    usuarioId: string,
    eventoId: string,
  ): Promise<ResumoOrcamento> {
    const evento = await this.eventosService.exigirOrganizadorDono(usuarioId, eventoId);

    const [orcamento, contratacoes, gastosManuais, confirmados] = await Promise.all([
      this.repository.buscarOrcamentoPorEventoId(eventoId),
      this.repository.listarContratacoesAtivasPorEvento(eventoId),
      this.repository.listarGastosManuaisPorEvento(eventoId),
      this.repository.contarConvidadosConfirmados(eventoId),
    ]);

    const zero = new Prisma.Decimal('0.00');
    const gastosPorCategoria = new Map<CategoriaServico, Prisma.Decimal>();
    for (const cat of Object.values(CategoriaServico)) {
      gastosPorCategoria.set(cat, zero);
    }

    for (const c of contratacoes) {
      const cat =
        c.proposta?.solicitacao?.servico?.categoria ?? CategoriaServico.OUTROS;
      const atual = gastosPorCategoria.get(cat) ?? zero;
      gastosPorCategoria.set(cat, atual.add(c.valor));
    }

    for (const g of gastosManuais) {
      const atual = gastosPorCategoria.get(g.categoria) ?? zero;
      gastosPorCategoria.set(g.categoria, atual.add(g.valor));
    }

    let gastoTotal = zero;
    for (const v of gastosPorCategoria.values()) {
      gastoTotal = gastoTotal.add(v);
    }

    const tetosPorCategoria = new Map<CategoriaServico, Prisma.Decimal>();
    if (orcamento) {
      for (const catItem of orcamento.categorias) {
        tetosPorCategoria.set(catItem.categoria, catItem.teto);
      }
    }

    const categorias: ResumoCategoriaOrcamento[] = [];
    for (const cat of Object.values(CategoriaServico)) {
      const tetoCat = tetosPorCategoria.get(cat) ?? null;
      const gastoCat = gastosPorCategoria.get(cat) ?? zero;
      const temTeto = tetoCat !== null;
      const temGasto = !gastoCat.isZero();

      if (temTeto || temGasto) {
        categorias.push({
          categoria: cat,
          teto: tetoCat,
          gasto: gastoCat,
          saldo: tetoCat !== null ? tetoCat.sub(gastoCat) : null,
        });
      }
    }

    const tetoGeral = orcamento ? orcamento.teto : null;
    const saldoGeral = tetoGeral !== null ? tetoGeral.sub(gastoTotal) : null;

    return {
      teto: tetoGeral,
      gastoTotal,
      saldo: saldoGeral,
      categorias,
      convidados: {
        estimados: evento?.convidadosEstimados ?? null,
        confirmados: confirmados.confirmados,
        pessoasConfirmadas: confirmados.pessoas,
      },
    };
  }

  async criarGasto(
    usuarioId: string,
    eventoId: string,
    dto: CriarGastoManualDto,
  ): Promise<GastoManualProjetado> {
    await this.eventosService.exigirOrganizadorDonoParaEscrita(usuarioId, eventoId);

    const dataGasto = new Date(dto.data);
    if (Number.isNaN(dataGasto.getTime())) {
      throw new BadRequestException('Data do gasto manual inválida');
    }

    return this.repository.criarGastoManual(eventoId, {
      descricao: dto.descricao,
      categoria: dto.categoria,
      valor: new Prisma.Decimal(dto.valor),
      data: dataGasto,
    });
  }

  async listarGastos(
    usuarioId: string,
    eventoId: string,
  ): Promise<GastoManualProjetado[]> {
    await this.eventosService.exigirOrganizadorDono(usuarioId, eventoId);
    return this.repository.listarGastosManuaisPorEvento(eventoId);
  }

  async atualizarGasto(
    usuarioId: string,
    eventoId: string,
    gastoId: string,
    dto: AtualizarGastoManualDto,
  ): Promise<GastoManualProjetado> {
    await this.eventosService.exigirOrganizadorDonoParaEscrita(usuarioId, eventoId);

    const gasto = await this.repository.buscarGastoManualPorId(gastoId);
    if (!gasto || gasto.eventoId !== eventoId) {
      throw new NotFoundException('Gasto manual não encontrado');
    }

    let dataGasto: Date | undefined;
    if (dto.data !== undefined) {
      dataGasto = new Date(dto.data);
      if (Number.isNaN(dataGasto.getTime())) {
        throw new BadRequestException('Data do gasto manual inválida');
      }
    }

    return this.repository.atualizarGastoManual(gastoId, {
      ...(dto.descricao !== undefined && { descricao: dto.descricao }),
      ...(dto.categoria !== undefined && { categoria: dto.categoria }),
      ...(dto.valor !== undefined && { valor: new Prisma.Decimal(dto.valor) }),
      ...(dataGasto !== undefined && { data: dataGasto }),
    });
  }

  async excluirGasto(
    usuarioId: string,
    eventoId: string,
    gastoId: string,
  ): Promise<{ id: string }> {
    await this.eventosService.exigirOrganizadorDonoParaEscrita(usuarioId, eventoId);

    const gasto = await this.repository.buscarGastoManualPorId(gastoId);
    if (!gasto || gasto.eventoId !== eventoId) {
      throw new NotFoundException('Gasto manual não encontrado');
    }

    return this.repository.excluirGastoManual(gastoId);
  }
}
