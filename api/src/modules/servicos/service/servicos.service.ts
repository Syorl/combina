import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Servico } from '../../../generated/prisma/client';
import { FornecedoresRepository } from '../../fornecedores/repository/fornecedores.repository';
import { AtualizarServicoDto } from '../dto/atualizar-servico.dto';
import { CriarServicoDto } from '../dto/criar-servico.dto';
import { ServicosRepository } from '../repository/servicos.repository';

@Injectable()
export class ServicosService {
  constructor(
    private readonly servicos: ServicosRepository,
    private readonly fornecedores: FornecedoresRepository,
  ) {}

  async criar(usuarioId: string, dto: CriarServicoDto): Promise<Servico> {
    const perfil = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new BadRequestException('Fornecedor precisa cadastrar o perfil antes de gerenciar serviços');
    }

    return this.servicos.criar({
      perfilFornecedorId: perfil.id,
      categoria: dto.categoria,
      titulo: dto.titulo,
      descricao: dto.descricao,
      precoBase: dto.precoBase !== undefined ? dto.precoBase : null,
    });
  }

  async listarMeus(usuarioId: string): Promise<Servico[]> {
    const perfil = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      return [];
    }

    return this.servicos.listarPorPerfilFornecedor(perfil.id);
  }

  async atualizar(usuarioId: string, id: string, dto: AtualizarServicoDto): Promise<Servico> {
    const perfil = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Serviço não encontrado');
    }

    const servico = await this.servicos.buscarPorId(id);
    if (!servico || servico.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Serviço não encontrado');
    }

    return this.servicos.atualizar(id, {
      ...(dto.categoria !== undefined && { categoria: dto.categoria }),
      ...(dto.titulo !== undefined && { titulo: dto.titulo }),
      ...(dto.descricao !== undefined && { descricao: dto.descricao }),
      ...(dto.precoBase !== undefined && { precoBase: dto.precoBase }),
      ...(dto.ativo !== undefined && { ativo: dto.ativo }),
    });
  }

  async desativar(usuarioId: string, id: string): Promise<Servico> {
    const perfil = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Serviço não encontrado');
    }

    const servico = await this.servicos.buscarPorId(id);
    if (!servico || servico.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Serviço não encontrado');
    }

    return this.servicos.atualizar(id, { ativo: false });
  }
}
