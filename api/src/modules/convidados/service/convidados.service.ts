import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { RespostaConvidado, StatusEvento, type Evento } from '../../../generated/prisma/client';
import { gerarTokenAleatorio, hashToken } from '../../../shared/utils/token';
import { ChatService, TAMANHO_MAXIMO_TEXTO } from '../../chat/service/chat.service';
import { EmailsService } from '../../emails/service/emails.service';
import { EventosService } from '../../eventos/service/eventos.service';
import type {
  AtualizarConvidadoDto,
  CheckinDto,
  CriarConvidadoDto,
  ResponderConviteDto,
} from '../dto/convidados.dto';
import { ConvidadosRepository, type ConvidadoLista, type EventoConvite } from '../repository/convidados.repository';
import { contatoValido, diaEmBrasilia, ehEmail, interpretarImportacao, limparTexto } from '../util/importacao';

export const MAXIMO_CONVIDADOS_POR_EVENTO = 1000;
/** Intervalo mínimo entre dois lembretes por e-mail para o mesmo convidado. */
export const INTERVALO_LEMBRETE_MS = 24 * 60 * 60 * 1000;

const NAO_ENCONTRADO = 'Convite não encontrado';

export interface Contadores {
  convidados: number;
  confirmados: number;
  pendentes: number;
  talvez: number;
  recusados: number;
  /** Confirmados + acompanhantes que eles disseram que levam. */
  pessoasConfirmadas: number;
  chegaram: number;
}

function vazioParaNull(valor: string | null | undefined): string | null | undefined {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  const limpo = limparTexto(valor);
  return limpo === '' ? null : limpo;
}

export function calcularContadores(lista: Array<Pick<ConvidadoLista, 'resposta' | 'acompanhantes' | 'checkinEm'>>): Contadores {
  const c: Contadores = { convidados: lista.length, confirmados: 0, pendentes: 0, talvez: 0, recusados: 0, pessoasConfirmadas: 0, chegaram: 0 };
  for (const g of lista) {
    if (g.resposta === RespostaConvidado.CONFIRMADO) {
      c.confirmados++;
      c.pessoasConfirmadas += 1 + g.acompanhantes;
    } else if (g.resposta === RespostaConvidado.PENDENTE) c.pendentes++;
    else if (g.resposta === RespostaConvidado.TALVEZ) c.talvez++;
    else c.recusados++;
    if (g.checkinEm) c.chegaram++;
  }
  return c;
}

@Injectable()
export class ConvidadosService {
  private readonly logger = new Logger(ConvidadosService.name);

  constructor(
    private readonly repo: ConvidadosRepository,
    private readonly eventos: EventosService,
    private readonly emails: EmailsService,
    private readonly chat: ChatService,
  ) {}

  // ---- Gestão (organizador dono; equipe só lê e faz check-in) ---------------------------------------------------

  async listar(usuarioId: string, eventoId: string) {
    const evento = await this.eventos.exigirAcessoEvento(usuarioId, eventoId, { escrita: false });
    const souDono = evento.organizadorId === usuarioId;
    const codigo = await this.garantirCodigo(eventoId, evento.status);
    const convidados = await this.repo.listar(eventoId);
    const agora = new Date();
    return {
      evento: {
        id: evento.id,
        nome: evento.nome,
        data: evento.data,
        horarioInicio: evento.horarioInicio,
        status: evento.status,
        conviteCodigo: codigo,
        conviteMensagem: (await this.repo.buscarEventoConvite(eventoId))?.conviteMensagem ?? null,
        diaDoEvento: this.ehDiaDoEvento(evento, agora),
      },
      souDono,
      contadores: calcularContadores(convidados),
      convidados,
    };
  }

