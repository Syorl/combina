import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ModeloProposta } from '../../../../generated/prisma/client';
import { FornecedoresRepository } from '../../repository/fornecedores.repository';
import type { AtualizarModeloPropostaDto } from '../dto/atualizar-modelo-proposta.dto';
import type { CriarModeloPropostaDto } from '../dto/criar-modelo-proposta.dto';
import { ModelosPropostaRepository } from '../repository/modelos-proposta.repository';

@Injectable()
export class ModelosPropostaService {
  constructor(
    private readonly repo: ModelosPropostaRepository,
    private readonly fornecedoresRepo: FornecedoresRepository,
  ) {}

  private async obterPerfilFornecedor(usuarioId: string) {
    const perfil = await this.fornecedoresRepo.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new ForbiddenException('Apenas fornecedores podem acessar modelos de proposta.');
    }
    return perfil;
  }

  async listar(usuarioId: string): Promise<ModeloProposta[]> {
    const perfil = await this.obterPerfilFornecedor(usuarioId);
    return this.repo.listarPorFornecedor(perfil.id);
  }

  async buscarPorId(usuarioId: string, id: string): Promise<ModeloProposta> {
    const perfil = await this.obterPerfilFornecedor(usuarioId);
    const existente = await this.repo.buscarPorId(id);

    if (!existente || existente.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Modelo de proposta não encontrado.');
    }

    return existente;
  }

  async criar(
    usuarioId: string,
    dto: CriarModeloPropostaDto,
  ): Promise<ModeloProposta> {
    const perfil = await this.obterPerfilFornecedor(usuarioId);
    const total = await this.repo.contarPorFornecedor(perfil.id);

    if (total >= 20) {
      throw new BadRequestException('Você já atingiu o limite de 20 modelos de proposta.');
    }

    return this.repo.criar(perfil.id, {
      nome: dto.nome,
      itensInclusos: dto.itensInclusos,
      valorBase: dto.valorBase,
      percentualSinal: dto.percentualSinal,
      validadeDias: dto.validadeDias,
      observacoes: dto.observacoes,
    });
  }

  async atualizar(
    usuarioId: string,
    id: string,
    dto: AtualizarModeloPropostaDto,
  ): Promise<ModeloProposta> {
    const perfil = await this.obterPerfilFornecedor(usuarioId);
    const existente = await this.repo.buscarPorId(id);

    if (!existente || existente.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Modelo de proposta não encontrado.');
    }

    return this.repo.atualizar(id, dto);
  }

  async deletar(usuarioId: string, id: string): Promise<void> {
    const perfil = await this.obterPerfilFornecedor(usuarioId);
    const existente = await this.repo.buscarPorId(id);

    if (!existente || existente.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Modelo de proposta não encontrado.');
    }

    await this.repo.deletar(id);
  }
}
