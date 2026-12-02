import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  StatusAprovacaoFornecedor,
  StatusCombo,
  StatusParticipanteCombo,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { SolicitacoesRepository } from '../../solicitacoes/repository/solicitacoes.repository';
import { SolicitacoesService } from '../../solicitacoes/service/solicitacoes.service';
import type { AtualizarComboDto, CriarComboDto, FiltroCombosDto, ItemComboDto, SolicitarComboDto } from '../dto/combos.dto';
import { CombosRepository, type ComboCompleto } from '../repository/combos.repository';

const URL_FOTOS = '/arquivos/portfolio';
const MAX_PARTICIPANTES = 3;

type Participante = ComboCompleto['participantes'][number];

export interface ItemParticipanteResposta {
  tipo: 'SERVICO' | 'PACOTE';
  id: string;
  titulo: string;
  categoria: string | null;
  preco: string | null;
}

export interface ParticipanteResposta {
  fornecedor: { id: string; nomeComercial: string; logoUrl: string | null; cidade: string; uf: string };
  item: ItemParticipanteResposta | null;
  status?: StatusParticipanteCombo;
  criador?: boolean;
}

export interface ComboResposta {
  id: string;
  nome: string;
  descricao: string;
  descontoPercentual: number;
  status: StatusCombo;
  capaUrl: string | null;
  capaMiniaturaUrl: string | null;
  participantes: ParticipanteResposta[];
  /** Soma dos preços "a partir de" (null se algum item não tem preço). */
  totalBase: string | null;
  totalComDesconto: string | null;
}

export interface ComboDoFornecedor extends ComboResposta {
  souCriador: boolean;
  meuStatus: StatusParticipanteCombo;
}

const centavos = (v: { toString(): string } | null | undefined): number | null => (v === null || v === undefined ? null : Math.round(Number(v.toString()) * 100));
const decimal = (c: number) => (c / 100).toFixed(2);

function itemDe(p: Participante): ItemParticipanteResposta | null {
  if (p.servico) return { tipo: 'SERVICO', id: p.servico.id, titulo: p.servico.titulo, categoria: p.servico.categoria, preco: p.servico.precoBase ? Number(p.servico.precoBase).toFixed(2) : null };
  if (p.pacote) return { tipo: 'PACOTE', id: p.pacote.id, titulo: p.pacote.nome, categoria: null, preco: Number(p.pacote.precoAPartirDe).toFixed(2) };
  return null;
}

/** Participante apto a aparecer para o cliente: aceitou, está aprovado e o item continua ativo. */
function apto(p: Participante): boolean {
  if (p.status !== StatusParticipanteCombo.ACEITO) return false;
  if (p.perfilFornecedor.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) return false;
  return Boolean((p.servico && p.servico.ativo) || (p.pacote && p.pacote.ativo));
}

function formatar(c: ComboCompleto, participantes: Participante[], comStatus: boolean): ComboResposta {
  const precos = participantes.map((p) => centavos(itemDe(p)?.preco ?? null));
  const base = precos.every((x) => x !== null) && precos.length > 0 ? (precos as number[]).reduce((s, x) => s + x, 0) : null;
  return {
    id: c.id,
    nome: c.nome,
    descricao: c.descricao,
    descontoPercentual: c.descontoPercentual,
    status: c.status,
    capaUrl: c.capa ? `${URL_FOTOS}/${c.capa.arquivo}` : null,
    capaMiniaturaUrl: c.capa ? `${URL_FOTOS}/${c.capa.miniatura}` : null,
    participantes: participantes.map((p) => ({
      fornecedor: { id: p.perfilFornecedor.id, nomeComercial: p.perfilFornecedor.nomeComercial, logoUrl: p.perfilFornecedor.logoUrl, cidade: p.perfilFornecedor.cidade, uf: p.perfilFornecedor.uf },
      item: itemDe(p),
      ...(comStatus ? { status: p.status, criador: p.perfilFornecedorId === c.criadorId } : {}),
    })),
    totalBase: base === null ? null : decimal(base),
    totalComDesconto: base === null ? null : decimal(Math.round((base * (100 - c.descontoPercentual)) / 100)),
  };
}