  async criar(donoId: string, eventoId: string, dto: CriarConvidadoDto): Promise<ConvidadoLista> {
    await this.eventos.exigirOrganizadorDonoParaEscrita(donoId, eventoId);
    const contato = vazioParaNull(dto.contato);
    if (contato && !contatoValido(contato)) throw new BadRequestException('Contato deve ser um e-mail ou telefone');
    if ((await this.repo.contar(eventoId)) >= MAXIMO_CONVIDADOS_POR_EVENTO) {
      throw new ConflictException(`A lista já tem o máximo de ${MAXIMO_CONVIDADOS_POR_EVENTO} convidados`);
    }
    const nome = limparTexto(dto.nome);
    if (!nome) throw new BadRequestException('Informe o nome do convidado');
    const grupo = vazioParaNull(dto.grupo);
    const restricao = vazioParaNull(dto.restricaoAlimentar);
    return this.repo.criar(eventoId, {
      nome,
      ...(contato && { contato }),
      ...(grupo && { grupo: grupo.toLowerCase() }),
      acompanhantesPermitidos: dto.acompanhantesPermitidos ?? 0,
      ...(restricao && { restricaoAlimentar: restricao }),
    });
  }

  async importar(donoId: string, eventoId: string, texto: string) {
    await this.eventos.exigirOrganizadorDonoParaEscrita(donoId, eventoId);
    const resultado = interpretarImportacao(texto);
    if ('excedeu' in resultado) throw new BadRequestException('A importação aceita no máximo 1000 linhas por vez');
    const existentes = await this.repo.contar(eventoId);
    if (existentes + resultado.validos.length > MAXIMO_CONVIDADOS_POR_EVENTO) {
      throw new ConflictException(
        `A lista ficaria com mais de ${MAXIMO_CONVIDADOS_POR_EVENTO} convidados (já tem ${existentes}).`,
      );
    }
    const criados = resultado.validos.length > 0 ? (await this.repo.criarVarios(eventoId, resultado.validos)).count : 0;
    return { importados: criados, erros: resultado.erros.slice(0, 50), totalErros: resultado.erros.length };
  }

  async atualizar(donoId: string, eventoId: string, convidadoId: string, dto: AtualizarConvidadoDto): Promise<ConvidadoLista> {
    await this.eventos.exigirOrganizadorDonoParaEscrita(donoId, eventoId);
    const atual = await this.repo.buscar(eventoId, convidadoId);
    if (!atual) throw new NotFoundException('Convidado não encontrado');
    const contato = vazioParaNull(dto.contato);
    if (contato && !contatoValido(contato)) throw new BadRequestException('Contato deve ser um e-mail ou telefone');
    const nome = dto.nome !== undefined ? limparTexto(dto.nome) : undefined;
    if (nome === '') throw new BadRequestException('Informe o nome do convidado');
    const grupo = vazioParaNull(dto.grupo);
    const permitidos = dto.acompanhantesPermitidos;
    const atualizado = await this.repo.atualizar(eventoId, convidadoId, {
      ...(nome !== undefined && { nome }),
      ...(contato !== undefined && { contato }),
      ...(grupo !== undefined && { grupo: grupo ? grupo.toLowerCase() : null }),
      ...(dto.restricaoAlimentar !== undefined && { restricaoAlimentar: vazioParaNull(dto.restricaoAlimentar) }),
      ...(permitidos !== undefined && {
        acompanhantesPermitidos: permitidos,
        // Se o limite baixou, a resposta do convidado acompanha.
        ...(atual.acompanhantes > permitidos && { acompanhantes: permitidos }),
      }),
    });
    if (!atualizado) throw new NotFoundException('Convidado não encontrado');
    return atualizado;
  }

  async remover(donoId: string, eventoId: string, convidadoId: string): Promise<void> {
    await this.eventos.exigirOrganizadorDono(donoId, eventoId);
    const r = await this.repo.remover(eventoId, convidadoId);
    if (r.count !== 1) throw new NotFoundException('Convidado não encontrado');
  }

