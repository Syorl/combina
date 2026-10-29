import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StatusAprovacaoFornecedor, type PerfilFornecedor } from '../../../generated/prisma/client';
import type { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { AtualizarPerfilFornecedorDto } from '../dto/atualizar-perfil-fornecedor.dto';
import { FiltroAdminFornecedoresDto } from '../dto/filtro-admin-fornecedores.dto';
import { FiltroMarketplaceDto } from '../dto/filtro-marketplace.dto';
import { FornecedoresRepository, type FornecedorPublico } from '../repository/fornecedores.repository';

@Injectable()
export class FornecedoresService {
  constructor(private readonly fornecedores: FornecedoresRepository) {}

  async atualizarMeuPerfil(usuarioId: string, dto: AtualizarPerfilFornecedorDto): Promise<PerfilFornecedor> {
    const existente = await this.fornecedores.buscarPorUsuarioId(usuarioId);

    if (!existente) {
      return this.fornecedores.criar({
        usuarioId,
        nomeComercial: dto.nomeComercial,
        descricao: dto.descricao,
        cidade: dto.cidade,
        uf: dto.uf,
        telefone: dto.telefone,
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
      });
    }

    if (existente.statusAprovacao === StatusAprovacaoFornecedor.SUSPENSO) {
      throw new ForbiddenException('Fornecedor suspenso não pode alterar seu perfil');
    }

    const novoStatus =
      existente.statusAprovacao === StatusAprovacaoFornecedor.REJEITADO
        ? StatusAprovacaoFornecedor.PENDENTE
        : existente.statusAprovacao;

    return this.fornecedores.atualizar(existente.id, {
      nomeComercial: dto.nomeComercial,
      descricao: dto.descricao,
      cidade: dto.cidade,
      uf: dto.uf,
      telefone: dto.telefone,
      statusAprovacao: novoStatus,
      ...(existente.statusAprovacao === StatusAprovacaoFornecedor.REJEITADO && { motivoStatus: null }),
    });
  }

  async buscarMeuPerfil(usuarioId: string): Promise<PerfilFornecedor> {
    const perfil = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }
    return perfil;
  }

  async listarMarketplace(filtro: FiltroMarketplaceDto): Promise<RespostaPaginada<FornecedorPublico>> {
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.fornecedores.listarMarketplace(filtro, skip, porPagina),
      this.fornecedores.contarMarketplace(filtro),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async buscarPublicoPorId(id: string): Promise<FornecedorPublico> {
    const fornecedor = await this.fornecedores.buscarPublicoPorId(id);
    if (!fornecedor) {
      throw new NotFoundException('Fornecedor não encontrado');
    }
    return fornecedor;
  }

  async listarAdmin(filtro: FiltroAdminFornecedoresDto): Promise<RespostaPaginada<PerfilFornecedor>> {
    const status = filtro.status ?? StatusAprovacaoFornecedor.PENDENTE;
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.fornecedores.listarAdmin(status, skip, porPagina),
      this.fornecedores.contarAdmin(status),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async aprovar(id: string): Promise<PerfilFornecedor> {
    const perfil = await this.fornecedores.buscarPorId(id);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    return this.fornecedores.atualizar(id, {
      statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      aprovadoEm: new Date(),
      motivoStatus: null,
    });
  }

  async rejeitar(id: string, motivo: string): Promise<PerfilFornecedor> {
    if (!motivo || !motivo.trim()) {
      throw new BadRequestException('Motivo da rejeição é obrigatório');
    }

    const perfil = await this.fornecedores.buscarPorId(id);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    return this.fornecedores.atualizar(id, {
      statusAprovacao: StatusAprovacaoFornecedor.REJEITADO,
      motivoStatus: motivo.trim(),
    });
  }

  async suspender(id: string, motivo: string): Promise<PerfilFornecedor> {
    if (!motivo || !motivo.trim()) {
      throw new BadRequestException('Motivo da suspensão é obrigatório');
    }

    const perfil = await this.fornecedores.buscarPorId(id);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    return this.fornecedores.atualizar(id, {
      statusAprovacao: StatusAprovacaoFornecedor.SUSPENSO,
      motivoStatus: motivo.trim(),
    });
  }
}
