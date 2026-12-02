import { Injectable, NotFoundException } from '@nestjs/common';
import { PerfilUsuario, StatusAprovacaoFornecedor } from '../../../generated/prisma/client';
import {
  ReputacaoRepository,
  type DistribuicaoEstrelas,
  type EtiquetaFrequencia,
} from '../repository/reputacao.repository';

export interface ReputacaoResposta {
  media: number | null;
  total: number;
  novoNoCombina: boolean;
  etiquetasTop: EtiquetaFrequencia[];
  membroDesde: string;
}

export interface ReputacaoPropriaResposta extends ReputacaoResposta {
  papel: PerfilUsuario;
  distribuicao: DistribuicaoEstrelas;
  totalContratacoes: number;
  totalAgora: number;
}

@Injectable()
export class ReputacaoService {
  constructor(private readonly repo: ReputacaoRepository) {}

  async obterReputacaoUsuario(
    solicitante: { id: string; perfil: PerfilUsuario },
    alvoId: string,
  ): Promise<ReputacaoResposta | ReputacaoPropriaResposta> {
    const alvo = await this.repo.buscarUsuarioComFornecedor(alvoId);
    if (!alvo) {
      throw new NotFoundException('Reputação não encontrada.');
    }

    const ehProprio = solicitante.id === alvo.id;
    const ehAdmin = solicitante.perfil === PerfilUsuario.ADMIN;
    const ehFornecedorPublico =
      alvo.perfil === PerfilUsuario.FORNECEDOR &&
      alvo.perfilFornecedor?.statusAprovacao === StatusAprovacaoFornecedor.APROVADO;

    if (!ehProprio && !ehAdmin && !ehFornecedorPublico) {
      if (
        alvo.perfil === PerfilUsuario.ORGANIZADOR &&
        solicitante.perfil === PerfilUsuario.FORNECEDOR
      ) {
        const meuPerfil = await this.repo.buscarPerfilFornecedorPorUsuarioId(solicitante.id);
        if (!meuPerfil) {
          // 404 uniforme: não revela se o UUID existe nem qual é o perfil do alvo.
          throw new NotFoundException('Reputação não encontrada.');
        }
        const temVinculo = await this.repo.fornecedorTemVinculoComCliente(meuPerfil.id, alvo.id);
        if (!temVinculo) {
          throw new NotFoundException('Reputação não encontrada.');
        }
      } else {
        throw new NotFoundException('Reputação não encontrada.');
      }
    }

    const calculada =
      alvo.perfil === PerfilUsuario.FORNECEDOR && alvo.perfilFornecedor
        ? await this.repo.calcularReputacaoFornecedor(alvo.perfilFornecedor.id)
        : await this.repo.calcularReputacaoCliente(alvo.id);

    const base: ReputacaoResposta = {
      media: calculada.media,
      total: calculada.total,
      novoNoCombina: calculada.novoNoCombina,
      etiquetasTop: calculada.etiquetasTop,
      membroDesde: alvo.criadoEm.toISOString(),
    };

    if (ehProprio || ehAdmin) {
      return {
        ...base,
        papel: alvo.perfil,
        distribuicao: calculada.distribuicao,
        totalContratacoes: calculada.totalContratacoes,
        totalAgora: calculada.totalAgora,
      };
    }

    return base;
  }

  async obterReputacaoFornecedorPublica(idOuUsuarioId: string): Promise<ReputacaoResposta> {
    const perfil = await this.repo.buscarPerfilFornecedorPublico(idOuUsuarioId);
    if (!perfil) {
      throw new NotFoundException('Fornecedor não encontrado.');
    }

    const calculada = await this.repo.calcularReputacaoFornecedor(perfil.id);

    return {
      media: calculada.media,
      total: calculada.total,
      novoNoCombina: calculada.novoNoCombina,
      etiquetasTop: calculada.etiquetasTop,
      membroDesde: perfil.usuario.criadoEm.toISOString(),
    };
  }
}
