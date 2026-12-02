import { NotFoundException } from '@nestjs/common';
import { PerfilUsuario, StatusAprovacaoFornecedor } from '../../src/generated/prisma/client';
import {
  agregarReputacao,
  ReputacaoRepository,
} from '../../src/modules/avaliacoes/repository/reputacao.repository';
import { ReputacaoService } from '../../src/modules/avaliacoes/service/reputacao.service';

describe('ReputacaoService e agregarReputacao', () => {
  describe('agregarReputacao', () => {
    it('marca novoNoCombina e oculta média quando há menos de 3 avaliações', () => {
      const res = agregarReputacao(
        [{ nota: 5, etiquetas: ['EDUCADO', 'PAGOU_CERTINHO'] }],
        [{ nota: 4, etiquetas: ['EDUCADO'] }],
      );

      expect(res.total).toBe(2);
      expect(res.novoNoCombina).toBe(true);
      expect(res.media).toBeNull();
      expect(res.totalContratacoes).toBe(1);
      expect(res.totalAgora).toBe(1);
      expect(res.etiquetasTop[0]).toEqual({ codigo: 'EDUCADO', rotulo: 'Educado', total: 2 });
    });

    it('calcula média somando contratações e Agora, top 3 etiquetas e distribuição quando há 3+ avaliações', () => {
      const res = agregarReputacao(
        [
          { nota: 5, etiquetas: ['EDUCADO', 'PAGOU_CERTINHO', 'COMUNICACAO_CLARA'] },
          { nota: 4, etiquetas: ['EDUCADO', 'LOCAL_ORGANIZADO'] },
        ],
        [
          { nota: 5, etiquetas: ['EDUCADO', 'PAGOU_CERTINHO'] },
          { nota: 3, etiquetas: ['ENDERECO_CERTO'] },
        ],
      );

      expect(res.total).toBe(4);
      expect(res.novoNoCombina).toBe(false);
      expect(res.media).toBe(4.3); // (5+4+5+3)/4 = 4.25 -> 4.3
      expect(res.etiquetasTop).toHaveLength(3);
      expect(res.etiquetasTop[0]).toEqual({ codigo: 'EDUCADO', rotulo: 'Educado', total: 3 });
      expect(res.etiquetasTop[1]).toEqual({
        codigo: 'PAGOU_CERTINHO',
        rotulo: 'Pagou certinho',
        total: 2,
      });
      expect(res.distribuicao).toEqual({
        estrela5: 2,
        estrela4: 1,
        estrela3: 1,
        estrela2: 0,
        estrela1: 0,
      });
    });
  });

  describe('ReputacaoService autorização', () => {
    let repo: jest.Mocked<ReputacaoRepository>;
    let service: ReputacaoService;

    const criadoEm = new Date('2025-05-01T12:00:00.000Z');
    const clienteAlvo = {
      id: 'cliente-1',
      perfil: PerfilUsuario.ORGANIZADOR,
      criadoEm,
      perfilFornecedor: null,
    };

    const dadosCalculados = {
      media: 4.8,
      total: 5,
      novoNoCombina: false,
      etiquetasTop: [{ codigo: 'EDUCADO', rotulo: 'Educado', total: 4 }],
      distribuicao: { estrela5: 4, estrela4: 1, estrela3: 0, estrela2: 0, estrela1: 0 },
      totalContratacoes: 2,
      totalAgora: 3,
    };

    beforeEach(() => {
      repo = {
        buscarUsuarioComFornecedor: jest.fn().mockResolvedValue(clienteAlvo),
        buscarPerfilFornecedorPublico: jest.fn(),
        buscarPerfilFornecedorPorUsuarioId: jest.fn().mockResolvedValue({ id: 'pf-1' }),
        fornecedorTemVinculoComCliente: jest.fn().mockResolvedValue(false),
        calcularReputacaoCliente: jest.fn().mockResolvedValue(dadosCalculados),
        calcularReputacaoFornecedor: jest.fn().mockResolvedValue(dadosCalculados),
        obterResumosClientesEmLote: jest.fn(),
        obterResumosFornecedoresEmLote: jest.fn(),
      } as unknown as jest.Mocked<ReputacaoRepository>;

      service = new ReputacaoService(repo);
    });

    it('permite o próprio usuário ver a reputação completa com distribuição', async () => {
      const res = await service.obterReputacaoUsuario(
        { id: 'cliente-1', perfil: PerfilUsuario.ORGANIZADOR },
        'cliente-1',
      );
      expect(res.media).toBe(4.8);
      expect(res.total).toBe(5);
      expect(res.membroDesde).toBe(criadoEm.toISOString());
      expect('distribuicao' in res).toBe(true);
    });

    it('bloqueia fornecedor sem solicitação nem pedido com o cliente com 404 uniforme (IDOR sem enumeração)', async () => {
      await expect(
        service.obterReputacaoUsuario(
          { id: 'forn-user-1', perfil: PerfilUsuario.FORNECEDOR },
          'cliente-1',
        ),
      ).rejects.toThrow(new NotFoundException('Reputação não encontrada.'));
    });

    it('permite fornecedor com vínculo ver apenas o resumo (sem distribuição nem comentários)', async () => {
      repo.fornecedorTemVinculoComCliente.mockResolvedValue(true);

      const res = await service.obterReputacaoUsuario(
        { id: 'forn-user-1', perfil: PerfilUsuario.FORNECEDOR },
        'cliente-1',
      );

      expect(res).toEqual({
        media: 4.8,
        total: 5,
        novoNoCombina: false,
        etiquetasTop: [{ codigo: 'EDUCADO', rotulo: 'Educado', total: 4 }],
        membroDesde: criadoEm.toISOString(),
      });
      expect('distribuicao' in res).toBe(false);
    });

    it('bloqueia outro organizador de ver reputação de terceiros com o mesmo 404 de usuário inexistente', async () => {
      await expect(
        service.obterReputacaoUsuario(
          { id: 'outro-cliente', perfil: PerfilUsuario.ORGANIZADOR },
          'cliente-1',
        ),
      ).rejects.toThrow(new NotFoundException('Reputação não encontrada.'));
    });

    it('permite admin consultar qualquer usuário', async () => {
      const res = await service.obterReputacaoUsuario(
        { id: 'admin-1', perfil: PerfilUsuario.ADMIN },
        'cliente-1',
      );
      expect(res.media).toBe(4.8);
      expect('distribuicao' in res).toBe(true);
    });

    it('permite consulta pública de fornecedor aprovado', async () => {
      repo.buscarUsuarioComFornecedor.mockResolvedValue({
        id: 'forn-user-2',
        perfil: PerfilUsuario.FORNECEDOR,
        criadoEm,
        perfilFornecedor: {
          id: 'pf-2',
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        },
      });

      const res = await service.obterReputacaoUsuario(
        { id: 'qualquer-org', perfil: PerfilUsuario.ORGANIZADOR },
        'forn-user-2',
      );

      expect(repo.calcularReputacaoFornecedor).toHaveBeenCalledWith('pf-2');
      expect(res.media).toBe(4.8);
    });

    it('retorna 404 quando usuário não existe', async () => {
      repo.buscarUsuarioComFornecedor.mockResolvedValue(null);
      await expect(
        service.obterReputacaoUsuario({ id: 'admin-1', perfil: PerfilUsuario.ADMIN }, 'inexistente'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
