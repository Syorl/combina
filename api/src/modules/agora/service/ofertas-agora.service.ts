import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StatusAprovacaoFornecedor } from '../../../generated/prisma/client';
import { CriarOfertaAgoraDto } from '../dto/criar-oferta-agora.dto';
import { ListarOfertasFiltroDto } from '../dto/listar-ofertas-filtro.dto';
import { OfertasAgoraRepository } from '../repository/ofertas-agora.repository';
import { calcularDistanciaHaversineKm } from '../util/haversine.util';

export interface OfertaAgoraResposta {
  id: string;
  titulo: string;
  descricao: string;
  precoPromocional: string | null;
  descontoPercentual: number | null;
  minimoPessoas: number | null;
  validaAte: string;
  minutosRestantes: number;
  item?: {
    id: string;
    nome: string;
    precoOriginal?: string;
  } | null;
  fornecedor?: {
    id: string;
    nomeComercial: string;
    logoUrl?: string | null;
    bairroNome?: string | null;
    distanciaKm?: number | null;
  };
}

@Injectable()
export class OfertasAgoraService {
  constructor(private readonly repository: OfertasAgoraRepository) {}

  async criarOferta(
    usuarioId: string,
    dto: CriarOfertaAgoraDto,
  ): Promise<OfertaAgoraResposta> {
    const perfil = await this.repository.obterPerfilFornecedorPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado.');
    }

    if (perfil.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new ForbiddenException('Apenas fornecedores aprovados podem publicar ofertas no Combina Agora.');
    }

    if (dto.precoPromocional === undefined && dto.descontoPercentual === undefined) {
      throw new BadRequestException('Informe ao menos um preço promocional ou percentual de desconto.');
    }

    const agora = new Date();
    const ofertasAtivas = await this.repository.contarOfertasAtivas(perfil.id, agora);
    if (ofertasAtivas >= 3) {
      throw new BadRequestException('Limite máximo de 3 ofertas relâmpago ativas por fornecedor atingido.');
    }

    if (dto.itemAgoraId) {
      const item = await this.repository.buscarItemDoFornecedor(dto.itemAgoraId, perfil.id);
      if (!item) {
        throw new BadRequestException('O item indicado não existe ou não pertence a este fornecedor.');
      }
    }

    const validaAte = new Date(agora.getTime() + dto.duracaoMinutos * 60 * 1000);

    const ofertaCriada = await this.repository.criarOferta({
      perfilFornecedorId: perfil.id,
      itemAgoraId: dto.itemAgoraId,
      titulo: dto.titulo,
      descricao: dto.descricao,
      precoPromocional: dto.precoPromocional,
      descontoPercentual: dto.descontoPercentual,
      minimoPessoas: dto.minimoPessoas,
      validaAte,
    });

    const minutosRestantes = Math.max(
      0,
      Math.round((validaAte.getTime() - Date.now()) / (60 * 1000)),
    );