  /** Gera um link novo (os anteriores continuam valendo). O token só aparece aqui; no banco fica o hash. */
  async gerarLink(donoId: string, eventoId: string, convidadoId: string): Promise<{ link: string; caminho: string }> {
    const evento = await this.eventos.exigirOrganizadorDonoParaEscrita(donoId, eventoId);
    const convidado = await this.repo.buscar(eventoId, convidadoId);
    if (!convidado) throw new NotFoundException('Convidado não encontrado');
    const codigo = await this.garantirCodigo(eventoId, evento.status);
    const caminho = await this.novoLink(convidadoId, codigo!);
    return { caminho, link: `${this.emails.obterSiteUrl()}${caminho}` };
  }

  async definirMensagem(donoId: string, eventoId: string, mensagem: string | null | undefined) {
    await this.eventos.exigirOrganizadorDonoParaEscrita(donoId, eventoId);
    const limpa = mensagem ? String(mensagem).replace(/\r\n/g, '\n').trim() : '';
    await this.repo.definirMensagem(eventoId, limpa === '' ? null : limpa);
    return { mensagem: limpa === '' ? null : limpa };
  }

  /** Envia convite/lembrete a quem tem e-mail e não recusou; no máximo um por convidado a cada 24 h. */
  async enviarLembretes(donoId: string, eventoId: string): Promise<{ enviados: number; falhas: number }> {
    const evento = await this.eventos.exigirOrganizadorDonoParaEscrita(donoId, eventoId);
    const agora = new Date();
    if (evento.data && diaEmBrasilia(evento.data) < diaEmBrasilia(agora)) {
      throw new BadRequestException('O evento já aconteceu');
    }
    const codigo = (await this.garantirCodigo(eventoId, evento.status))!;
    const completo = await this.repo.buscarEventoConvite(eventoId);
    const alvos = (await this.repo.listarParaLembrete(eventoId, new Date(agora.getTime() - INTERVALO_LEMBRETE_MS))).filter((c) =>
      ehEmail(c.contato),
    );
    let enviados = 0;
    let falhas = 0;
    for (const c of alvos) {
      try {
        const caminho = await this.novoLink(c.id, codigo);
        await this.emails.enviarEmailModelo(c.contato!, 'convite-evento', {
          convidadoNome: c.nome,
          eventoNome: evento.nome,
          dataEvento: evento.data ? this.formatarDataLonga(evento.data) : undefined,
          horario: evento.horarioInicio ?? undefined,
          bairro: this.local(evento),
          mensagem: completo?.conviteMensagem ?? undefined,
          linkConvite: caminho,
          jaRespondeu: c.resposta !== RespostaConvidado.PENDENTE,
        });
        await this.repo.marcarLembrete(c.id, agora);
        enviados++;
      } catch (erro) {
        falhas++;
        this.logger.warn(`Falha ao enviar lembrete de convite: ${(erro as Error).message}`);
      }
    }
    return { enviados, falhas };
  }

  // ---- Check-in (dono e equipe, só no dia do evento) ---------------------------------------------------------------

  async checkin(usuarioId: string, eventoId: string, dto: CheckinDto) {
    if (Boolean(dto.token) === Boolean(dto.convidadoId)) {
      throw new BadRequestException('Informe o QR do convite ou o convidado');
    }
    const evento = await this.eventos.exigirAcessoEvento(usuarioId, eventoId, { escrita: true });
    this.exigirDiaDoEvento(evento);
    const convidado = dto.token
      ? await this.repo.buscarPorToken(eventoId, hashToken(dto.token))
      : await this.repo.buscar(eventoId, dto.convidadoId!);
    if (!convidado) throw new NotFoundException('Convidado não encontrado neste evento');
    const agora = new Date();
    const r = await this.repo.registrarCheckin(eventoId, convidado.id, usuarioId, agora);
    return {
      convidado: { id: convidado.id, nome: convidado.nome, resposta: convidado.resposta, acompanhantes: convidado.acompanhantes },
      checkinEm: r.count === 1 ? agora : convidado.checkinEm,
      jaRegistrado: r.count !== 1,
    };
  }

