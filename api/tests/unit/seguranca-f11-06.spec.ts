import { NotFoundException, ValidationPipe } from '@nestjs/common';
import express from 'express';
import request from 'supertest';
import {
  PapelAvaliacao,
  StatusPedidoAgora,
} from '../../src/generated/prisma/client';
import { interpretarTrustProxy } from '../../src/config/trust-proxy';
import { AvaliacoesAgoraService } from '../../src/modules/agora/avaliacoes/avaliacoes-agora.service';
import { CriarAvaliacaoDto } from '../../src/modules/avaliacoes/dto/criar-avaliacao.dto';
import { AvaliacoesService } from '../../src/modules/avaliacoes/service/avaliacoes.service';
import { validarEtiquetasContratacao } from '../../src/modules/avaliacoes/utils/etiquetas-reputacao';
import { normalizarOrigensPermitidas } from '../../src/modules/chat/gateway/socket-io.adapter';
import { ContratacoesController } from '../../src/modules/contratacoes/controller/contratacoes.controller';
import { SELECT_CONTRATACAO } from '../../src/modules/contratacoes/repository/contratacao.select';
import { FiltroComplementosAgoraDto } from '../../src/modules/recomendacoes/dto/filtro-recomendacoes-agora.dto';
import { RecomendacoesRepository } from '../../src/modules/recomendacoes/repository/recomendacoes.repository';
import { RecomendacoesService } from '../../src/modules/recomendacoes/service/recomendacoes.service';
import { SolicitacoesService } from '../../src/modules/solicitacoes/service/solicitacoes.service';

