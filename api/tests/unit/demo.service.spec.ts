import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { PerfilUsuario } from '../../src/generated/prisma/client';
import { DemoService } from '../../src/modules/demo/service/demo.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('DemoService — Regras e Segurança do Modo Demonstração', () => {
  let service: DemoService;
  let prismaMock: {
    usuario: { findUnique: jest.Mock; upsert: jest.Mock };
    sessaoUsuario: { create: jest.Mock };
    municipio: { upsert: jest.Mock };
    bairro: { upsert: jest.Mock };
    perfilFornecedor: { upsert: jest.Mock };
    evento: { findMany: jest.Mock; deleteMany: jest.Mock; delete: jest.Mock; create: jest.Mock };
    tarefa: { createMany: jest.Mock; deleteMany: jest.Mock };
    itemCronograma: { createMany: jest.Mock; deleteMany: jest.Mock };
    solicitacao: { create: jest.Mock; deleteMany: jest.Mock };
    proposta: { create: jest.Mock; deleteMany: jest.Mock };
    contratacao: { create: jest.Mock; deleteMany: jest.Mock };
    pagamento: { create: jest.Mock; deleteMany: jest.Mock };
    disponibilidadeAgora: { upsert: jest.Mock };
    itemAgora: { findFirst: jest.Mock; create: jest.Mock };
    historicoPedidoAgora: { deleteMany: jest.Mock };
    itemPedidoAgora: { deleteMany: jest.Mock };
    pedidoAgora: { deleteMany: jest.Mock; create: jest.Mock };
    grupoAgora: { findMany: jest.Mock; delete: jest.Mock; create: jest.Mock };
    opcaoGrupoAgora: { deleteMany: jest.Mock; create: jest.Mock };
    participanteGrupoAgora: { deleteMany: jest.Mock; createMany: jest.Mock };
    denuncia: { deleteMany: jest.Mock; create: jest.Mock };
    notificacao: { create: jest.Mock };
  };
  let jwtMock: { signAsync: jest.Mock };

  const envOriginal = process.env;

  beforeEach(async () => {
    process.env = { ...envOriginal, NODE_ENV: 'test', DEMO_HABILITADA: '1' };

    prismaMock = {
      usuario: {
        findUnique: jest.fn(),
        upsert: jest.fn().mockResolvedValue({ id: 'user-123', nome: 'Marina Alves', perfil: 'ORGANIZADOR' }),
      },
      sessaoUsuario: {
        create: jest.fn().mockResolvedValue({ id: 'sessao-123' }),
      },
      municipio: { upsert: jest.fn().mockResolvedValue({ codigoIbge: 3550308 }) },
      bairro: { upsert: jest.fn().mockResolvedValue({ id: 'bairro-123' }) },
      perfilFornecedor: { upsert: jest.fn().mockResolvedValue({ id: 'forn-123' }) },
      evento: {
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        delete: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockResolvedValue({ id: 'evento-123' }),
      },
      tarefa: { createMany: jest.fn().mockResolvedValue({ count: 3 }), deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      itemCronograma: { createMany: jest.fn().mockResolvedValue({ count: 3 }), deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      solicitacao: { create: jest.fn().mockResolvedValue({ id: 'sol-123' }), deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      proposta: { create: jest.fn().mockResolvedValue({ id: 'prop-123' }), deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      contratacao: { create: jest.fn().mockResolvedValue({ id: 'cont-123' }), deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      pagamento: { create: jest.fn().mockResolvedValue({ id: 'pag-123' }), deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      disponibilidadeAgora: { upsert: jest.fn().mockResolvedValue({}) },
      itemAgora: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'item-123', nome: 'Pizza' }) },
      historicoPedidoAgora: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      itemPedidoAgora: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      pedidoAgora: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }), create: jest.fn().mockResolvedValue({ id: 'ped-123' }) },
      grupoAgora: { findMany: jest.fn().mockResolvedValue([]), delete: jest.fn().mockResolvedValue({}), create: jest.fn().mockResolvedValue({ id: 'grupo-123' }) },
      opcaoGrupoAgora: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }), create: jest.fn().mockResolvedValue({ id: 'opc-123' }) },
      participanteGrupoAgora: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }), createMany: jest.fn().mockResolvedValue({ count: 3 }) },
      denuncia: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }), create: jest.fn().mockResolvedValue({ id: 'den-123' }) },
      notificacao: { create: jest.fn().mockResolvedValue({}) },
    };

    jwtMock = {
      signAsync: jest.fn().mockResolvedValue('jwt-token-demo-assinado'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DemoService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: JwtService, useValue: jwtMock },
      ],
    }).compile();

    service = module.get<DemoService>(DemoService);
  });

  afterAll(() => {
    process.env = envOriginal;
  });

  describe('Segurança — Disponibilidade fora de produção', () => {
    it('deve lançar NotFoundException em ambiente de produção (NODE_ENV=production)', () => {
      process.env.NODE_ENV = 'production';
      process.env.DEMO_HABILITADA = '1';

      expect(() => service.exigirDemoHabilitada()).toThrow(NotFoundException);
    });

    it('deve lançar NotFoundException quando DEMO_HABILITADA for 0 ou indefinido', () => {
      process.env.NODE_ENV = 'development';
      process.env.DEMO_HABILITADA = '0';

      expect(() => service.exigirDemoHabilitada()).toThrow(NotFoundException);
    });

    it('não deve lançar exceção quando fora de produção e DEMO_HABILITADA=1', () => {
      process.env.NODE_ENV = 'development';
      process.env.DEMO_HABILITADA = '1';

      expect(() => service.exigirDemoHabilitada()).not.toThrow();
    });
  });

  describe('Geração de Token de Uso Único (60 segundos)', () => {
    it('deve gerar token para organizador cadastrado', async () => {
      prismaMock.usuario.findUnique.mockResolvedValue({
        id: 'usr-organizador-1',
        nome: 'Marina Alves',
        email: 'marina.alves@exemplo.combina.dev',
        perfil: PerfilUsuario.ORGANIZADOR,
        bloqueadoEm: null,
      });

      const res = await service.solicitarToken({ papel: 'organizador' });

      expect(res.token).toBeDefined();
      expect(typeof res.token).toBe('string');
      expect(res.token.length).toBe(64); // 32 bytes hex
      expect(res.expiraEmSegundos).toBe(60);
      expect(res.papel).toBe('organizador');
      expect(res.usuario.email).toBe('marina.alves@exemplo.combina.dev');
    });

    it('deve recusar solicitação de token para conta que não é demo', async () => {
      await expect(
        service.solicitarToken({ email: 'hacker@malicioso.com' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('deve recusar solicitação sem papel e sem e-mail', async () => {
      await expect(service.solicitarToken({})).rejects.toThrow(BadRequestException);
    });
  });

  describe('Login com Token de Uso Único', () => {
    it('deve autenticar com sucesso na primeira tentativa gerando JWT', async () => {
      prismaMock.usuario.findUnique.mockResolvedValue({
        id: 'usr-organizador-1',
        nome: 'Marina Alves',
        email: 'marina.alves@exemplo.combina.dev',
        perfil: PerfilUsuario.ORGANIZADOR,
        bloqueadoEm: null,
        versaoSessao: 1,
      });

      const tokenRes = await service.solicitarToken({ papel: 'organizador' });
      const loginRes = await service.loginComToken({ token: tokenRes.token });

      expect(loginRes.accessToken).toBe('jwt-token-demo-assinado');
      expect(loginRes.usuario.email).toBe('marina.alves@exemplo.combina.dev');
      expect(prismaMock.sessaoUsuario.create).toHaveBeenCalled();
    });

    it('deve rejeitar na segunda tentativa com o mesmo token (uso único)', async () => {
      prismaMock.usuario.findUnique.mockResolvedValue({
        id: 'usr-organizador-1',
        nome: 'Marina Alves',
        email: 'marina.alves@exemplo.combina.dev',
        perfil: PerfilUsuario.ORGANIZADOR,
        bloqueadoEm: null,
        versaoSessao: 1,
      });

      const tokenRes = await service.solicitarToken({ papel: 'organizador' });

      // 1ª tentativa: sucesso
      await service.loginComToken({ token: tokenRes.token });

      // 2ª tentativa: rejeitado com UnauthorizedException
      await expect(
        service.loginComToken({ token: tokenRes.token }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('deve rejeitar token inexistente', async () => {
      await expect(
        service.loginComToken({ token: 'token-completamente-inexistente-123456' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('deve rejeitar token expirado após 60 segundos', async () => {
      prismaMock.usuario.findUnique.mockResolvedValue({
        id: 'usr-organizador-1',
        nome: 'Marina Alves',
        email: 'marina.alves@exemplo.combina.dev',
        perfil: PerfilUsuario.ORGANIZADOR,
        bloqueadoEm: null,
        versaoSessao: 1,
      });

      const tokenRes = await service.solicitarToken({ papel: 'organizador' });

      // Simula avanço de tempo além de 60 segundos
      const agoraReal = Date.now;
      try {
        Date.now = jest.fn(() => agoraReal() + 65 * 1000); // 65 segundos depois
        await expect(
          service.loginComToken({ token: tokenRes.token }),
        ).rejects.toThrow(UnauthorizedException);
      } finally {
        Date.now = agoraReal;
      }
    });
  });

  describe('Montar Cenário Idempotente', () => {
    it('deve montar o cenário com organizador, propostas, grupo, fila e admin', async () => {
      const res = await service.montarCenario();

      expect(res.ok).toBe(true);
      expect(res.cenario.propostasCompararQtd).toBe(3);
      expect(res.cenario.adminAtencaoItensQtd).toBeGreaterThanOrEqual(1);
      expect(prismaMock.evento.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            nome: 'Aniversário 30 Anos da Marina',
          }),
        }),
      );
      expect(prismaMock.evento.create).toHaveBeenCalled();
      expect(prismaMock.contratacao.create).toHaveBeenCalled();
      expect(prismaMock.grupoAgora.create).toHaveBeenCalled();
      expect(prismaMock.participanteGrupoAgora.createMany).toHaveBeenCalled();
    });
  });
});
