import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OrigemBloqueioAgenda,
  Prisma,
  StatusContratacao,
  type BloqueioAgenda,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { BloquearAgendaDto } from '../dto/bloquear-agenda.dto';

export interface DisponibilidadeResultado {
  disponivel: boolean;
  motivo?: string;
}

export interface DetalhesDiaAgenda {
  data: string;
  status: 'LIVRE' | 'PRE_RESERVADO' | 'CONTRATADO' | 'BLOQUEADO_MANUAL';
  ocupacao: number;
  capacidade: number;
  bloqueadoManual: boolean;
  motivoBloqueio?: string | null;
}

@Injectable()
export class AgendaFornecedorService {
  constructor(private readonly prisma: PrismaService) {}

  private extrairLimitesDia(data: Date): { inicioDoDia: Date; fimDoDia: Date } {
    const ano = data.getUTCFullYear();
    const mes = data.getUTCMonth();
    const dia = data.getUTCDate();

    const inicioDoDia = new Date(Date.UTC(ano, mes, dia, 0, 0, 0, 0));
    const fimDoDia = new Date(Date.UTC(ano, mes, dia, 23, 59, 59, 999));

    return { inicioDoDia, fimDoDia };
  }

  async verificarDisponibilidade(
    perfilFornecedorId: string,
    dataEvento: Date,
    tx?: Prisma.TransactionClient,
  ): Promise<DisponibilidadeResultado> {
    const client = tx ?? this.prisma;

    const perfil = await client.perfilFornecedor.findUnique({
      where: { id: perfilFornecedorId },
      select: {
        id: true,
        capacidadePorDia: true,
        disponivelHoje: true,
      },
    });

    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const agora = new Date();
    const { inicioDoDia, fimDoDia } = this.extrairLimitesDia(dataEvento);
    const { inicioDoDia: hojeInicio, fimDoDia: hojeFim } = this.extrairLimitesDia(agora);

    // Se a consulta for para hoje e o fornecedor desativou "disponível hoje"
    if (dataEvento >= hojeInicio && dataEvento <= hojeFim && !perfil.disponivelHoje) {
      return {
        disponivel: false,
        motivo: 'Fornecedor não está atendendo demandas emergenciais hoje',
      };
    }

    // 1. Verifica se há bloqueio manual que cubra a data do evento
    const bloqueioManual = await client.bloqueioAgenda.findFirst({
      where: {
        perfilFornecedorId,
        dataInicio: { lte: fimDoDia },
        dataFim: { gte: inicioDoDia },
      },
    });

    if (bloqueioManual) {
      return {
        disponivel: false,
        motivo: bloqueioManual.motivo || 'Data bloqueada manualmente na agenda do fornecedor',
      };
    }

    // 2. Verifica se a capacidade diária foi atingida por contratações ativas ou pré-reservas válidas
    const ocupacao = await client.contratacao.count({
      where: {
        perfilFornecedorId,
        OR: [
          { status: StatusContratacao.ATIVA },
          {
            status: StatusContratacao.PRE_RESERVADA,
            preReservaExpiraEm: { gt: agora },
          },
        ],
        evento: {
          data: {
            gte: inicioDoDia,
            lte: fimDoDia,
          },
        },
      },
    });

    if (ocupacao >= perfil.capacidadePorDia) {
      return {
        disponivel: false,
        motivo: 'Capacidade máxima de eventos esgotada para esta data',
      };
    }

    return { disponivel: true };
  }