describe('Regressão de segurança final (f11-06)', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  it('AvaliacoesAgoraService retorna 404 (não 400) para terceiro em pedido ainda não concluído', async () => {
    const prismaMock = {
      pedidoAgora: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ped-1',
          clienteId: 'dono-1',
          status: StatusPedidoAgora.AGUARDANDO,
          cliente: { id: 'dono-1', nome: 'Maria' },
          perfilFornecedor: { id: 'pf-1', usuarioId: 'forn-1', nomeComercial: 'Loja' },
        }),
      },
    };
    const service = new AvaliacoesAgoraService(prismaMock as never);

    await expect(
      service.avaliarPedido('intruso-1', 'ped-1', { nota: 5, etiquetas: [] }),
    ).rejects.toThrow(NotFoundException);
  });

  it('SELECT_CONTRATACAO e AvaliacoesService.listarPorContratacao filtram avaliações ocultadas pela moderação', async () => {
    expect(SELECT_CONTRATACAO.avaliacoes.where).toEqual({ ocultadaEm: null });

    const prismaMock = {
      contratacao: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'c-1',
          evento: { organizadorId: 'org-1' },
          perfilFornecedor: { usuarioId: 'forn-1' },
        }),
      },
    };
    const repoMock = {
      buscarPorContratacao: jest.fn().mockResolvedValue([
        {
          id: 'av-visivel',
          autor: PapelAvaliacao.ORGANIZADOR,
          revelada: true,
          ocultadaEm: null,
          comentario: 'Ótimo serviço',
        },
        {
          id: 'av-oculta',
          autor: PapelAvaliacao.FORNECEDOR,
          revelada: true,
          ocultadaEm: new Date(),
          comentario: 'Comentário moderado',
        },
      ]),
    };

    const service = new AvaliacoesService(
      repoMock as never,
      {} as never,
      prismaMock as never,
      {} as never,
    );

    const resultado = await service.listarPorContratacao('org-1', 'c-1');
    expect(resultado.map((a) => a.id)).toEqual(['av-visivel']);
  });

  it('SolicitacoesService.buscarPorId oculta notaMedia quando organizador tem menos de 3 avaliações e não vaza email', async () => {
    const solicitacaoMock = {
      id: 'sol-1',
      eventoId: 'ev-1',
      perfilFornecedorId: 'pf-1',
      servicoId: null,
      mensagem: 'Olá',
      moodboardAnexado: false,
      comboId: null,
      combo: null,
      status: 'PENDENTE',
      motivoRecusa: null,
      criadoEm: new Date(),
      atualizadoEm: new Date(),
      evento: {
        id: 'ev-1',
        nome: 'Aniversário',
        data: new Date(),
        cidade: 'São Paulo',
        uf: 'SP',
        convidadosEstimados: 50,
        organizadorId: 'org-1',
        organizador: {
          id: 'org-1',
          nome: 'Ana',
          email: 'ana.privado@teste.com',
        },
      },
      servico: null,
      propostas: [],
    };

    const service = new SolicitacoesService(
      { buscarPorIdCompleta: jest.fn().mockResolvedValue(solicitacaoMock) } as never,
      {} as never,
      { buscarPorUsuarioId: jest.fn().mockResolvedValue({ id: 'pf-1' }) } as never,
      {} as never,
      {
        obterStatsOrganizador: jest.fn().mockResolvedValue({
          notaMedia: 2.0,
          totalAvaliacoes: 1,
        }),
      } as never,
      {} as never,
      { conversaSilenciada: { findUnique: jest.fn().mockResolvedValue(null) } } as never,
    );

    const detalhe = (await service.buscarPorId('forn-user-1', 'sol-1')) as {
      evento: { organizador: Record<string, unknown> };
    };
    expect(detalhe.evento.organizador.notaMedia).toBeNull();
    expect(detalhe.evento.organizador.totalAvaliacoes).toBe(1);
    expect(detalhe.evento.organizador.novoNoCombina).toBe(true);
    expect(detalhe.evento.organizador.email).toBeUndefined();
  });

  it('RecomendacoesRepository filtra autor ORGANIZADOR e ocultadaEm null nas agregações de nota', async () => {
    const findManyAvaliacao = jest.fn().mockResolvedValue([]);
    const prismaMock = {
      perfilFornecedor: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'pf-1',
            nomeComercial: 'Buffet',
            descricao: 'Desc',
            cidade: 'SP',
            uf: 'SP',
            municipioId: 3550308,
            bairroId: null,
            bairro: null,
            logoUrl: null,
            capaUrl: null,
            verificado: true,
            servicos: [],
          },
        ]),
      },
      favorito: {
        findMany: jest.fn().mockResolvedValue([
          {
            perfilFornecedor: {
              id: 'pf-1',
              nomeComercial: 'Buffet',
              descricao: 'Desc',
              cidade: 'SP',
              uf: 'SP',
              municipioId: 3550308,
              bairroId: null,
              bairro: null,
              logoUrl: null,
              capaUrl: null,
              verificado: true,
              servicos: [],
            },
          },
        ]),
      },
      avaliacao: { findMany: findManyAvaliacao },
    };

    const repo = new RecomendacoesRepository(prismaMock as never);
    await repo.buscarFornecedoresPorIds(['pf-1']);
    await repo.buscarFornecedoresPorCategorias([], {});
    await repo.buscarFavoritosOrganizador('org-1');

    expect(findManyAvaliacao).toHaveBeenCalledTimes(3);
    for (const chamada of findManyAvaliacao.mock.calls) {
      expect(chamada[0].where).toMatchObject({
        autor: PapelAvaliacao.ORGANIZADOR,
        revelada: true,
        ocultadaEm: null,
      });
    }
  });

  it('CriarAvaliacaoDto limita tamanho de etiquetas, valida nota e bloqueia mass assignment', async () => {
    await expect(
      pipe.transform(
        { nota: 5, etiquetas: ['A'.repeat(41)] },
        { type: 'body', metatype: CriarAvaliacaoDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { nota: 5, etiquetas: ['PONTUAL'], ocultadaEm: null },
        { type: 'body', metatype: CriarAvaliacaoDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { nota: 'invalida' },
        { type: 'body', metatype: CriarAvaliacaoDto },
      ),
    ).rejects.toThrow();

    const validacao = validarEtiquetasContratacao(PapelAvaliacao.ORGANIZADOR, ['PAYLOAD_SECRETO_123']);
    expect(validacao.valido).toBe(false);
    expect(validacao.motivo).not.toContain('PAYLOAD_SECRETO_123');
  });

  it('FiltroComplementosAgoraDto valida whitelist/tamanho de categoria e RecomendacoesService limita cache em memória', async () => {
    await expect(
      pipe.transform(
        { categoria: 'X'.repeat(50) },
        { type: 'query', metatype: FiltroComplementosAgoraDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { categoria: 'INEXISTENTE' },
        { type: 'query', metatype: FiltroComplementosAgoraDto },
      ),
    ).rejects.toThrow();

    const valido = (await pipe.transform(
      { categoria: 'comida' },
      { type: 'query', metatype: FiltroComplementosAgoraDto },
    )) as FiltroComplementosAgoraDto;
    expect(valido.categoria).toBe('COMIDA');

    const repoMock = {
      buscarItensAgoraPorCategorias: jest.fn().mockResolvedValue([]),
    };
    const service = new RecomendacoesService(repoMock as never);
    for (let i = 0; i < RecomendacoesService.MAX_ENTRADAS_CACHE + 50; i++) {
      await service.recomendarComplementosAgora({
        categoria: 'COMIDA',
        fornecedorId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      });
    }
    const mapaInterno = (service as unknown as { cache: Map<string, unknown> }).cache;
    expect(mapaInterno.size).toBeLessThanOrEqual(RecomendacoesService.MAX_ENTRADAS_CACHE);
  });

  it('normalizarOrigensPermitidas rejeita curinga "*" e protocolos inválidos', () => {
    expect(() => normalizarOrigensPermitidas('*')).toThrow();
    expect(() => normalizarOrigensPermitidas('https://app.combina.dev', '*')).toThrow();
    expect(() => normalizarOrigensPermitidas('javascript:alert(1)')).toThrow();
    expect(() => normalizarOrigensPermitidas('nao-eh-url')).toThrow();
    expect(
      normalizarOrigensPermitidas('https://app.combina.dev/caminho-extra', 'http://localhost:3000/'),
    ).toEqual(['https://app.combina.dev', 'http://localhost:3000']);
  });

  it('aceitarContrato usa req.ip (ignora X-Forwarded-For cru) e TRUST_PROXY=cloudrun impede forja de IP', async () => {
    const contratosService = { aceitarContrato: jest.fn().mockResolvedValue({ ok: true }) };
    const controller = new ContratacoesController({} as never, contratosService as never);

    await controller.aceitarContrato(
      {
        usuario: { id: 'u-1', perfil: 'ORGANIZADOR' },
        ip: '203.0.113.5',
        headers: { 'x-forwarded-for': '1.1.1.1', 'user-agent': 'Teste' },
      } as never,
      '00000000-0000-4000-8000-000000000001',
    );
    expect(contratosService.aceitarContrato).toHaveBeenCalledWith(
      'u-1',
      '00000000-0000-4000-8000-000000000001',
      '203.0.113.5',
      'Teste',
    );

    const app = express();
    app.set('trust proxy', interpretarTrustProxy('cloudrun'));
    app.get('/ip', (req, res) => res.json({ ip: req.ip }));

    const res = await request(app)
      .get('/ip')
      .set('X-Forwarded-For', '9.9.9.9, 203.0.113.5');
    expect(res.body.ip).toBe('203.0.113.5');
  });
});
