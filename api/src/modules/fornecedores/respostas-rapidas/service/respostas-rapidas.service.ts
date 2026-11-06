import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RespostaRapida } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import { FornecedoresRepository } from '../../repository/fornecedores.repository';
import type { AtualizarRespostaRapidaDto } from '../dto/atualizar-resposta-rapida.dto';
import type { CriarRespostaRapidaDto } from '../dto/criar-resposta-rapida.dto';
import { RespostasRapidasRepository } from '../repository/respostas-rapidas.repository';
import {
  substituirVariaveisResposta,
  type ContextoRespostaRapida,
} from '../utils/variaveis-resposta';

export interface RespostaRapidaProcessada extends RespostaRapida {
  textoProcessado: string;
}

@Injectable()
export class RespostasRapidasService {
  constructor(
    private readonly repo: RespostasRapidasRepository,
    private readonly fornecedoresRepo: FornecedoresRepository,
    private readonly prisma: PrismaService,
  ) {}

  private async obterPerfilFornecedor(usuarioId: string) {
    const perfil = await this.fornecedoresRepo.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new ForbiddenException('Apenas fornecedores podem acessar respostas rápidas.');
    }
    return perfil;
  }

  async listar(
    usuarioId: string,
    solicitacaoId?: string,
  ): Promise<RespostaRapidaProcessada[]> {
    const perfil = await this.obterPerfilFornecedor(usuarioId);
    const respostas = await this.repo.listarPorFornecedor(perfil.id);

    let contexto: ContextoRespostaRapida | null = null;
    if (solicitacaoId) {
      const solicitacao = await this.prisma.solicitacao.findUnique({
        where: { id: solicitacaoId },
        include: {
          evento: {
            include: {
              organizador: true,
            },
          },
        },
      });

      if (solicitacao && solicitacao.evento) {
        contexto = {
          nome: solicitacao.evento.organizador?.nome,
          evento: solicitacao.evento.nome,
          data: solicitacao.evento.data,
          convidados: solicitacao.evento.convidadosEstimados,
        };
      }
    }

    return respostas.map((r) => ({
      ...r,
      textoProcessado: substituirVariaveisResposta(r.texto, contexto),
    }));
  }

  async criar(
    usuarioId: string,
    dto: CriarRespostaRapidaDto,
  ): Promise<RespostaRapida> {
    const perfil = await this.obterPerfilFornecedor(usuarioId);
    const total = await this.repo.contarPorFornecedor(perfil.id);

    if (total >= 30) {
      throw new BadRequestException('Você já atingiu o limite de 30 respostas rápidas.');
    }

    return this.repo.criar(perfil.id, {
      titulo: dto.titulo,
      texto: dto.texto,
    });
  }

  async atualizar(
    usuarioId: string,
    id: string,
    dto: AtualizarRespostaRapidaDto,
  ): Promise<RespostaRapida> {
    const perfil = await this.obterPerfilFornecedor(usuarioId);
    const existente = await this.repo.buscarPorId(id);

    if (!existente || existente.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Resposta rápida não encontrada.');
    }

    return this.repo.atualizar(id, dto);
  }

  async deletar(usuarioId: string, id: string): Promise<void> {
    const perfil = await this.obterPerfilFornecedor(usuarioId);
    const existente = await this.repo.buscarPorId(id);

    if (!existente || existente.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Resposta rápida não encontrada.');
    }

    await this.repo.deletar(id);
  }
}
