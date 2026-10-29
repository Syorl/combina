import { Injectable, NotFoundException } from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import type { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { FornecedoresRepository } from '../../fornecedores/repository/fornecedores.repository';
import { ContratacoesRepository, type ContratacaoComRelacoes } from '../repository/contratacoes.repository';

@Injectable()
export class ContratacoesService {
  constructor(
    private readonly contratacoes: ContratacoesRepository,
    private readonly fornecedores: FornecedoresRepository,
  ) {}

  async listar(
    usuarioId: string,
    perfil: string,
    paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<ContratacaoComRelacoes>> {
    const pagina = paginacao.pagina ?? 1;
    const porPagina = paginacao.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    if (perfil === PerfilUsuario.FORNECEDOR) {
      const perfilForn = await this.fornecedores.buscarPorUsuarioId(usuarioId);
      if (!perfilForn) {
        return {
          dados: [],
          total: 0,
          pagina,
          porPagina,
          totalPaginas: 1,
        };
      }

      const [dados, total] = await Promise.all([
        this.contratacoes.listarPorFornecedor(perfilForn.id, skip, porPagina),
        this.contratacoes.contarPorFornecedor(perfilForn.id),
      ]);

      return {
        dados,
        total,
        pagina,
        porPagina,
        totalPaginas: Math.ceil(total / porPagina) || 1,
      };
    }

    const [dados, total] = await Promise.all([
      this.contratacoes.listarPorOrganizador(usuarioId, skip, porPagina),
      this.contratacoes.contarPorOrganizador(usuarioId),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async buscarPorId(usuarioId: string, id: string): Promise<ContratacaoComRelacoes> {
    const contratacao = await this.contratacoes.buscarPorIdComDonos(id);
    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada');
    }

    const { organizadorId, ...evento } = contratacao.evento;
    const { usuarioId: fornecedorUsuarioId, ...perfilFornecedor } = contratacao.perfilFornecedor;

    if (organizadorId !== usuarioId && fornecedorUsuarioId !== usuarioId) {
      throw new NotFoundException('Contratação não encontrada');
    }

    return { ...contratacao, evento, perfilFornecedor };
  }
}
