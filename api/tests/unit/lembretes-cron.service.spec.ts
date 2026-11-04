import { PapelAvaliacao, StatusContratacao, StatusEvento, TipoNotificacao } from '../../src/generated/prisma/client';
import { LembretesCronService } from '../../src/modules/notificacoes/service/lembretes-cron.service';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('LembretesCronService', () => {
  let service: LembretesCronService;
  let prisma: any;
  let notificacoes: jest.Mocked<NotificacoesService>;

  beforeEach(() => {
    prisma = {
      evento: {
        findMany: jest.fn(),
      },
      contratacao: {
        findMany: jest.fn(),
      },
      lembreteEnviado: {
        create: jest.fn(),
      },
    };

    notificacoes = {
      notificar: jest.fn().mockResolvedValue({} as any),
    } as unknown as jest.Mocked<NotificacoesService>;

    service = new LembretesCronService(prisma as PrismaService, notificacoes);
  });

  describe('lembreteEvento7Dias', () => {
    const agora = new Date('2026-11-04T12:00:00Z');
    const eventoId = 'evento-7d-uuid';
    const organizadorId = 'org-uuid-1';

    it('deve enviar lembrete de 7 dias e registrar idempotência', async () => {
      prisma.evento.findMany.mockResolvedValue([
        { id: eventoId, nome: 'Casamento Teste', organizadorId },
      ]);
      prisma.lembreteEnviado.create.mockResolvedValue({ id: 'lemb-1', chave: `lembrete:evento:7dias:${eventoId}` });

      const count = await service.lembreteEvento7Dias(agora);

      expect(count).toBe(1);
      expect(prisma.lembreteEnviado.create).toHaveBeenCalledWith({
        data: { chave: `lembrete:evento:7dias:${eventoId}` },
      });
      expect(notificacoes.notificar).toHaveBeenCalledWith({
        usuarioId: organizadorId,
        tipo: TipoNotificacao.LEMBRETE_EVENTO,
        titulo: 'Lembrete: seu evento acontece em 7 dias',
        mensagem: expect.stringContaining('Casamento Teste'),
        link: `/eventos/${eventoId}`,
      });
    });

    it('não deve enviar se já foi registrado anteriormente (idempotência)', async () => {
      prisma.evento.findMany.mockResolvedValue([
        { id: eventoId, nome: 'Casamento Teste', organizadorId },
      ]);
      // Simula erro de constraint unique no Prisma
      prisma.lembreteEnviado.create.mockRejectedValue(new Error('Unique constraint failed'));

      const count = await service.lembreteEvento7Dias(agora);

      expect(count).toBe(0);
      expect(notificacoes.notificar).not.toHaveBeenCalled();
    });
  });

  describe('lembreteEvento1Dia', () => {
    const agora = new Date('2026-11-04T12:00:00Z');
    const eventoId = 'evento-1d-uuid';
    const organizadorId = 'org-uuid-1';

    it('deve enviar lembrete de 1 dia (amanhã) e registrar idempotência', async () => {
      prisma.evento.findMany.mockResolvedValue([
        { id: eventoId, nome: 'Festa 15 Anos', organizadorId },
      ]);
      prisma.lembreteEnviado.create.mockResolvedValue({ id: 'lemb-2', chave: `lembrete:evento:1dia:${eventoId}` });

      const count = await service.lembreteEvento1Dia(agora);

      expect(count).toBe(1);
      expect(notificacoes.notificar).toHaveBeenCalledWith({
        usuarioId: organizadorId,
        tipo: TipoNotificacao.LEMBRETE_EVENTO,
        titulo: 'Lembrete: seu evento acontece amanhã',
        mensagem: expect.stringContaining('Festa 15 Anos'),
        link: `/eventos/${eventoId}`,
      });
    });

    it('não deve reenviar lembrete de 1 dia se já registrado', async () => {
      prisma.evento.findMany.mockResolvedValue([
        { id: eventoId, nome: 'Festa 15 Anos', organizadorId },
      ]);
      prisma.lembreteEnviado.create.mockRejectedValue(new Error('Unique constraint failed'));

      const count = await service.lembreteEvento1Dia(agora);

      expect(count).toBe(0);
      expect(notificacoes.notificar).not.toHaveBeenCalled();
    });
  });

  describe('lembreteSaldo3Dias', () => {
    const agora = new Date('2026-11-04T12:00:00Z');
    const contratacaoId = 'cont-saldo-uuid';
    const organizadorId = 'org-uuid-1';

    it('deve enviar lembrete para organizador sobre saldo a vencer em 3 dias', async () => {
      prisma.contratacao.findMany.mockResolvedValue([
        {
          id: contratacaoId,
          saldoRestante: 1500,
          evento: { id: 'ev-1', nome: 'Formatura', organizadorId },
          perfilFornecedor: { nomeComercial: 'Buffet Delícia' },
        },
      ]);
      prisma.lembreteEnviado.create.mockResolvedValue({ id: 'lemb-3', chave: `lembrete:saldo:3dias:${contratacaoId}` });

      const count = await service.lembreteSaldo3Dias(agora);

      expect(count).toBe(1);
      expect(notificacoes.notificar).toHaveBeenCalledWith({
        usuarioId: organizadorId,
        tipo: TipoNotificacao.SALDO_A_VENCER,
        titulo: 'Lembrete: saldo da contratação a vencer em 3 dias',
        mensagem: expect.stringContaining('R$ 1500.00'),
        link: `/organizador/contratacoes/${contratacaoId}`,
      });
    });

    it('não deve duplicar lembrete de saldo para a mesma contratação', async () => {
      prisma.contratacao.findMany.mockResolvedValue([
        {
          id: contratacaoId,
          saldoRestante: 1500,
          evento: { id: 'ev-1', nome: 'Formatura', organizadorId },
          perfilFornecedor: { nomeComercial: 'Buffet Delícia' },
        },
      ]);
      prisma.lembreteEnviado.create.mockRejectedValue(new Error('Unique constraint'));

      const count = await service.lembreteSaldo3Dias(agora);

      expect(count).toBe(0);
      expect(notificacoes.notificar).not.toHaveBeenCalled();
    });
  });

  describe('lembreteAvaliarAposEvento', () => {
    const agora = new Date('2026-11-04T12:00:00Z');
    const contratacaoId = 'cont-aval-uuid';
    const organizadorId = 'org-uuid-1';
    const fornecedorUsuarioId = 'forn-user-uuid';

    it('deve lembrar organizador e fornecedor caso nenhum tenha avaliado', async () => {
      prisma.contratacao.findMany.mockResolvedValue([
        {
          id: contratacaoId,
          evento: { id: 'ev-1', nome: 'Evento Concluído', organizadorId },
          perfilFornecedor: { id: 'perf-1', usuarioId: fornecedorUsuarioId, nomeComercial: 'DJ Som' },
          avaliacoes: [],
        },
      ]);
      prisma.lembreteEnviado.create.mockResolvedValue({ id: 'lemb', chave: 'chave' });

      const count = await service.lembreteAvaliarAposEvento(agora);

      expect(count).toBe(2);
      expect(notificacoes.notificar).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: organizadorId,
          tipo: TipoNotificacao.LEMBRETE_AVALIACAO,
          link: `/organizador/contratacoes/${contratacaoId}`,
        }),
      );
      expect(notificacoes.notificar).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: fornecedorUsuarioId,
          tipo: TipoNotificacao.LEMBRETE_AVALIACAO,
          link: `/fornecedor/contratacoes/${contratacaoId}`,
        }),
      );
    });

    it('não deve lembrar quem já avaliou', async () => {
      prisma.contratacao.findMany.mockResolvedValue([
        {
          id: contratacaoId,
          evento: { id: 'ev-1', nome: 'Evento Concluído', organizadorId },
          perfilFornecedor: { id: 'perf-1', usuarioId: fornecedorUsuarioId, nomeComercial: 'DJ Som' },
          avaliacoes: [{ autor: PapelAvaliacao.ORGANIZADOR }],
        },
      ]);
      prisma.lembreteEnviado.create.mockResolvedValue({ id: 'lemb', chave: 'chave' });

      const count = await service.lembreteAvaliarAposEvento(agora);

      expect(count).toBe(1);
      // Notifica só o fornecedor
      expect(notificacoes.notificar).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: fornecedorUsuarioId,
          tipo: TipoNotificacao.LEMBRETE_AVALIACAO,
        }),
      );
    });

    it('não deve reenviar lembrete de avaliação já enviado (idempotência)', async () => {
      prisma.contratacao.findMany.mockResolvedValue([
        {
          id: contratacaoId,
          evento: { id: 'ev-1', nome: 'Evento Concluído', organizadorId },
          perfilFornecedor: { id: 'perf-1', usuarioId: fornecedorUsuarioId, nomeComercial: 'DJ Som' },
          avaliacoes: [],
        },
      ]);
      // Falha ao gravar chave única
      prisma.lembreteEnviado.create.mockRejectedValue(new Error('Unique key error'));

      const count = await service.lembreteAvaliarAposEvento(agora);

      expect(count).toBe(0);
      expect(notificacoes.notificar).not.toHaveBeenCalled();
    });
  });
});
