import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MoodboardRepository } from '../repository/moodboard.repository';

export const LIMITE_MOODBOARD = 60;
const URL_BASE = '/arquivos/portfolio';

type ItemCru = Awaited<ReturnType<MoodboardRepository['listarItens']>>[number];

export interface ItemMoodboardResposta {
  id: string;
  fotoId: string;
  url: string;
  urlMiniatura: string;
  largura: number;
  altura: number;
  descricaoAlt: string | null;
  nota: string | null;
  ordem: number;
  fornecedor: { id: string; nomeComercial: string };
}

export interface MoodboardResposta {
  evento: { id: string; nome: string };
  podeEditar: boolean;
  itens: ItemMoodboardResposta[];
}

function formatar(i: ItemCru): ItemMoodboardResposta {
  return {
    id: i.id,
    fotoId: i.foto.id,
    url: `${URL_BASE}/${i.foto.arquivo}`,
    urlMiniatura: `${URL_BASE}/${i.foto.miniatura}`,
    largura: i.foto.largura,
    altura: i.foto.altura,
    descricaoAlt: i.foto.descricaoAlt,
    nota: i.nota,
    ordem: i.ordem,
    fornecedor: { id: i.foto.perfilFornecedor.id, nomeComercial: i.foto.perfilFornecedor.nomeComercial },
  };
}

/**
 * Moodboard do evento: só o organizador dono edita; a equipe ativa do evento lê;
 * o fornecedor lê apenas pelo caminho da solicitação dele que tem o moodboard anexado.
 * Recurso de outro usuário responde 404 (não revela que existe).
 */
@Injectable()
export class MoodboardService {
  constructor(private readonly repo: MoodboardRepository) {}

  private async eventoDoDono(usuarioId: string, eventoId: string) {
    const evento = await this.repo.buscarEvento(eventoId);
    if (!evento || evento.organizadorId !== usuarioId) throw new NotFoundException('Evento não encontrado');
    return evento;
  }

  private async montar(evento: { id: string; nome: string }, podeEditar: boolean): Promise<MoodboardResposta> {
    const itens = await this.repo.listarItens(evento.id);
    return { evento: { id: evento.id, nome: evento.nome }, podeEditar, itens: itens.map(formatar) };
  }

  async ver(usuarioId: string, eventoId: string): Promise<MoodboardResposta> {
    const evento = await this.repo.buscarEvento(eventoId);
    if (!evento) throw new NotFoundException('Evento não encontrado');
    const dono = evento.organizadorId === usuarioId;
    if (!dono && !(await this.repo.ehMembroAtivo(eventoId, usuarioId))) throw new NotFoundException('Evento não encontrado');
    return this.montar(evento, dono);
  }

  async verPelaSolicitacao(usuarioId: string, solicitacaoId: string): Promise<MoodboardResposta> {
    const s = await this.repo.buscarSolicitacao(solicitacaoId);
    const ehParte = s && (s.perfilFornecedor.usuarioId === usuarioId || s.evento.organizadorId === usuarioId);
    if (!s || !ehParte || !s.moodboardAnexado) throw new NotFoundException('Moodboard não encontrado');
    const evento = await this.repo.buscarEvento(s.eventoId);
    if (!evento) throw new NotFoundException('Moodboard não encontrado');
    return this.montar(evento, false);
  }

  async salvar(usuarioId: string, eventoId: string, fotoId: string): Promise<ItemMoodboardResposta> {
    await this.eventoDoDono(usuarioId, eventoId);
    if (!(await this.repo.buscarFotoPublica(fotoId))) throw new NotFoundException('Foto não encontrada');
    if ((await this.repo.contar(eventoId)) >= LIMITE_MOODBOARD) {
      throw new BadRequestException(`O moodboard aceita até ${LIMITE_MOODBOARD} fotos.`);
    }
    return formatar(await this.repo.adicionar(eventoId, fotoId));
  }

  private async itemDoDono(usuarioId: string, eventoId: string, itemId: string) {
    await this.eventoDoDono(usuarioId, eventoId);
    const item = await this.repo.buscarItem(itemId);
    if (!item || item.eventoId !== eventoId) throw new NotFoundException('Foto não encontrada no moodboard');
    return item;
  }

  async atualizarNota(usuarioId: string, eventoId: string, itemId: string, nota?: string | null): Promise<ItemMoodboardResposta> {
    await this.itemDoDono(usuarioId, eventoId, itemId);
    return formatar(await this.repo.atualizarNota(itemId, nota ? nota : null));
  }

  async remover(usuarioId: string, eventoId: string, itemId: string): Promise<{ ok: true }> {
    await this.itemDoDono(usuarioId, eventoId, itemId);
    await this.repo.remover(itemId);
    return { ok: true };
  }

  async reordenar(usuarioId: string, eventoId: string, ids: string[]): Promise<MoodboardResposta> {
    const evento = await this.eventoDoDono(usuarioId, eventoId);
    await this.repo.reordenar(eventoId, [...new Set(ids)]);
    return this.montar(evento, true);
  }

  async salvas(usuarioId: string, perfilFornecedorId?: string) {
    const lista = await this.repo.listarSalvasDoOrganizador(usuarioId, perfilFornecedorId);
    return lista.map((i) => ({ itemId: i.id, eventoId: i.eventoId, fotoId: i.fotoPortfolioId }));
  }
}