/**
 * Combina Combo: 2–3 fornecedores parceiros num pacote com desconto (5–20%, validado aqui e no banco).
 * Para o cliente só aparecem combos ATIVOS e, neles, só os parceiros que aceitaram.
 * Qualquer parceiro pode sair; aí o combo é pausado até o criador recompor.
 */
@Injectable()
export class CombosService {
  constructor(
    private readonly repo: CombosRepository,
    private readonly solicitacoesRepo: SolicitacoesRepository,
    private readonly solicitacoes: SolicitacoesService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  // ---------------------------------------------------------------- fornecedor

  private async meuPerfil(usuarioId: string) {
    const perfil = await this.repo.buscarPerfilPorUsuario(usuarioId);
    if (!perfil) throw new NotFoundException('Perfil de fornecedor não encontrado');
    return perfil;
  }

  private async validarItem(perfilId: string, item: ItemComboDto): Promise<{ servicoId?: string; pacoteId?: string }> {
    if (Boolean(item.servicoId) === Boolean(item.pacoteId)) throw new BadRequestException('Escolha um serviço ou um pacote seu para o combo.');
    if (item.servicoId) {
      if (!(await this.repo.buscarServicoAtivo(item.servicoId, perfilId))) throw new NotFoundException('Serviço não encontrado');
      return { servicoId: item.servicoId };
    }
    if (!(await this.repo.buscarPacoteAtivo(item.pacoteId!, perfilId))) throw new NotFoundException('Pacote não encontrado');
    return { pacoteId: item.pacoteId };
  }

  private async validarCapa(capaFotoId: string | undefined, participantes: string[]) {
    if (!capaFotoId) return;
    const foto = await this.repo.buscarFoto(capaFotoId);
    if (!foto || !participantes.includes(foto.perfilFornecedorId)) throw new BadRequestException('A capa deve ser uma foto do portfólio de um dos parceiros.');
  }

  private paraFornecedor(c: ComboCompleto, perfilId: string): ComboDoFornecedor {
    const meu = c.participantes.find((p) => p.perfilFornecedorId === perfilId)!;
    // Convidados ainda pendentes veem quem já aceitou; recusados/saídos não aparecem para os outros.
    const visiveis = c.participantes.filter((p) => p.status === StatusParticipanteCombo.ACEITO || p.status === StatusParticipanteCombo.CONVIDADO || p.perfilFornecedorId === perfilId);
    return { ...formatar(c, visiveis, true), souCriador: c.criadorId === perfilId, meuStatus: meu.status };
  }

  private async participacao(usuarioId: string, comboId: string) {
    const perfil = await this.meuPerfil(usuarioId);
    const combo = await this.repo.buscarCompleto(comboId);
    const minha = combo?.participantes.find((p) => p.perfilFornecedorId === perfil.id);
    if (!combo || !minha) throw new NotFoundException('Combo não encontrado');
    return { perfil, combo, minha };
  }

  /** Recalcula o status depois de uma resposta: ATIVO só com 2+ aceitos e nenhum convite pendente. */
  private async recalcular(comboId: string): Promise<ComboCompleto> {
    const c = (await this.repo.buscarCompleto(comboId))!;
    if (c.status === StatusCombo.ENCERRADO) return c;
    const aceitos = c.participantes.filter((p) => p.status === StatusParticipanteCombo.ACEITO).length;
    const pendentes = c.participantes.filter((p) => p.status === StatusParticipanteCombo.CONVIDADO).length;
    const novo = aceitos >= 2 && pendentes === 0 ? StatusCombo.ATIVO : pendentes > 0 ? StatusCombo.AGUARDANDO : StatusCombo.PAUSADO;
    return novo === c.status ? c : this.repo.atualizarCombo(comboId, { status: novo });
  }

  private async avisar(usuarioIds: string[], tipo: TipoNotificacao, titulo: string, mensagem: string) {
    for (const usuarioId of usuarioIds) {
      await this.notificacoes.notificar({ usuarioId, tipo, titulo, mensagem, link: '/fornecedor/combos' });
    }
  }

  async criar(usuarioId: string, dto: CriarComboDto): Promise<ComboDoFornecedor> {
    const perfil = await this.meuPerfil(usuarioId);
    if (perfil.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) throw new ForbiddenException('Sua loja precisa estar aprovada para criar combos.');
    const parceiros = [...new Set(dto.parceiros)].filter((id) => id !== perfil.id);
    if (parceiros.length < 1 || parceiros.length > 2) throw new BadRequestException('Convide 1 ou 2 parceiros (outras lojas).');
    const aprovados = await this.repo.buscarPerfisAprovados(parceiros);
    if (aprovados.length !== parceiros.length) throw new NotFoundException('Parceiro não encontrado');
    const item = await this.validarItem(perfil.id, dto);
    await this.validarCapa(dto.capaFotoId, [perfil.id, ...parceiros]);
    const combo = await this.repo.criar({ criadorId: perfil.id, nome: dto.nome, descricao: dto.descricao, descontoPercentual: dto.descontoPercentual, capaFotoId: dto.capaFotoId, item, parceiros });
    await this.avisar(aprovados.map((a) => a.usuarioId), TipoNotificacao.COMBO_CONVITE, 'Convite para um combo', `${perfil.nomeComercial} quer montar o combo "${combo.nome}" com você.`);
    return this.paraFornecedor(combo, perfil.id);
  }

  async listarMeus(usuarioId: string): Promise<ComboDoFornecedor[]> {
    const perfil = await this.meuPerfil(usuarioId);
    const combos = await this.repo.listarDoFornecedor(perfil.id);
    return combos.map((c) => this.paraFornecedor(c, perfil.id));
  }

  async aceitar(usuarioId: string, comboId: string, item: ItemComboDto): Promise<ComboDoFornecedor> {
    const { perfil, combo, minha } = await this.participacao(usuarioId, comboId);
    if (minha.status !== StatusParticipanteCombo.CONVIDADO || combo.status === StatusCombo.ENCERRADO) throw new ConflictException('Este convite não está mais aberto.');
    if (perfil.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) throw new ForbiddenException('Sua loja precisa estar aprovada para entrar em combos.');
    const escolhido = await this.validarItem(perfil.id, item);
    await this.repo.atualizarParticipante(minha.id, { status: StatusParticipanteCombo.ACEITO, respondidoEm: new Date(), servicoId: escolhido.servicoId ?? null, pacoteId: escolhido.pacoteId ?? null });
    const atualizado = await this.recalcular(comboId);
    const outros = atualizado.participantes.filter((p) => p.perfilFornecedorId !== perfil.id && p.status === StatusParticipanteCombo.ACEITO).map((p) => p.perfilFornecedor.usuarioId);
    await this.avisar(outros, TipoNotificacao.COMBO_ATUALIZADO, 'Parceiro aceitou o combo', `${perfil.nomeComercial} entrou no combo "${combo.nome}".${atualizado.status === StatusCombo.ATIVO ? ' O combo já está no ar.' : ''}`);
    return this.paraFornecedor(atualizado, perfil.id);
  }

  async recusar(usuarioId: string, comboId: string): Promise<ComboDoFornecedor> {
    const { perfil, combo, minha } = await this.participacao(usuarioId, comboId);
    if (minha.status !== StatusParticipanteCombo.CONVIDADO) throw new ConflictException('Este convite não está mais aberto.');
    await this.repo.atualizarParticipante(minha.id, { status: StatusParticipanteCombo.RECUSADO, respondidoEm: new Date() });
    const atualizado = await this.recalcular(comboId);
    const criador = combo.participantes.find((p) => p.perfilFornecedorId === combo.criadorId);
    if (criador) await this.avisar([criador.perfilFornecedor.usuarioId], TipoNotificacao.COMBO_ATUALIZADO, 'Convite de combo recusado', `${perfil.nomeComercial} não vai entrar no combo "${combo.nome}".`);
    return this.paraFornecedor(atualizado, perfil.id);
  }

  /** Qualquer parceiro sai quando quiser: o combo pausa (o criador saindo encerra). */
  async sair(usuarioId: string, comboId: string): Promise<ComboDoFornecedor> {
    const { perfil, combo, minha } = await this.participacao(usuarioId, comboId);
    if (minha.status !== StatusParticipanteCombo.ACEITO) throw new ConflictException('Você não participa deste combo.');
    await this.repo.atualizarParticipante(minha.id, { status: StatusParticipanteCombo.SAIU, respondidoEm: new Date() });
    let atualizado: ComboCompleto;
    if (combo.criadorId === perfil.id) atualizado = await this.repo.atualizarCombo(comboId, { status: StatusCombo.ENCERRADO });
    else {
      await this.repo.atualizarCombo(comboId, { status: StatusCombo.PAUSADO });
      atualizado = await this.recalcular(comboId);
      if (atualizado.status === StatusCombo.ATIVO) atualizado = await this.repo.atualizarCombo(comboId, { status: StatusCombo.PAUSADO });
    }
    const outros = atualizado.participantes.filter((p) => p.perfilFornecedorId !== perfil.id && p.status === StatusParticipanteCombo.ACEITO).map((p) => p.perfilFornecedor.usuarioId);
    await this.avisar(outros, TipoNotificacao.COMBO_ATUALIZADO, 'Combo pausado', `${perfil.nomeComercial} saiu do combo "${combo.nome}".`);
    return this.paraFornecedor(atualizado, perfil.id);
  }

  private async doCriador(usuarioId: string, comboId: string) {
    const r = await this.participacao(usuarioId, comboId);
    if (r.combo.criadorId !== r.perfil.id) throw new ForbiddenException('Só quem criou o combo pode fazer isso.');
    if (r.combo.status === StatusCombo.ENCERRADO) throw new ConflictException('Este combo foi encerrado.');
    return r;
  }

  async convidar(usuarioId: string, comboId: string, perfilFornecedorId: string): Promise<ComboDoFornecedor> {
    const { perfil, combo } = await this.doCriador(usuarioId, comboId);
    if (perfilFornecedorId === perfil.id) throw new BadRequestException('Convide outra loja.');
    if ((await this.repo.contarParticipantesAtivos(comboId)) >= MAX_PARTICIPANTES) throw new BadRequestException(`Um combo tem no máximo ${MAX_PARTICIPANTES} lojas.`);
    const existente = combo.participantes.find((p) => p.perfilFornecedorId === perfilFornecedorId);
    if (existente && (existente.status === StatusParticipanteCombo.ACEITO || existente.status === StatusParticipanteCombo.CONVIDADO)) throw new ConflictException('Esta loja já está no combo.');
    const [parceiro] = await this.repo.buscarPerfisAprovados([perfilFornecedorId]);
    if (!parceiro) throw new NotFoundException('Parceiro não encontrado');
    await this.repo.convidar(comboId, perfilFornecedorId);
    const atualizado = await this.recalcular(comboId);
    await this.avisar([parceiro.usuarioId], TipoNotificacao.COMBO_CONVITE, 'Convite para um combo', `${perfil.nomeComercial} quer montar o combo "${combo.nome}" com você.`);
    return this.paraFornecedor(atualizado, perfil.id);
  }

  async atualizar(usuarioId: string, comboId: string, dto: AtualizarComboDto): Promise<ComboDoFornecedor> {
    const { perfil, combo } = await this.doCriador(usuarioId, comboId);
    await this.validarCapa(dto.capaFotoId, combo.participantes.filter((p) => p.status === StatusParticipanteCombo.ACEITO || p.status === StatusParticipanteCombo.CONVIDADO).map((p) => p.perfilFornecedorId));
    const atualizado = await this.repo.atualizarCombo(comboId, {
      ...(dto.nome !== undefined ? { nome: dto.nome } : {}),
      ...(dto.descricao !== undefined ? { descricao: dto.descricao } : {}),
      ...(dto.descontoPercentual !== undefined ? { descontoPercentual: dto.descontoPercentual } : {}),
      ...(dto.capaFotoId !== undefined ? { capaFotoId: dto.capaFotoId } : {}),
    });
    return this.paraFornecedor(atualizado, perfil.id);
  }

  async encerrar(usuarioId: string, comboId: string): Promise<ComboDoFornecedor> {
    const { perfil } = await this.doCriador(usuarioId, comboId);
    return this.paraFornecedor(await this.repo.atualizarCombo(comboId, { status: StatusCombo.ENCERRADO }), perfil.id);
  }

  // ---------------------------------------------------------------- público e cliente

  private publico(c: ComboCompleto | null): ComboResposta | null {
    if (!c || c.status !== StatusCombo.ATIVO) return null;
    const aptos = c.participantes.filter(apto);
    if (aptos.length < 2) return null;
    return formatar(c, aptos, false);
  }

  async listarPublicos(filtro: FiltroCombosDto): Promise<ComboResposta[]> {
    const limite = filtro.limite ?? 12;
    const combos = await this.repo.listarAtivos({ municipioId: filtro.municipioId, fornecedorId: filtro.fornecedorId, limite });
    return combos.map((c) => this.publico(c)).filter((c): c is ComboResposta => c !== null).slice(0, limite);
  }

  async buscarPublico(id: string): Promise<ComboResposta> {
    const c = this.publico(await this.repo.buscarCompleto(id));
    if (!c) throw new NotFoundException('Combo não encontrado');
    return c;
  }

  /** Pedido de orçamento do combo: uma solicitação para cada parceiro, todas com o mesmo `comboId`. */
  async solicitar(organizadorId: string, comboId: string, dto: SolicitarComboDto) {
    const combo = await this.repo.buscarCompleto(comboId);
    const publico = this.publico(combo);
    if (!combo || !publico) throw new NotFoundException('Combo não encontrado');
    const evento = await this.repo.buscarEvento(dto.eventoId);
    if (!evento || evento.organizadorId !== organizadorId) throw new NotFoundException('Evento não encontrado');
    const aptos = combo.participantes.filter(apto);
    // Confere tudo antes de criar a primeira, para não deixar o combo pela metade.
    for (const p of aptos) {
      if (await this.solicitacoesRepo.buscarAtiva(dto.eventoId, p.perfilFornecedorId)) {
        throw new ConflictException(`Você já tem um pedido em andamento com ${p.perfilFornecedor.nomeComercial} para este evento.`);
      }
    }
    const criadas: Array<{ id: string; fornecedorId: string; nomeComercial: string }> = [];
    for (const p of aptos) {
      const s = await this.solicitacoes.criar(
        organizadorId,
        {
          eventoId: dto.eventoId,
          fornecedorId: p.perfilFornecedorId,
          servicoId: p.servicoId ?? undefined,
          pacoteId: p.pacoteId ?? undefined,
          mensagem: dto.mensagem,
          anexarMoodboard: dto.anexarMoodboard,
        },
        { comboId },
      );
      criadas.push({ id: s.id, fornecedorId: p.perfilFornecedorId, nomeComercial: p.perfilFornecedor.nomeComercial });
    }
    return { comboId, solicitacoes: criadas };
  }
}