  async obterAgendaMes(usuarioId: string, mesStr: string) {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
    });

    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const [anoStr, mesNumeroStr] = mesStr.split('-');
    const ano = Number.parseInt(anoStr, 10);
    const mesIndex = Number.parseInt(mesNumeroStr, 10) - 1;

    const dataInicioMes = new Date(Date.UTC(ano, mesIndex, 1, 0, 0, 0, 0));
    const ultimoDia = new Date(Date.UTC(ano, mesIndex + 1, 0)).getUTCDate();
    const dataFimMes = new Date(Date.UTC(ano, mesIndex, ultimoDia, 23, 59, 59, 999));

    const agora = new Date();

    const [bloqueios, contratacoes] = await Promise.all([
      this.prisma.bloqueioAgenda.findMany({
        where: {
          perfilFornecedorId: perfil.id,
          dataInicio: { lte: dataFimMes },
          dataFim: { gte: dataInicioMes },
        },
        orderBy: { dataInicio: 'asc' },
      }),
      this.prisma.contratacao.findMany({
        where: {
          perfilFornecedorId: perfil.id,
          OR: [
            { status: StatusContratacao.ATIVA },
            {
              status: StatusContratacao.PRE_RESERVADA,
              preReservaExpiraEm: { gt: agora },
            },
          ],
          evento: {
            data: {
              gte: dataInicioMes,
              lte: dataFimMes,
            },
          },
        },
        include: {
          evento: {
            select: {
              id: true,
              nome: true,
              data: true,
            },
          },
        },
      }),
    ]);

    const dias: Record<string, DetalhesDiaAgenda> = {};

    for (let dia = 1; dia <= ultimoDia; dia++) {
      const dataStr = `${anoStr}-${mesNumeroStr}-${String(dia).padStart(2, '0')}`;
      const dataDiaInicio = new Date(Date.UTC(ano, mesIndex, dia, 0, 0, 0, 0));
      const dataDiaFim = new Date(Date.UTC(ano, mesIndex, dia, 23, 59, 59, 999));

      const bloqueio = bloqueios.find(
        (b) => b.dataInicio <= dataDiaFim && b.dataFim >= dataDiaInicio,
      );

      const contrataçõesDia = contratacoes.filter((c) => {
        if (!c.evento.data) return false;
        const d = new Date(c.evento.data);
        return d >= dataDiaInicio && d <= dataDiaFim;
      });

      const ocupacao = contrataçõesDia.length;
      let status: 'LIVRE' | 'PRE_RESERVADO' | 'CONTRATADO' | 'BLOQUEADO_MANUAL' = 'LIVRE';

      if (bloqueio) {
        status = 'BLOQUEADO_MANUAL';
      } else if (ocupacao >= perfil.capacidadePorDia) {
        const temAtiva = contrataçõesDia.some((c) => c.status === StatusContratacao.ATIVA);
        status = temAtiva ? 'CONTRATADO' : 'PRE_RESERVADO';
      } else if (ocupacao > 0) {
        status = 'PRE_RESERVADO';
      }

      dias[dataStr] = {
        data: dataStr,
        status,
        ocupacao,
        capacidade: perfil.capacidadePorDia,
        bloqueadoManual: Boolean(bloqueio),
        motivoBloqueio: bloqueio?.motivo ?? null,
      };
    }

    return {
      mes: mesStr,
      capacidadePorDia: perfil.capacidadePorDia,
      disponivelHoje: perfil.disponivelHoje,
      bloqueios,
      contratacoes: contratacoes.map((c) => ({
        id: c.id,
        eventoId: c.eventoId,
        nomeEvento: c.evento.nome,
        dataEvento: c.evento.data,
        status: c.status,
        preReservaExpiraEm: c.preReservaExpiraEm,
      })),
      dias,
    };
  }

  async listarBloqueios(usuarioId: string): Promise<BloqueioAgenda[]> {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
      select: { id: true },
    });

    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    return this.prisma.bloqueioAgenda.findMany({
      where: { perfilFornecedorId: perfil.id },
      orderBy: [{ dataInicio: 'asc' }, { criadoEm: 'asc' }],
    });
  }

  async obterDisponibilidadePublicaMes(perfilFornecedorId: string, mesStr: string) {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { id: perfilFornecedorId },
      select: { id: true, capacidadePorDia: true },
    });

    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const [anoStr, mesNumeroStr] = mesStr.split('-');
    const ano = Number.parseInt(anoStr, 10);
    const mesIndex = Number.parseInt(mesNumeroStr, 10) - 1;

    const dataInicioMes = new Date(Date.UTC(ano, mesIndex, 1, 0, 0, 0, 0));
    const ultimoDia = new Date(Date.UTC(ano, mesIndex + 1, 0)).getUTCDate();
    const dataFimMes = new Date(Date.UTC(ano, mesIndex, ultimoDia, 23, 59, 59, 999));

    const agora = new Date();

    const [bloqueios, contratacoes] = await Promise.all([
      this.prisma.bloqueioAgenda.findMany({
        where: {
          perfilFornecedorId: perfil.id,
          dataInicio: { lte: dataFimMes },
          dataFim: { gte: dataInicioMes },
        },
      }),
      this.prisma.contratacao.findMany({
        where: {
          perfilFornecedorId: perfil.id,
          OR: [
            { status: StatusContratacao.ATIVA },
            {
              status: StatusContratacao.PRE_RESERVADA,
              preReservaExpiraEm: { gt: agora },
            },
          ],
          evento: {
            data: {
              gte: dataInicioMes,
              lte: dataFimMes,
            },
          },
        },
        select: {
          evento: {
            select: {
              data: true,
            },
          },
        },
      }),
    ]);

    const diasLivres: string[] = [];
    const diasOcupados: string[] = [];
    const dias: Array<{ data: string; disponivel: boolean }> = [];

    for (let dia = 1; dia <= ultimoDia; dia++) {
      const dataStr = `${anoStr}-${mesNumeroStr}-${String(dia).padStart(2, '0')}`;
      const dataDiaInicio = new Date(Date.UTC(ano, mesIndex, dia, 0, 0, 0, 0));
      const dataDiaFim = new Date(Date.UTC(ano, mesIndex, dia, 23, 59, 59, 999));

      const temBloqueio = bloqueios.some(
        (b) => b.dataInicio <= dataDiaFim && b.dataFim >= dataDiaInicio,
      );

      const ocupacao = contratacoes.filter((c) => {
        if (!c.evento.data) return false;
        const d = new Date(c.evento.data);
        return d >= dataDiaInicio && d <= dataDiaFim;
      }).length;

      const disponivel = !temBloqueio && ocupacao < perfil.capacidadePorDia;

      if (disponivel) {
        diasLivres.push(dataStr);
      } else {
        diasOcupados.push(dataStr);
      }

      dias.push({ data: dataStr, disponivel });
    }

    return {
      mes: mesStr,
      diasLivres,
      diasOcupados,
      dias,
    };
  }

  async bloquearData(usuarioId: string, dto: BloquearAgendaDto): Promise<BloqueioAgenda> {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
    });

    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const dataInicio = new Date(dto.dataInicio);
    const dataFim = dto.dataFim ? new Date(dto.dataFim) : new Date(dto.dataInicio);

    if (dataFim < dataInicio) {
      throw new BadRequestException('A data final não pode ser anterior à data inicial');
    }

    return this.prisma.bloqueioAgenda.create({
      data: {
        perfilFornecedorId: perfil.id,
        dataInicio,
        dataFim,
        motivo: dto.motivo?.trim() || null,
      },
    });
  }

  async desbloquearData(usuarioId: string, bloqueioId: string): Promise<void> {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
    });

    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const bloqueio = await this.prisma.bloqueioAgenda.findUnique({
      where: { id: bloqueioId },
    });

    if (!bloqueio || bloqueio.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Bloqueio de agenda não encontrado');
    }

    if (bloqueio.origem === OrigemBloqueioAgenda.CONTRATACAO) {
      throw new BadRequestException(
        'Bloqueios originados por contratações só podem ser removidos pelo cancelamento da contratação',
      );
    }

    await this.prisma.bloqueioAgenda.delete({
      where: { id: bloqueioId },
    });
  }

  async alternarDisponivelHoje(usuarioId: string, disponivelHoje: boolean): Promise<{ disponivelHoje: boolean }> {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
    });

    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const atualizado = await this.prisma.perfilFornecedor.update({
      where: { id: perfil.id },
      data: { disponivelHoje },
      select: { disponivelHoje: true },
    });

    return atualizado;
  }
}