  async desfazerCheckin(usuarioId: string, eventoId: string, convidadoId: string): Promise<void> {
    const evento = await this.eventos.exigirAcessoEvento(usuarioId, eventoId, { escrita: true });
    this.exigirDiaDoEvento(evento);
    const r = await this.repo.desfazerCheckin(eventoId, convidadoId);
    if (r.count !== 1) throw new NotFoundException('Convidado não encontrado');
  }

  // ---- Integração: restrições alimentares para o buffet -------------------------------------------------------------

  async restricoes(donoId: string, eventoId: string) {
    const evento = await this.eventos.exigirOrganizadorDono(donoId, eventoId);
    const [lista, buffets, total] = await Promise.all([
      this.repo.listarRestricoes(eventoId),
      this.repo.listarBuffetsContratados(eventoId),
      this.repo.pessoasConfirmadas(eventoId),
    ]);
    return {
      texto: this.montarTextoRestricoes(evento.nome, total.pessoas, lista),
      total: lista.length,
      buffets: buffets.map((b) => ({ solicitacaoId: b.proposta.solicitacaoId, nomeComercial: b.perfilFornecedor.nomeComercial })),
    };
  }

  /** Manda a lista no chat da contratação com o buffet. Só para buffets contratados neste evento. */
  async enviarRestricoes(donoId: string, eventoId: string, solicitacaoId: string): Promise<{ enviado: true }> {
    const dados = await this.restricoes(donoId, eventoId);
    if (!dados.buffets.some((b) => b.solicitacaoId === solicitacaoId)) {
      throw new NotFoundException('Buffet contratado não encontrado neste evento');
    }
    if (dados.total === 0) throw new BadRequestException('Nenhum convidado informou restrição alimentar');
    await this.chat.enviar(donoId, solicitacaoId, dados.texto);
    return { enviado: true };
  }

  montarTextoRestricoes(
    eventoNome: string,
    pessoas: number,
    lista: Array<{ nome: string; resposta: RespostaConvidado; restricaoAlimentar: string | null; acompanhantes: number }>,
  ): string {
    const cabecalho = `Restrições alimentares dos convidados de "${eventoNome.slice(0, 120)}" (${pessoas} pessoa(s) confirmada(s) até agora):`;
    const linhas: string[] = [];
    let tamanho = cabecalho.length;
    for (let i = 0; i < lista.length; i++) {
      const g = lista[i];
      const extra = g.acompanhantes > 0 ? ` (+${g.acompanhantes})` : '';
      const talvez = g.resposta === RespostaConvidado.CONFIRMADO ? '' : ' [ainda não confirmou]';
      const linha = `- ${g.nome}${extra}: ${g.restricaoAlimentar}${talvez}`;
      if (tamanho + linha.length + 40 > TAMANHO_MAXIMO_TEXTO) {
        linhas.push(`… e mais ${lista.length - i} convidado(s).`);
        break;
      }
      linhas.push(linha);
      tamanho += linha.length + 1;
    }
    return [cabecalho, ...linhas].join('\n');
  }

  // ---- Convite público (sem login; token do convidado) --------------------------------------------------------------

  async conviteDoEvento(codigo: string) {
    const evento = await this.repo.buscarEventoPorCodigo(codigo);
    if (!evento) throw new NotFoundException(NAO_ENCONTRADO);
    return this.projetarPublico(evento, false);
  }

  async acessar(codigo: string, token: string) {
    const { evento, convidado } = await this.exigirConvidado(codigo, token);
    return {
      ...this.projetarPublico(evento, convidado.resposta === RespostaConvidado.CONFIRMADO),
      convidado: {
        nome: convidado.nome,
        resposta: convidado.resposta,
        acompanhantes: convidado.acompanhantes,
        acompanhantesPermitidos: convidado.acompanhantesPermitidos,
        restricaoAlimentar: convidado.restricaoAlimentar,
        checkinEm: convidado.checkinEm,
      },
      podeResponder: this.podeResponder(evento, new Date()),
    };
  }

