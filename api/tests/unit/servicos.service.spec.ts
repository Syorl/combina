import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  CategoriaServico,
  Prisma,
  StatusAprovacaoFornecedor,
  type PerfilFornecedor,
  type Servico,
} from '../../src/generated/prisma/client';
import { FornecedoresRepository } from '../../src/modules/fornecedores/repository/fornecedores.repository';
import { ServicosRepository } from '../../src/modules/servicos/repository/servicos.repository';
import { ServicosService } from '../../src/modules/servicos/service/servicos.service';

describe('ServicosService', () => {
  let service: ServicosService;
  let servicosRepo: jest.Mocked<ServicosRepository>;
  let fornecedoresRepo: jest.Mocked<FornecedoresRepository>;

  const usuarioId = 'fornecedor-user-uuid-1';
  const outroUsuarioId = 'fornecedor-user-uuid-2';
  const perfilId = 'perfil-uuid-1';
  const outroPerfilId = 'perfil-uuid-2';

  const perfilFornecedor: PerfilFornecedor = {
    id: perfilId,
    usuarioId,
    nomeComercial: 'Foto & Vídeo Studio',
    descricao: 'Fotografia profissional',
    cidade: 'São Paulo',
    uf: 'SP',
    telefone: '11988888888',
    statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
    motivoStatus: null,
    aprovadoEm: new Date(),
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  const servicoBase: Servico = {
    id: 'servico-uuid-1',
    perfilFornecedorId: perfilId,
    categoria: CategoriaServico.FOTOGRAFIA,
    titulo: 'Cobertura Completa',
    descricao: 'Fotos ilimitadas durante 8 horas',
    precoBase: new Prisma.Decimal('2500.00'),
    ativo: true,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  beforeEach(() => {
    servicosRepo = {
      criar: jest.fn(),
      buscarPorId: jest.fn(),
      listarPorPerfilFornecedor: jest.fn(),
      atualizar: jest.fn(),
    } as unknown as jest.Mocked<ServicosRepository>;

    fornecedoresRepo = {
      buscarPorUsuarioId: jest.fn(),
    } as unknown as jest.Mocked<FornecedoresRepository>;

    service = new ServicosService(servicosRepo, fornecedoresRepo);
  });

  describe('criar', () => {
    it('deve criar um serviço com sucesso para fornecedor com perfil', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue(perfilFornecedor);
      servicosRepo.criar.mockResolvedValue(servicoBase);

      const resultado = await service.criar(usuarioId, {
        categoria: CategoriaServico.FOTOGRAFIA,
        titulo: 'Cobertura Completa',
        descricao: 'Fotos ilimitadas',
        precoBase: 2500,
      });

      expect(resultado).toEqual(servicoBase);
      expect(servicosRepo.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          perfilFornecedorId: perfilId,
          categoria: CategoriaServico.FOTOGRAFIA,
          titulo: 'Cobertura Completa',
        }),
      );
    });

    it('deve lançar BadRequestException se o fornecedor ainda não possuir perfil', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue(null);

      await expect(
        service.criar(usuarioId, {
          categoria: CategoriaServico.FOTOGRAFIA,
          titulo: 'Cobertura',
          descricao: 'Desc',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(servicosRepo.criar).not.toHaveBeenCalled();
    });
  });

  describe('listarMeus', () => {
    it('deve retornar lista de serviços do perfil do fornecedor', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue(perfilFornecedor);
      servicosRepo.listarPorPerfilFornecedor.mockResolvedValue([servicoBase]);

      const resultado = await service.listarMeus(usuarioId);

      expect(resultado).toHaveLength(1);
      expect(resultado[0].titulo).toBe('Cobertura Completa');
    });

    it('deve retornar array vazio se fornecedor não tiver perfil', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue(null);

      const resultado = await service.listarMeus(usuarioId);
      expect(resultado).toEqual([]);
    });
  });

  describe('atualizar', () => {
    it('deve atualizar o serviço com sucesso', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue(perfilFornecedor);
      servicosRepo.buscarPorId.mockResolvedValue(servicoBase);
      servicosRepo.atualizar.mockResolvedValue({ ...servicoBase, titulo: 'Novo Título' });

      const resultado = await service.atualizar(usuarioId, servicoBase.id, {
        titulo: 'Novo Título',
      });

      expect(resultado.titulo).toBe('Novo Título');
      expect(servicosRepo.atualizar).toHaveBeenCalledWith(
        servicoBase.id,
        expect.objectContaining({ titulo: 'Novo Título' }),
      );
    });

    it('deve lançar NotFoundException (404) se tentar editar serviço de outro fornecedor', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue({
        ...perfilFornecedor,
        id: outroPerfilId,
        usuarioId: outroUsuarioId,
      });
      servicosRepo.buscarPorId.mockResolvedValue(servicoBase);

      await expect(
        service.atualizar(outroUsuarioId, servicoBase.id, { titulo: 'Tentativa Alheia' }),
      ).rejects.toThrow(NotFoundException);

      expect(servicosRepo.atualizar).not.toHaveBeenCalled();
    });

    it('deve lançar NotFoundException (404) se serviço não existir', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue(perfilFornecedor);
      servicosRepo.buscarPorId.mockResolvedValue(null);

      await expect(
        service.atualizar(usuarioId, 'inexistente', { titulo: 'Inexistente' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('desativar', () => {
    it('deve desativar o serviço (ativo=false)', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue(perfilFornecedor);
      servicosRepo.buscarPorId.mockResolvedValue(servicoBase);
      servicosRepo.atualizar.mockResolvedValue({ ...servicoBase, ativo: false });

      const resultado = await service.desativar(usuarioId, servicoBase.id);

      expect(resultado.ativo).toBe(false);
      expect(servicosRepo.atualizar).toHaveBeenCalledWith(servicoBase.id, { ativo: false });
    });

    it('deve lançar NotFoundException (404) se tentar desativar serviço de outro fornecedor', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue({
        ...perfilFornecedor,
        id: outroPerfilId,
        usuarioId: outroUsuarioId,
      });
      servicosRepo.buscarPorId.mockResolvedValue(servicoBase);

      await expect(service.desativar(outroUsuarioId, servicoBase.id)).rejects.toThrow(
        NotFoundException,
      );

      expect(servicosRepo.atualizar).not.toHaveBeenCalled();
    });
  });
});
