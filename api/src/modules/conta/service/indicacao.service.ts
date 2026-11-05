import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import {
  Prisma,
  StatusContratacao,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { ConfiguracoesPlataformaService } from '../../admin/service/configuracoes-plataforma.service';

export function mascararNome(nome: string): string {
  if (!nome || typeof nome !== 'string') return '';
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) {
    const p = partes[0];
    return p.length <= 2 ? `${p}*` : `${p.slice(0, 2)}${'*'.repeat(Math.max(1, p.length - 2))}`;
  }
  const primeiroNome = partes[0];
  const sobrenomesMascarados = partes
    .slice(1)
    .map((s) => `${s[0]}.***`)
    .join(' ');
  return `${primeiroNome} ${sobrenomesMascarados}`;
}

export interface ItemIndicacaoResposta {
  id: string;
  nomeIndicado: string;
  criadoEm: Date;
  creditoConcedido: boolean;
  creditoConcedidoEm: Date | null;
}

export interface PainelIndicacaoResposta {
  codigo: string;
  indicacoes: ItemIndicacaoResposta[];
}

const CARACTERES_CODIGO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

@Injectable()
export class IndicacaoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
    @Optional() private readonly configuracoes?: ConfiguracoesPlataformaService,
  ) {}

  async gerarCodigoIndicacaoUnico(): Promise<string> {
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      let sufixo = '';
      for (let i = 0; i < 5; i++) {
        const idx = Math.floor(Math.random() * CARACTERES_CODIGO.length);
        sufixo += CARACTERES_CODIGO[idx];
      }
      const codigo = `IND${sufixo}`;
      const existente = await this.prisma.usuario.findUnique({
        where: { codigoIndicacao: codigo },
        select: { id: true },
      });
      if (!existente) {
        return codigo;
      }
    }
    // Fallback com timestamp
    return `IND${Date.now().toString(36).toUpperCase().slice(-5)}`;
  }

  async obterIndicacao(usuarioId: string): Promise<PainelIndicacaoResposta> {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: usuarioId },
      select: { id: true, codigoIndicacao: true },
    });

    let codigo = usuario.codigoIndicacao;
    if (!codigo) {
      codigo = await this.gerarCodigoIndicacaoUnico();
      await this.prisma.usuario.update({
        where: { id: usuarioId },
        data: { codigoIndicacao: codigo },
      });
    }

    const indicacoes = await this.prisma.indicacao.findMany({
      where: { indicadorId: usuarioId },
      include: {
        indicado: {
          select: {
            id: true,
            nome: true,
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });

    return {
      codigo,
      indicacoes: indicacoes.map((i) => ({
        id: i.id,
        nomeIndicado: mascararNome(i.indicado.nome),
        criadoEm: i.criadoEm,
        creditoConcedido: i.creditoConcedido,
        creditoConcedidoEm: i.creditoConcedidoEm,
      })),
    };
  }

  async validarEVincularIndicacao(
    indicadoId: string,
    codigoIndicacao?: string,
    tx?: Prisma.TransactionClient,
  ) {
    if (!codigoIndicacao) return null;
    const codigo = codigoIndicacao.trim().toUpperCase();
    const client = tx || this.prisma;

    const indicador = await client.usuario.findUnique({
      where: { codigoIndicacao: codigo },
      select: { id: true, email: true },
    });

    if (!indicador) {
      throw new BadRequestException('Código de indicação inválido');
    }

    if (indicador.id === indicadoId) {
      throw new BadRequestException('Autoindicação não é permitida');
    }

    const jaIndicado = await client.indicacao.findUnique({
      where: { indicadoId },
    });

    if (jaIndicado) {
      throw new BadRequestException('Usuário já possui indicação vinculada');
    }

    return client.indicacao.create({
      data: {
        indicadorId: indicador.id,
        indicadoId,
        codigoUsado: codigo,
        creditoConcedido: false,
      },
    });
  }

  async processarCreditoPrimeiraContratacao(
    contratacaoId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx || this.prisma;

    const contratacao = await client.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: { select: { organizadorId: true } },
      },
    });

    if (!contratacao) return;

    const organizadorId = contratacao.evento.organizadorId;

    const indicacao = await client.indicacao.findUnique({
      where: { indicadoId: organizadorId },
    });

    if (!indicacao || indicacao.creditoConcedido) {
      return;
    }

    const totalAtivas = await client.contratacao.count({
      where: {
        evento: { organizadorId },
        status: StatusContratacao.ATIVA,
      },
    });

    if (totalAtivas !== 1) {
      return;
    }

    const valorNumerico = this.configuracoes
      ? await this.configuracoes.obterValorCreditoIndicacao()
      : Number(process.env.VALOR_CREDITO_INDICACAO || 50);
    const valorCredito = new Prisma.Decimal(valorNumerico);
    const expiraEm = new Date();
    expiraEm.setFullYear(expiraEm.getFullYear() + 1);

    // Concede crédito para o indicado (organizador que fechou a contratação)
    await client.creditoOrganizador.create({
      data: {
        organizadorId: indicacao.indicadoId,
        contratacaoOrigemId: contratacaoId,
        valor: valorCredito,
        saldo: valorCredito,
        expiraEm,
      },
    });

    // Concede crédito para o indicador
    await client.creditoOrganizador.create({
      data: {
        organizadorId: indicacao.indicadorId,
        contratacaoOrigemId: contratacaoId,
        valor: valorCredito,
        saldo: valorCredito,
        expiraEm,
      },
    });

    // Marca crédito como concedido na indicação
    await client.indicacao.update({
      where: { id: indicacao.id },
      data: {
        creditoConcedido: true,
        creditoConcedidoEm: new Date(),
      },
    });

    // Notificações
    await this.notificacoes.notificar(
      {
        usuarioId: indicacao.indicadoId,
        tipo: TipoNotificacao.CREDITO_RECEBIDO,
        titulo: 'Crédito de indicação recebido',
        mensagem: `Você recebeu R$ ${valorCredito.toFixed(2)} em créditos pela sua primeira contratação! Válido por 1 ano.`,
        link: '/organizador/creditos',
      },
      client,
    );

    await this.notificacoes.notificar(
      {
        usuarioId: indicacao.indicadorId,
        tipo: TipoNotificacao.CREDITO_RECEBIDO,
        titulo: 'Crédito por amigo indicado!',
        mensagem: `Seu amigo indicado fechou a primeira contratação! Você recebeu R$ ${valorCredito.toFixed(2)} em créditos.`,
        link: '/organizador/creditos',
      },
      client,
    );
  }
}
