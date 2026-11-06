import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { StatusAprovacaoFornecedor } from '../../src/generated/prisma/client';
import { OfertasAgoraRepository } from '../../src/modules/agora/repository/ofertas-agora.repository';
import { OfertasAgoraService } from '../../src/modules/agora/service/ofertas-agora.service';

describe('OfertasAgoraService (Unitário)', () => {
  let service: OfertasAgoraService;
  let repository: jest.Mocked<OfertasAgoraRepository>;

  const usuarioId = 'usr-1111-1111';
  const perfilFornecedorMock = {
    id: 'forn-1111-1111',
    usuarioId,
    nomeComercial: 'Pizzaria Bella',
    statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
    raioAtendimentoKm: 15,
  } as any;

  beforeEach(() => {
    repository = {
      obterPerfilFornecedorPorUsuarioId: jest.fn(),
      contarOfertasAtivas: jest.fn(),
      criarOferta: jest.fn(),
      listarOfertasDoFornecedor: jest.fn(),
      buscarOfertaPorId: jest.fn(),
      desativarOuRemoverOferta: jest.fn(),
      buscarBairroPorId: jest.fn(),
      listarOfertasAtivas: jest.fn(),
      buscarItemDoFornecedor: jest.fn(),
    } as unknown as jest.Mocked<OfertasAgoraRepository>;

    service = new OfertasAgoraService(repository);
  });

  describe('criarOferta', () => {
    it('deve lançar NotFoundException se o perfil de fornecedor não existir', async () => {
      repository.obterPerfilFornecedorPorUsuarioId.mockResolvedValue(null);

      await expect(
        service.criarOferta(usuarioId, {
          titulo: 'Oferta Teste',
          descricao: 'Descricao Teste',
          duracaoMinutos: 60,
          precoPromocional: 50,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('deve lançar ForbiddenException se fornecedor não for aprovado', async () => {
      repository.obterPerfilFornecedorPorUsuarioId.mockResolvedValue({
        ...perfilFornecedorMock,
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
      });

      await expect(
        service.criarOferta(usuarioId, {
          titulo: 'Oferta Teste',
          descricao: 'Descricao Teste',
          duracaoMinutos: 60,
          precoPromocional: 50,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('deve lançar BadRequestException se nem precoPromocional nem descontoPercentual forem informados', async () => {
      repository.obterPerfilFornecedorPorUsuarioId.mockResolvedValue(perfilFornecedorMock);

      await expect(
        service.criarOferta(usuarioId, {
          titulo: 'Oferta Teste',
          descricao: 'Descricao Teste',
          duracaoMinutos: 60,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('deve lançar BadRequestException se o fornecedor já tiver 3 ofertas ativas', async () => {
      repository.obterPerfilFornecedorPorUsuarioId.mockResolvedValue(perfilFornecedorMock);
      repository.contarOfertasAtivas.mockResolvedValue(3);

      await expect(
        service.criarOferta(usuarioId, {
          titulo: 'Quarta Oferta',
          descricao: 'Não deve passar',
          duracaoMinutos: 30,
          precoPromocional: 40,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('deve lançar BadRequestException se o itemAgoraId não pertencer ao fornecedor (defesa contra IDOR)', async () => {
      repository.obterPerfilFornecedorPorUsuarioId.mockResolvedValue(perfilFornecedorMock);
      repository.contarOfertasAtivas.mockResolvedValue(1);
      repository.buscarItemDoFornecedor.mockResolvedValue(null);

      await expect(
        service.criarOferta(usuarioId, {
          titulo: 'Pizza com desconto',
          descricao: 'Pizza especial',
          duracaoMinutos: 60,
          itemAgoraId: 'item-de-outro-fornecedor',
          descontoPercentual: 15,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('deve criar a oferta com sucesso quando os dados forem válidos', async () => {
      repository.obterPerfilFornecedorPorUsuarioId.mockResolvedValue(perfilFornecedorMock);
      repository.contarOfertasAtivas.mockResolvedValue(0);
      repository.buscarItemDoFornecedor.mockResolvedValue({
        id: 'item-1',
        nome: 'Pizza Margherita',
        preco: { toString: () => '50.00' },
      } as any);

      const dataValidade = new Date(Date.now() + 60 * 60 * 1000);
      repository.criarOferta.mockResolvedValue({
        id: 'oferta-1',
        perfilFornecedorId: perfilFornecedorMock.id,
        itemAgoraId: 'item-1',
        titulo: 'Pizza Margherita com 20% OFF',
        descricao: 'Aproveite agora mesmo',
        precoPromocional: { toString: () => '40.00' } as any,
        descontoPercentual: 20,
        minimoPessoas: 2,
        validaAte: dataValidade,
        ativa: true,
        criadoEm: new Date(),
        atualizadoEm: new Date(),
        itemAgora: {
          id: 'item-1',
          nome: 'Pizza Margherita',
          preco: { toString: () => '50.00' } as any,
        } as any,
      });

      const res = await service.criarOferta(usuarioId, {
        titulo: 'Pizza Margherita com 20% OFF',
        descricao: 'Aproveite agora mesmo',
        itemAgoraId: 'item-1',
        duracaoMinutos: 60,
        precoPromocional: 40,
        descontoPercentual: 20,
      });

      expect(res.id).toBe('oferta-1');
      expect(res.precoPromocional).toBe('40.00');
      expect(res.descontoPercentual).toBe(20);
      expect(res.item?.id).toBe('item-1');
      expect(res.minutosRestantes).toBeGreaterThan(0);
    });
  });

  describe('removerOferta', () => {
    it('deve lançar NotFoundException se a oferta não for encontrada', async () => {
      repository.obterPerfilFornecedorPorUsuarioId.mockResolvedValue(perfilFornecedorMock);
      repository.buscarOfertaPorId.mockResolvedValue(null);

      await expect(service.removerOferta(usuarioId, 'oferta-inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('deve lançar ForbiddenException ao tentar remover oferta de outro fornecedor (IDOR)', async () => {
      repository.obterPerfilFornecedorPorUsuarioId.mockResolvedValue(perfilFornecedorMock);
      repository.buscarOfertaPorId.mockResolvedValue({
        id: 'oferta-alheia',
        perfilFornecedorId: 'outro-fornecedor',
      } as any);

      await expect(service.removerOferta(usuarioId, 'oferta-alheia')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('deve desativar a oferta com sucesso quando o dono solicitar', async () => {
      repository.obterPerfilFornecedorPorUsuarioId.mockResolvedValue(perfilFornecedorMock);
      repository.buscarOfertaPorId.mockResolvedValue({
        id: 'minha-oferta',
        perfilFornecedorId: perfilFornecedorMock.id,
      } as any);
      repository.desativarOuRemoverOferta.mockResolvedValue();

      const res = await service.removerOferta(usuarioId, 'minha-oferta');
      expect(res.mensagem).toBe('Oferta removida com sucesso.');
      expect(repository.desativarOuRemoverOferta).toHaveBeenCalledWith('minha-oferta');
    });
  });

  describe('listarOfertasNoRaio', () => {
    it('deve ignorar ofertas de fornecedores fechados ou não aprovados', async () => {
      const dataValida = new Date(Date.now() + 3600 * 1000);
      repository.listarOfertasAtivas.mockResolvedValue([
        {
          id: 'of-1',
          titulo: 'Oferta Forn Fechado',
          descricao: '...',
          precoPromocional: null,
          descontoPercentual: 10,
          minimoPessoas: null,
          validaAte: dataValida,
          ativa: true,
          perfilFornecedor: {
            id: 'forn-fechado',
            nomeComercial: 'Forn Fechado',
            statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
            disponibilidadeAgora: {
              aberto: false, // FECHADO!
              abertoAte: dataValida,
              raioKm: 10,
            },
          },
          itemAgora: null,
        } as any,
      ]);

      const res = await service.listarOfertasNoRaio({});
      expect(res).toHaveLength(0);
    });

    it('deve filtrar ofertas fora do raio de atendimento', async () => {
      const dataValida = new Date(Date.now() + 3600 * 1000);
      // Bairro do cliente: Pinheiros (lat: -23.5615, lon: -46.6908)
      repository.buscarBairroPorId.mockResolvedValue({
        id: 'bairro-pinheiros',
        latitude: { toString: () => '-23.5615' } as any,
        longitude: { toString: () => '-46.6908' } as any,
      } as any);

      // Fornecedor distante com raio de 5km (Santana: lat: -23.5042, lon: -46.6265, dist ~9.1km)
      repository.listarOfertasAtivas.mockResolvedValue([
        {
          id: 'of-longe',
          titulo: 'Oferta Longe',
          descricao: '...',
          precoPromocional: null,
          descontoPercentual: 10,
          minimoPessoas: null,
          validaAte: dataValida,
          ativa: true,
          perfilFornecedor: {
            id: 'forn-longe',
            nomeComercial: 'Forn Longe',
            statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
            bairro: {
              nome: 'Santana',
              latitude: { toString: () => '-23.5042' },
              longitude: { toString: () => '-46.6265' },
            },
            disponibilidadeAgora: {
              aberto: true,
              abertoAte: dataValida,
              raioKm: 5, // RAIO 5 KM (distância real é ~9.1km, fora do raio!)
            },
          },
          itemAgora: null,
        } as any,
      ]);

      const res = await service.listarOfertasNoRaio({ bairroId: 'bairro-pinheiros' });
      expect(res).toHaveLength(0);
    });

    it('deve incluir ofertas de fornecedores dentro do raio e calcular distância', async () => {
      const dataValida = new Date(Date.now() + 3600 * 1000);
      repository.buscarBairroPorId.mockResolvedValue({
        id: 'bairro-pinheiros',
        latitude: { toString: () => '-23.5615' } as any,
        longitude: { toString: () => '-46.6908' } as any,
      } as any);

      // Fornecedor em Pinheiros com raio de 10km (distância ~0km)
      repository.listarOfertasAtivas.mockResolvedValue([
        {
          id: 'of-perto',
          titulo: 'Oferta Perto',
          descricao: 'Super perto',
          precoPromocional: { toString: () => '35.00' },
          descontoPercentual: null,
          minimoPessoas: null,
          validaAte: dataValida,
          ativa: true,
          perfilFornecedor: {
            id: 'forn-perto',
            nomeComercial: 'Forn Perto',
            statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
            bairro: {
              nome: 'Pinheiros',
              latitude: { toString: () => '-23.5615' },
              longitude: { toString: () => '-46.6908' },
            },
            disponibilidadeAgora: {
              aberto: true,
              abertoAte: dataValida,
              raioKm: 10,
            },
          },
          itemAgora: null,
        } as any,
      ]);

      const res = await service.listarOfertasNoRaio({ bairroId: 'bairro-pinheiros' });
      expect(res).toHaveLength(1);
      expect(res[0].id).toBe('of-perto');
      expect(res[0].fornecedor?.distanciaKm).toBeCloseTo(0, 1);
    });
  });
});
