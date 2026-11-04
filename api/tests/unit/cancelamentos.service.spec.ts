import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import {
  PapelCancelamento,
  Prisma,
  StatusContratacao,
} from '../../src/generated/prisma/client';
import { CancelamentosService } from '../../src/modules/cancelamentos/service/cancelamentos.service';
import { calcularReembolso } from '../../src/modules/cancelamentos/service/reembolso.util';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';
import { PagamentosService } from '../../src/modules/pagamentos/service/pagamentos.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('CancelamentosService e calcularReembolso', () => {
  describe('calcularReembolso', () => {
    const dataEvento = new Date('2026-11-10T12:00:00.000Z');

    it('deve retornar 100% para o organizador se cancelado exatamente 7 dias antes', () => {
      // 7 dias antes = 2026-11-03T12:00:00.000Z
      const dataCancelamento = new Date('2026-11-03T12:00:00.000Z');
      const valor = new Prisma.Decimal('100.01');

      const reembolso = calcularReembolso(
        PapelCancelamento.ORGANIZADOR,
        valor,
        dataEvento,
        dataCancelamento,
      );

      expect(reembolso.toFixed(2)).toBe('100.01');
    });

    it('deve retornar 50% com arredondamento meio para cima para 6 dias e 23h antes (100,01 -> 50,01)', () => {
      // 6 dias e 23h antes = 2026-11-03T13:00:00.000Z
      const dataCancelamento = new Date('2026-11-03T13:00:00.000Z');
      const valor = new Prisma.Decimal('100.01');

      const reembolso = calcularReembolso(
        PapelCancelamento.ORGANIZADOR,
        valor,
        dataEvento,
        dataCancelamento,
      );

      // 100.01 * 0.5 = 50.005 -> 50.01
      expect(reembolso.toFixed(2)).toBe('50.01');
    });

    it('deve calcular corretamente 50% para outros valores com meio para cima', () => {
      const dataCancelamento = new Date('2026-11-09T12:00:00.000Z'); // 1 dia antes
      const valorPar = new Prisma.Decimal('100.00');
      expect(
        calcularReembolso(
          PapelCancelamento.ORGANIZADOR,
          valorPar,
          dataEvento,
          dataCancelamento,
        ).toFixed(2),
      ).toBe('50.00');

      const valorImpar2 = new Prisma.Decimal('100.03'); // 100.03 * 0.5 = 50.015 -> 50.02
      expect(
        calcularReembolso(
          PapelCancelamento.ORGANIZADOR,
          valorImpar2,
          dataEvento,
          dataCancelamento,
        ).toFixed(2),
      ).toBe('50.02');
    });

    it('deve retornar sempre 100% quando o cancelamento for pelo fornecedor mesmo com menos de 7 dias', () => {
      const dataCancelamento = new Date('2026-11-09T12:00:00.000Z'); // 1 dia antes
      const valor = new Prisma.Decimal('100.01');

      const reembolso = calcularReembolso(
        PapelCancelamento.FORNECEDOR,
        valor,
        dataEvento,
        dataCancelamento,
      );

      expect(reembolso.toFixed(2)).toBe('100.01');
    });
  });

  describe('CancelamentosService', () => {
    let service: CancelamentosService;
    let prismaMock: any;
    let pagamentosMock: any;
    let notificacoesMock: any;

    const organizadorId = 'org-uuid-1';
    const fornecedorUsuarioId = 'forn-user-uuid-1';
    const terceiroId = 'terceiro-uuid-1';
    const contratacaoId = 'contratacao-uuid-1';

    const contratacaoBase = {
      id: contratacaoId,
      valor: new Prisma.Decimal('2000.00'),
      status: StatusContratacao.ATIVA,
      evento: {
        organizadorId,
        data: new Date(Date.now() + 10 * 24 * 3600 * 1000), // 10 dias no futuro
      },
      perfilFornecedor: {
        usuarioId: fornecedorUsuarioId,
      },
    };

    beforeEach(() => {
      prismaMock = {
        contratacao: {
          findUnique: jest.fn(),
          updateMany: jest.fn(),
          findUniqueOrThrow: jest.fn(),
        },
        $transaction: jest.fn().mockImplementation((fn: (tx: any) => any) =>
          fn({
            contratacao: {
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
              findUniqueOrThrow: jest.fn().mockResolvedValue({
                id: contratacaoId,
                status: StatusContratacao.CANCELADA,
              }),
            },
            pagamento: {
              findMany: jest.fn().mockResolvedValue([]),
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            creditoOrganizador: {
              create: jest.fn().mockResolvedValue({ id: 'cred-1' }),
            },
            bloqueioAgenda: {
              deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
          }),
        ),
      };

      pagamentosMock = {
        processarReembolsoSimulado: jest.fn().mockResolvedValue({ id: 'pag-reembolso-1' }),
      };

      notificacoesMock = {
        notificar: jest.fn().mockResolvedValue({ id: 'notif-1' }),
      };

      service = new CancelamentosService(
        prismaMock as unknown as PrismaService,
        pagamentosMock as unknown as PagamentosService,
        notificacoesMock as unknown as NotificacoesService,
        { registrar: jest.fn().mockResolvedValue(undefined), registrarEm: jest.fn().mockResolvedValue(undefined) } as never,
      );
    });

    it('organizador pode cancelar e gera reembolso', async () => {
      prismaMock.contratacao.findUnique.mockResolvedValue(contratacaoBase);

      const res = await service.cancelar(organizadorId, contratacaoId, {
        motivo: 'Imprevisto familiar',
      });

      expect(res).toBeDefined();
      expect(pagamentosMock.processarReembolsoSimulado).toHaveBeenCalled();
    });

    it('fornecedor pode cancelar e gera reembolso de 100%', async () => {
      prismaMock.contratacao.findUnique.mockResolvedValue(contratacaoBase);

      const res = await service.cancelar(fornecedorUsuarioId, contratacaoId, {
        motivo: 'Problema na agenda',
      });

      expect(res).toBeDefined();
      expect(pagamentosMock.processarReembolsoSimulado).toHaveBeenCalledWith(
        contratacaoId,
        expect.any(Object),
        expect.anything(),
      );
    });

    it('terceiro não pode cancelar e recebe 404', async () => {
      prismaMock.contratacao.findUnique.mockResolvedValue(contratacaoBase);

      await expect(
        service.cancelar(terceiroId, contratacaoId, { motivo: 'Intruso' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('não pode cancelar após a data do evento (lança 400)', async () => {
      const contratacaoPassada = {
        ...contratacaoBase,
        evento: {
          ...contratacaoBase.evento,
          data: new Date(Date.now() - 1000), // evento no passado
        },
      };
      prismaMock.contratacao.findUnique.mockResolvedValue(contratacaoPassada);

      await expect(
        service.cancelar(organizadorId, contratacaoId, { motivo: 'Evento já passou' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('não pode cancelar se contratação não estiver ativa (lança 409)', async () => {
      const contratacaoCancelada = {
        ...contratacaoBase,
        status: StatusContratacao.CANCELADA,
      };
      prismaMock.contratacao.findUnique.mockResolvedValue(contratacaoCancelada);

      await expect(
        service.cancelar(organizadorId, contratacaoId, { motivo: 'Cancelar de novo' }),
      ).rejects.toThrow(ConflictException);
    });
  });
});