  async responder(codigo: string, dto: ResponderConviteDto) {
    const { evento, convidado } = await this.exigirConvidado(codigo, dto.token);
    if (!this.podeResponder(evento, new Date())) {
      throw new BadRequestException(evento.status === StatusEvento.CANCELADO ? 'Este evento foi cancelado' : 'O evento já aconteceu');
    }
    const resposta = RespostaConvidado[dto.resposta];
    const acompanhantes = resposta === RespostaConvidado.RECUSADO ? 0 : (dto.acompanhantes ?? 0);
    if (acompanhantes > convidado.acompanhantesPermitidos) {
      throw new BadRequestException(
        convidado.acompanhantesPermitidos === 0
          ? 'Este convite é individual'
          : `Você pode levar até ${convidado.acompanhantesPermitidos} acompanhante(s)`,
      );
    }
    await this.repo.responder(
      evento.id,
      convidado.id,
      {
        resposta,
        acompanhantes,
        ...(dto.restricaoAlimentar !== undefined && { restricaoAlimentar: vazioParaNull(dto.restricaoAlimentar) }),
      },
      new Date(),
    );
    return this.acessar(codigo, dto.token);
  }

  // ---- Auxiliares ------------------------------------------------------------------------------------------------------

  private async exigirConvidado(codigo: string, token: string) {
    const evento = await this.repo.buscarEventoPorCodigo(codigo);
    if (!evento) throw new NotFoundException(NAO_ENCONTRADO);
    const convidado = await this.repo.buscarPorToken(evento.id, hashToken(token));
    if (!convidado) throw new NotFoundException(NAO_ENCONTRADO);
    return { evento, convidado };
  }

  /** Só o necessário para o convite e o Open Graph; o endereço completo só para quem confirmou. */
  private projetarPublico(evento: EventoConvite, comEndereco: boolean) {
    return {
      codigo: evento.conviteCodigo,
      nome: evento.nome,
      tipoEvento: evento.tipoEvento,
      data: evento.data,
      horarioInicio: evento.horarioInicio,
      horarioFim: evento.horarioFim,
      bairro: evento.bairro,
      cidade: evento.cidade,
      uf: evento.uf,
      mensagem: evento.conviteMensagem,
      cancelado: evento.status === StatusEvento.CANCELADO,
      ...(comEndereco && { endereco: evento.endereco }),
    };
  }

  private podeResponder(evento: Pick<EventoConvite, 'status' | 'data'>, agora: Date): boolean {
    if (evento.status === StatusEvento.CANCELADO) return false;
    return !evento.data || diaEmBrasilia(evento.data) >= diaEmBrasilia(agora);
  }

  private ehDiaDoEvento(evento: Pick<Evento, 'data'>, agora: Date): boolean {
    return Boolean(evento.data) && diaEmBrasilia(evento.data!) === diaEmBrasilia(agora);
  }

  private exigirDiaDoEvento(evento: Evento): void {
    if (!this.ehDiaDoEvento(evento, new Date())) {
      throw new BadRequestException('O check-in só funciona no dia do evento');
    }
  }

  private async garantirCodigo(eventoId: string, status: StatusEvento): Promise<string | null> {
    const atual = await this.repo.buscarEventoConvite(eventoId);
    if (atual?.conviteCodigo) return atual.conviteCodigo;
    if (status === StatusEvento.CANCELADO) return null;
    await this.repo.definirCodigo(eventoId, randomBytes(16).toString('base64url'));
    return (await this.repo.buscarEventoConvite(eventoId))?.conviteCodigo ?? null;
  }

  private async novoLink(convidadoId: string, codigo: string): Promise<string> {
    const token = gerarTokenAleatorio();
    await this.repo.criarToken(convidadoId, hashToken(token));
    return `/convite/${codigo}?t=${token}`;
  }

  private local(evento: Pick<Evento, 'bairro' | 'cidade' | 'uf'>): string | undefined {
    const cidade = evento.cidade ? `${evento.cidade}${evento.uf ? ` - ${evento.uf}` : ''}` : '';
    return [evento.bairro, cidade].filter(Boolean).join(', ') || undefined;
  }

  private formatarDataLonga(data: Date): string {
    return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'full' }).format(data);
  }
}
