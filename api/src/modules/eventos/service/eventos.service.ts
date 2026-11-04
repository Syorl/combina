import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  Prisma,
  StatusContratacao,
  StatusEvento,
  StatusPagamento,
  StatusTarefa,
  type Evento,
} from '../../../generated/prisma/client';
import type { RespostaPaginada, PaginacaoDto } from '../../../shared/dto/paginacao.dto';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AtualizarEventoDto } from '../dto/atualizar-evento.dto';
import { CriarEventoDto } from '../dto/criar-evento.dto';
import { SalvarRascunhoEventoDto } from '../dto/salvar-rascunho-evento.dto';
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
    private readonly prisma: PrismaService,
  ) {}

  async criar(organizadorId: string, dto: CriarEventoDto): Promise<Evento> {
    let dataEvento: Date | null = null;
    if (dto.data) {
      dataEvento = new Date(dto.data);
      if (Number.isNaN(dataEvento.getTime()) || dataEvento <= new Date()) {
        throw new BadRequestException('A data do evento deve ser futura');
      }
    } else if (!dto.semData) {
      throw new BadRequestException('A data do evento é obrigatória quando não for sem data');
    }

    let municipioId: number | null = null;
    let cidade: string | null = null;
    let uf: string | null = null;

    if (dto.municipioId) {
      const municipio = await this.localidades.buscarPorCodigo(dto.municipioId);
      municipioId = municipio.codigoIbge;
      cidade = municipio.nome;
      uf = municipio.uf;
    }

    let bairroNome = dto.bairro;
    if (dto.bairroId && !bairroNome) {
      try {
        const b = await this.localidades.buscarBairroPorId(dto.bairroId);
        bairroNome = b.nome;
      } catch {
        // Ignora caso não encontre
      }
    }

    return this.eventos.criar({
      organizadorId,
      nome: dto.nome,
      tipoEvento: dto.tipoEvento,
      descricao: dto.descricao,
      semData: dto.semData ?? false,
      data: dataEvento,
      horarioInicio: dto.horarioInicio,
      horarioFim: dto.horarioFim,
      municipioId,
      cidade,
      uf,
      bairro: bairroNome,
      bairroId: dto.bairroId,
      endereco: dto.endereco,
      convidadosEstimados: dto.convidadosEstimados,
      orcamentoTotal: dto.orcamentoTotal !== undefined ? new Prisma.Decimal(dto.orcamentoTotal) : null,
      necessidades: dto.necessidades ?? undefined,
      etapaAtual: 5,
      publicado: true,
      status: StatusEvento.ATIVO,
    });
  }

  async salvarRascunho(organizadorId: string, dto: SalvarRascunhoEventoDto): Promise<Evento> {
    let dataEvento: Date | null | undefined = undefined;
    if (dto.data) {
      const parsed = new Date(dto.data);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('Data do evento inválida');
      }
      dataEvento = parsed;
    } else if (dto.semData) {
      dataEvento = null;
    }

    let municipioInfo: { codigoIbge: number; nome: string; uf: string } | null = null;
    if (dto.municipioId) {
      municipioInfo = await this.localidades.buscarPorCodigo(dto.municipioId);
    }

    if (dto.id) {
      const evento = await this.eventos.buscarPorId(dto.id);
      if (!evento || evento.organizadorId !== organizadorId) {
        throw new NotFoundException('Rascunho não encontrado');
      }

      return this.eventos.atualizar(dto.id, {
        ...(dto.nome !== undefined && { nome: dto.nome }),
        ...(dto.tipoEvento !== undefined && { tipoEvento: dto.tipoEvento }),
        ...(dto.descricao !== undefined && { descricao: dto.descricao }),
        ...(dto.semData !== undefined && { semData: dto.semData }),
        ...(dataEvento !== undefined && { data: dataEvento }),
        ...(dto.horarioInicio !== undefined && { horarioInicio: dto.horarioInicio }),
        ...(dto.horarioFim !== undefined && { horarioFim: dto.horarioFim }),
        ...(municipioInfo && {
          municipioId: municipioInfo.codigoIbge,
          cidade: municipioInfo.nome,
          uf: municipioInfo.uf,
        }),
        ...(dto.cidade !== undefined && !municipioInfo && { cidade: dto.cidade }),
        ...(dto.uf !== undefined && !municipioInfo && { uf: dto.uf }),
        ...(dto.bairro !== undefined && { bairro: dto.bairro }),
        ...(dto.bairroId !== undefined && { bairroId: dto.bairroId }),
        ...(dto.endereco !== undefined && { endereco: dto.endereco }),
        ...(dto.convidadosEstimados !== undefined && { convidadosEstimados: dto.convidadosEstimados }),
        ...(dto.orcamentoTotal !== undefined && {
          orcamentoTotal: new Prisma.Decimal(dto.orcamentoTotal),
        }),
        ...(dto.necessidades !== undefined && { necessidades: dto.necessidades }),
        ...(dto.etapaAtual !== undefined && { etapaAtual: dto.etapaAtual }),
        publicado: false,
      });
    }

    return this.eventos.criar({
      organizadorId,
      nome: dto.nome || 'Rascunho de Evento',
      tipoEvento: dto.tipoEvento,
      descricao: dto.descricao,
      semData: dto.semData ?? false,
      data: dataEvento ?? null,
      horarioInicio: dto.horarioInicio,
      horarioFim: dto.horarioFim,
      municipioId: municipioInfo ? municipioInfo.codigoIbge : dto.municipioId ?? null,
      cidade: municipioInfo ? municipioInfo.nome : dto.cidade ?? null,
      uf: municipioInfo ? municipioInfo.uf : dto.uf ?? null,
      bairro: dto.bairro,
      bairroId: dto.bairroId,
      endereco: dto.endereco,
      convidadosEstimados: dto.convidadosEstimados,
      orcamentoTotal: dto.orcamentoTotal !== undefined ? new Prisma.Decimal(dto.orcamentoTotal) : null,
      necessidades: dto.necessidades ?? undefined,
      etapaAtual: dto.etapaAtual ?? 1,
      publicado: false,
      status: StatusEvento.ATIVO,
    });
  }

  async buscarRascunho(organizadorId: string, id: string): Promise<Evento> {
    const evento = await this.eventos.buscarPorId(id);
    if (!evento || evento.organizadorId !== organizadorId || evento.publicado) {
      throw new NotFoundException('Rascunho não encontrado');
    }
    return evento;
  }

  async publicarRascunho(organizadorId: string, id: string): Promise<Evento> {
    const evento = await this.buscarRascunho(organizadorId, id);

    if (!evento.nome || evento.nome.trim().length < 2) {
      throw new BadRequestException('O nome do evento é obrigatório para publicação');
    }

    if (!evento.semData) {
      if (!evento.data || evento.data <= new Date()) {
        throw new BadRequestException('Para publicar um evento com data definida, a data deve ser futura');
      }
    }

    return this.eventos.atualizar(id, {
      publicado: true,
      etapaAtual: 5,
    });
  }

  async obterDashboard(usuarioId: string, eventoId: string) {
    const evento = await this.exigirAcessoEvento(usuarioId, eventoId, { escrita: false });

    const agora = new Date();

    const [contratacoes, tarefas] = await Promise.all([
      this.prisma.contratacao.findMany({
        where: { eventoId },
        include: {
          pagamentos: true,
          perfilFornecedor: {
            select: {
              id: true,
              nomeComercial: true,
            },
          },
        },
      }),
      this.prisma.tarefa.findMany({
        where: {
          eventoId,
          status: { not: StatusTarefa.CONCLUIDA },
        },
        orderBy: [{ prazo: 'asc' }, { ordem: 'asc' }],
        take: 5,
      }),
    ]);

    let totalPago = new Prisma.Decimal(0);
    let totalContratado = new Prisma.Decimal(0);
    const preReservasAtivas: Array<{
      contratacaoId: string;
      fornecedorId: string;
      fornecedorNome: string;
      valorTotal: string;
      valorSinal: string;
      expiraEm: string | null;
      minutosRestantes: number | null;
    }> = [];

    let contratadosCount = 0;

    for (const c of contratacoes) {
      if (c.status === StatusContratacao.ATIVA) {
        totalContratado = totalContratado.plus(c.valor);
        contratadosCount++;
      } else if (c.status === StatusContratacao.PRE_RESERVADA) {
        if (!c.preReservaExpiraEm || c.preReservaExpiraEm > agora) {
          const minutos = c.preReservaExpiraEm
            ? Math.max(0, Math.round((c.preReservaExpiraEm.getTime() - agora.getTime()) / 60000))
            : null;

          preReservasAtivas.push({
            contratacaoId: c.id,
            fornecedorId: c.perfilFornecedor.id,
            fornecedorNome: c.perfilFornecedor.nomeComercial,
            valorTotal: c.valor.toFixed(2),
            valorSinal: c.valorSinal.toFixed(2),
            expiraEm: c.preReservaExpiraEm ? c.preReservaExpiraEm.toISOString() : null,
            minutosRestantes: minutos,
          });
        }
      }

      for (const p of c.pagamentos) {
        if (p.status === StatusPagamento.PAGO) {
          totalPago = totalPago.plus(p.valor);
        }
      }
    }

    const orcamentoPrevisto = evento.orcamentoTotal ?? new Prisma.Decimal(0);
    const saldoLivre = Prisma.Decimal.max(new Prisma.Decimal(0), orcamentoPrevisto.minus(totalContratado));

    let diasRestantes: number | null = null;
    if (evento.data && !evento.semData) {
      const diffMs = evento.data.getTime() - agora.getTime();
      diasRestantes = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    }

    let totalServicosPrevistos = 10;
    if (Array.isArray(evento.necessidades) && evento.necessidades.length > 0) {
      totalServicosPrevistos = evento.necessidades.length;
    } else {
      totalServicosPrevistos = Math.max(10, contratadosCount);
    }

    const progressoPercentual =
      totalServicosPrevistos > 0
        ? Math.min(100, Math.round((contratadosCount / totalServicosPrevistos) * 100))
        : 0;

    return {
      evento: {
        id: evento.id,
        nome: evento.nome,
        tipoEvento: evento.tipoEvento,
        data: evento.data,
        semData: evento.semData,
        status: evento.status,
        diasRestantes,
      },
      orcamento: {
        totalPrevisto: orcamentoPrevisto.toFixed(2),
        pago: totalPago.toFixed(2),
        contratado: totalContratado.toFixed(2),
        livre: saldoLivre.toFixed(2),
      },
      servicos: {
        contratados: contratadosCount,
        total: totalServicosPrevistos,
        progressoPercentual,
      },
      tarefasUrgentes: tarefas.map((t) => ({
        id: t.id,
        titulo: t.titulo,
        prazo: t.prazo,
        status: t.status,
      })),
      preReservasAtivas,
    };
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
