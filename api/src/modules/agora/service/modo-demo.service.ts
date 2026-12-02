import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  EtiquetaAvaliacaoAgora,
  ModoPedidoAgora,
  PerfilUsuario,
  Prisma,
  StatusChamadoAgora,
  StatusPedidoAgora,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class ModoDemoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ModoDemoService.name);
  private ativo = false;
  private intervaloTimer: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    const isDemo = process.env.AGORA_DEMO === '1';
    // A imagem do Docker já sobe com NODE_ENV=production, então a stack de e2e (e2e/docker-compose.e2e.yml) precisa de
    // uma segunda chave, explícita, para ligar o demo: AGORA_DEMO=1 E AGORA_DEMO_E2E=1. Nenhum outro compose define a segunda.
    const liberadoPeloE2e = process.env.AGORA_DEMO_E2E === '1';
    const isProd = process.env.NODE_ENV === 'production' && !liberadoPeloE2e;
    const isTest = process.env.NODE_ENV === 'test';

    if (isDemo && isProd) {
      this.logger.warn(
        'AVISO DE SEGURANÇA: AGORA_DEMO=1 foi ignorado porque NODE_ENV=production. O modo demo NUNCA pode ser ligado em produção (só a stack de e2e liga, com AGORA_DEMO_E2E=1).',
      );
      this.ativo = false;
      return;
    }

    if (isDemo && !isTest) {
      this.ativo = true;
      this.logger.log(
        'Modo Demo do Combina Agora ATIVADO (AGORA_DEMO=1). Fornecedores demo processarão pedidos e chamados automaticamente.',
      );
      this.iniciarLoop(2000);
    }
  }

  onModuleDestroy(): void {
    this.pararLoop();
  }

  isAtivo(): boolean {
    return this.ativo;
  }

  ativarParaTeste(forcar = true): void {
    this.ativo = forcar;
  }

  iniciarLoop(intervaloMs = 2000): void {
    this.pararLoop();
    this.intervaloTimer = setInterval(() => {
      void this.processarCicloDemo().catch((err: unknown) => {
        this.logger.error('Erro no ciclo do modo demo:', err);
      });
    }, intervaloMs);
  }

  pararLoop(): void {
    if (this.intervaloTimer) {
      clearInterval(this.intervaloTimer);
      this.intervaloTimer = null;
    }
  }

  /**
   * Executa um ciclo completo de verificação e avanço para fornecedores demo.
   * Permite passar um timestamp fixo (agora) para facilitar testes com relógio falso.
   */
  async processarCicloDemo(agora: Date = new Date()): Promise<{
    pedidosAceitos: number;
    pedidosAvancados: number;
    chamadosRespondidos: number;
  }> {
    if (!this.ativo && process.env.NODE_ENV !== 'test') {
      return { pedidosAceitos: 0, pedidosAvancados: 0, chamadosRespondidos: 0 };
    }

    const pedidosAceitos = await this.processarPedidosAguardando(agora);
    const pedidosAvancados = await this.processarPedidosEmAndamento(agora);
    const chamadosRespondidos = await this.processarChamadosAbertos(agora);

    return {
      pedidosAceitos,
      pedidosAvancados,
      chamadosRespondidos,
    };
  }

  /**
   * 1. Pedidos AGUARDANDO de fornecedores com demo=true são aceitos após 3 a 8 segundos.
   */
  private async processarPedidosAguardando(agora: Date): Promise<number> {
    const pedidos = await this.prisma.pedidoAgora.findMany({
      where: {
        status: StatusPedidoAgora.AGUARDANDO,
        perfilFornecedor: { demo: true },
      },
      select: {
        id: true,
        criadoEm: true,
      },
    });

    let aceitos = 0;
    for (const pedido of pedidos) {
      const decorridoMs = agora.getTime() - pedido.criadoEm.getTime();
      // Aceita entre 3s e 8s (se decorrido >= 3000ms)
      if (decorridoMs >= 3000) {
        await this.prisma.$transaction(async (tx) => {
          await tx.pedidoAgora.update({
            where: { id: pedido.id },
            data: { status: StatusPedidoAgora.ACEITO },
          });

          await tx.historicoPedidoAgora.create({
            data: {
              pedidoId: pedido.id,
              statusAnterior: StatusPedidoAgora.AGUARDANDO,
              statusNovo: StatusPedidoAgora.ACEITO,
              autorDescricao: 'MODO_DEMO',
            },
          });
        });
        aceitos++;
      }
    }

    return aceitos;
  }

  /**
   * 2. Pedidos de fornecedores com demo=true avançam de status a cada ~10 segundos até CONCLUIDO.
   * Transições:
   * ACEITO -> PREPARANDO
   * PREPARANDO -> A_CAMINHO (se ENTREGA) ou PRONTO (se RETIRADA ou RESERVA)
   * A_CAMINHO / PRONTO -> CONCLUIDO
   */
  private async processarPedidosEmAndamento(agora: Date): Promise<number> {
    const pedidos = await this.prisma.pedidoAgora.findMany({
      where: {
        status: {
          in: [
            StatusPedidoAgora.ACEITO,
            StatusPedidoAgora.PREPARANDO,
            StatusPedidoAgora.A_CAMINHO,
            StatusPedidoAgora.PRONTO,
          ],
        },
        perfilFornecedor: { demo: true },
      },
      include: {
        perfilFornecedor: {
          select: { usuarioId: true },
        },
        historico: {
          orderBy: { criadoEm: 'desc' },
          take: 1,
        },
      },
    });

    let avancados = 0;
    for (const pedido of pedidos) {
      const ultimaTransicao = pedido.historico[0]?.criadoEm ?? pedido.atualizadoEm;
      const decorridoMs = agora.getTime() - ultimaTransicao.getTime();

      if (decorridoMs >= 10000) {
        let proximoStatus: StatusPedidoAgora | null = null;

        if (pedido.status === StatusPedidoAgora.ACEITO) {
          proximoStatus = StatusPedidoAgora.PREPARANDO;
        } else if (pedido.status === StatusPedidoAgora.PREPARANDO) {
          proximoStatus =
            pedido.modo === ModoPedidoAgora.ENTREGA
              ? StatusPedidoAgora.A_CAMINHO
              : StatusPedidoAgora.PRONTO;
        } else if (
          pedido.status === StatusPedidoAgora.A_CAMINHO ||
          pedido.status === StatusPedidoAgora.PRONTO
        ) {
          proximoStatus = StatusPedidoAgora.CONCLUIDO;
        }

        if (proximoStatus) {
          await this.prisma.$transaction(async (tx) => {
            await tx.pedidoAgora.update({
              where: { id: pedido.id },
              data: { status: proximoStatus! },
            });

            await tx.historicoPedidoAgora.create({
              data: {
                pedidoId: pedido.id,
                statusAnterior: pedido.status,
                statusNovo: proximoStatus!,
                autorDescricao: 'MODO_DEMO',
              },
            });

            if (proximoStatus === StatusPedidoAgora.CONCLUIDO && pedido.perfilFornecedor?.usuarioId) {
              const jaAvaliou = await tx.avaliacaoAgora?.findUnique?.({
                where: {
                  pedidoId_autorId: {
                    pedidoId: pedido.id,
                    autorId: pedido.perfilFornecedor.usuarioId,
                  },
                },
              });
              if (!jaAvaliou && tx.avaliacaoAgora?.create) {
                await tx.avaliacaoAgora.create({
                  data: {
                    pedidoId: pedido.id,
                    autorId: pedido.perfilFornecedor.usuarioId,
                    autorPapel: PerfilUsuario.FORNECEDOR,
                    nota: 5,
                    etiquetas: [
                      EtiquetaAvaliacaoAgora.EDUCADO,
                      EtiquetaAvaliacaoAgora.PAGOU_CERTINHO,
                    ],
                    revelada: false,
                  },
                });
              }
            }
          });
          avancados++;
        }
      }
    }

    return avancados;
  }

  /**
   * 3. Chamados em ABERTO com fornecedores demo recebem resposta com preço
   * e, sendo a primeira resposta válida, fecham o chamado e viram um PedidoAgora ACEITO.
   */
  private async processarChamadosAbertos(agora: Date): Promise<number> {
    const chamados = await this.prisma.chamadoAgora.findMany({
      where: {
        status: StatusChamadoAgora.ABERTO,
        expiraEm: { gt: agora },
      },
      include: {
        respostas: {
          where: {
            perfilFornecedor: { demo: true },
            respondidoEm: null,
          },
          include: {
            perfilFornecedor: true,
          },
        },
      },
    });

    let respondidos = 0;
    for (const chamado of chamados) {
      if (chamado.respostas.length === 0) continue;

      const respostaPendente = chamado.respostas[0];
      const orcamento = chamado.orcamentoMaximo ? Number(chamado.orcamentoMaximo) : null;
      const valorProposto = orcamento ? Number((orcamento * 0.9).toFixed(2)) : 50;

      await this.prisma.$transaction(async (tx) => {
        // Bloqueia e confere se o chamado ainda está ABERTO
        const chamadoAtual = await tx.chamadoAgora.findUnique({
          where: { id: chamado.id },
        });

        if (!chamadoAtual || chamadoAtual.status !== StatusChamadoAgora.ABERTO) {
          return;
        }

        // 1. Marca resposta como respondida e vencedora
        await tx.respostaChamadoAgora.update({
          where: { id: respostaPendente.id },
          data: {
            valor: new Prisma.Decimal(valorProposto),
            aceito: true,
            venceu: true,
            respondidoEm: agora,
          },
        });

        // 2. Fecha chamado
        await tx.chamadoAgora.update({
          where: { id: chamado.id },
          data: {
            status: StatusChamadoAgora.ATENDIDO,
            fornecedorVencedorId: respostaPendente.perfilFornecedorId,
          },
        });

        // 3. Cria PedidoAgora ACEITO decorrente do chamado
        const novoPedido = await tx.pedidoAgora.create({
          data: {
            clienteId: chamado.clienteId,
            perfilFornecedorId: respostaPendente.perfilFornecedorId,
            chamadoOrigemId: chamado.id,
            modo: ModoPedidoAgora.ENTREGA,
            status: StatusPedidoAgora.ACEITO,
            endereco: chamado.endereco,
            bairroId: chamado.bairroId,
            municipioId: chamado.municipioId,
            horarioDesejado: chamado.horarioDesejado,
            numeroPessoas: chamado.numeroPessoas,
            observacao: chamado.descricao,
            subtotal: new Prisma.Decimal(valorProposto),
            taxaEntrega: new Prisma.Decimal(0),
            total: new Prisma.Decimal(valorProposto),
            itens: {
              create: {
                nome: chamado.descricao.slice(0, 80),
                quantidade: 1,
                precoUnitario: new Prisma.Decimal(valorProposto),
                subtotal: new Prisma.Decimal(valorProposto),
              },
            },
            historico: {
              create: {
                statusNovo: StatusPedidoAgora.ACEITO,
                autorDescricao: 'MODO_DEMO',
              },
            },
          },
        });

        if (novoPedido) {
          respondidos++;
        }
      });
    }

    return respondidos;
  }
}
