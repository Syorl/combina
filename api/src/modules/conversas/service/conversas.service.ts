import { Injectable, NotFoundException } from '@nestjs/common';
import type { ListarConversasDto } from '../dto/listar-conversas.dto';
import {
  ConversasRepository,
  type ConversaItem,
  type PaginaConversas,
} from '../repository/conversas.repository';

export interface AtualizacaoConversa {
  solicitacaoId: string;
  autorId: string;
  destinatarioId: string;
  previa: string;
  naoLidasDestinatario: number;
}

@Injectable()
export class ConversasService {
  constructor(private readonly repo: ConversasRepository) {}

  async listar(usuarioId: string, dto: ListarConversasDto): Promise<PaginaConversas> {
    return this.repo.listarConversas(usuarioId, dto);
  }

  async obterTotalNaoLidas(usuarioId: string): Promise<{ total: number }> {
    const total = await this.repo.contarTotalNaoLidas(usuarioId);
    return { total };
  }

  async marcarComoLida(usuarioId: string, solicitacaoId: string): Promise<{ ok: true }> {
    const solicitacao = await this.repo.buscarSolicitacaoParaUsuario(solicitacaoId, usuarioId);
    if (!solicitacao) {
      throw new NotFoundException('Conversa não encontrada.');
    }

    await this.repo.marcarComoLida(usuarioId, solicitacaoId);
    return { ok: true };
  }

  async arquivar(usuarioId: string, solicitacaoId: string): Promise<{ ok: true; arquivada: true }> {
    const solicitacao = await this.repo.buscarSolicitacaoParaUsuario(solicitacaoId, usuarioId);
    if (!solicitacao) {
      throw new NotFoundException('Conversa não encontrada.');
    }

    await this.repo.definirArquivada(usuarioId, solicitacaoId, true);
    return { ok: true, arquivada: true };
  }

  async desarquivar(usuarioId: string, solicitacaoId: string): Promise<{ ok: true; arquivada: false }> {
    const solicitacao = await this.repo.buscarSolicitacaoParaUsuario(solicitacaoId, usuarioId);
    if (!solicitacao) {
      throw new NotFoundException('Conversa não encontrada.');
    }

    await this.repo.definirArquivada(usuarioId, solicitacaoId, false);
    return { ok: true, arquivada: false };
  }

  async obterDadosAtualizacao(
    solicitacaoId: string,
    autorPapel: 'ORGANIZADOR' | 'FORNECEDOR',
    texto: string | null,
    ocultada?: boolean,
    tipoAnexo?: 'IMAGEM' | 'PDF',
  ): Promise<AtualizacaoConversa | null> {
    return this.repo.obterDadosAtualizacao(solicitacaoId, autorPapel, texto, ocultada, tipoAnexo);
  }
}