    return {
      id: ofertaCriada.id,
      titulo: ofertaCriada.titulo,
      descricao: ofertaCriada.descricao,
      precoPromocional: ofertaCriada.precoPromocional ? ofertaCriada.precoPromocional.toString() : null,
      descontoPercentual: ofertaCriada.descontoPercentual,
      minimoPessoas: ofertaCriada.minimoPessoas,
      validaAte: ofertaCriada.validaAte.toISOString(),
      minutosRestantes,
      item: ofertaCriada.itemAgora
        ? {
            id: ofertaCriada.itemAgora.id,
            nome: ofertaCriada.itemAgora.nome,
            precoOriginal: ofertaCriada.itemAgora.preco.toString(),
          }
        : null,
    };
  }

  async listarOfertasDoFornecedor(usuarioId: string): Promise<OfertaAgoraResposta[]> {
    const perfil = await this.repository.obterPerfilFornecedorPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado.');
    }

    const ofertas = await this.repository.listarOfertasDoFornecedor(perfil.id);
    const agoraTime = Date.now();

    return ofertas.map((o) => {
      const minutosRestantes = Math.max(
        0,
        Math.round((o.validaAte.getTime() - agoraTime) / (60 * 1000)),
      );
      return {
        id: o.id,
        titulo: o.titulo,
        descricao: o.descricao,
        precoPromocional: o.precoPromocional ? o.precoPromocional.toString() : null,
        descontoPercentual: o.descontoPercentual,
        minimoPessoas: o.minimoPessoas,
        validaAte: o.validaAte.toISOString(),
        minutosRestantes,
        item: o.itemAgora
          ? {
              id: o.itemAgora.id,
              nome: o.itemAgora.nome,
              precoOriginal: o.itemAgora.preco.toString(),
            }
          : null,
      };
    });
  }

  async removerOferta(usuarioId: string, ofertaId: string): Promise<{ mensagem: string }> {
    const perfil = await this.repository.obterPerfilFornecedorPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado.');
    }

    const oferta = await this.repository.buscarOfertaPorId(ofertaId);
    if (!oferta) {
      throw new NotFoundException('Oferta relâmpago não encontrada.');
    }

    if (oferta.perfilFornecedorId !== perfil.id) {
      throw new ForbiddenException('Você não tem permissão para remover esta oferta.');
    }

    await this.repository.desativarOuRemoverOferta(ofertaId);
    return { mensagem: 'Oferta removida com sucesso.' };
  }

  async listarOfertasNoRaio(filtro: ListarOfertasFiltroDto): Promise<OfertaAgoraResposta[]> {
    const agora = new Date();
    const ofertas = await this.repository.listarOfertasAtivas(agora);

    // Se bairroId foi fornecido, busca dados de geolocalização do bairro
    let bairroDestino = null;
    if (filtro.bairroId) {
      bairroDestino = await this.repository.buscarBairroPorId(filtro.bairroId);
    }

    const resultados: OfertaAgoraResposta[] = [];

    for (const oferta of ofertas) {
      const fornecedor = oferta.perfilFornecedor;
      const disp = fornecedor.disponibilidadeAgora;

      // Fornecedor deve estar aberto no Combina Agora
      if (!disp || !disp.aberto) {
        continue;
      }
      if (disp.abertoAte && disp.abertoAte <= agora) {
        continue;
      }

      // Checa status de aprovação
      if (fornecedor.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
        continue;
      }

      let dentroDoRaio = true;
      let distanciaCalculada: number | null = null;
      const raioMaximo = disp.raioKm || fornecedor.raioAtendimentoKm || 10;

      if (bairroDestino && fornecedor.bairro) {
        const dist = calcularDistanciaHaversineKm(
          Number(bairroDestino.latitude),
          Number(bairroDestino.longitude),
          Number(fornecedor.bairro.latitude),
          Number(fornecedor.bairro.longitude),
        );
        distanciaCalculada = dist;
        if (dist > raioMaximo) {
          dentroDoRaio = false;
        }
      } else if (filtro.municipioId) {
        if (fornecedor.municipioId !== filtro.municipioId) {
          dentroDoRaio = false;
        }
      }

      if (!dentroDoRaio) {
        continue;
      }

      const minutosRestantes = Math.max(
        0,
        Math.round((oferta.validaAte.getTime() - agora.getTime()) / (60 * 1000)),
      );

      resultados.push({
        id: oferta.id,
        titulo: oferta.titulo,
        descricao: oferta.descricao,
        precoPromocional: oferta.precoPromocional ? oferta.precoPromocional.toString() : null,
        descontoPercentual: oferta.descontoPercentual,
        minimoPessoas: oferta.minimoPessoas,
        validaAte: oferta.validaAte.toISOString(),
        minutosRestantes,
        item: oferta.itemAgora
          ? {
              id: oferta.itemAgora.id,
              nome: oferta.itemAgora.nome,
              precoOriginal: oferta.itemAgora.preco.toString(),
            }
          : null,
        fornecedor: {
          id: fornecedor.id,
          nomeComercial: fornecedor.nomeComercial,
          logoUrl: fornecedor.logoUrl,
          bairroNome: fornecedor.bairro?.nome ?? null,
          distanciaKm: distanciaCalculada,
        },
      });
    }

    // Ordena por menor distância (se calculada) ou menor tempo restante
    resultados.sort((a, b) => {
      if (a.fornecedor?.distanciaKm !== undefined && b.fornecedor?.distanciaKm !== undefined) {
        if (a.fornecedor.distanciaKm !== null && b.fornecedor.distanciaKm !== null) {
          return a.fornecedor.distanciaKm - b.fornecedor.distanciaKm;
        }
      }
      return a.minutosRestantes - b.minutosRestantes;
    });

    return resultados;
  }
}
