'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { deInputDataHora } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';
import { CAMPOS_CONFIGURACAO, PUBLICOS_COMUNICADO } from './tipos-gestao';

/** Encerra todas as sessões de um usuário (a pessoa precisa entrar de novo). */
export async function encerrarSessoes(usuarioId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(usuarioId);
  const r = await enviar(`/admin/usuarios/${usuarioId}/encerrar-sessoes`, { metodo: 'POST' });
  if (!r.ok) return r.estado;
  revalidatePath(`/admin/usuarios/${usuarioId}`);
  revalidatePath('/admin/fornecedores', 'layout');
  return { mensagem: 'Sessões encerradas.' };
}

/** Configurações: a API valida as faixas; aqui só montamos o corpo com o que mudou e conferimos o tipo. */
export async function salvarConfiguracoes(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  const corpo: Record<string, number> = {};
  for (const c of CAMPOS_CONFIGURACAO) {
    const bruto = texto(dados, c.chave).replace(',', '.');
    if (bruto === '') continue;
    const n = Number(bruto);
    if (!Number.isFinite(n)) return { erro: `${c.rotulo}: informe um número.` };
    if (n < c.min || n > c.max) return { erro: `${c.rotulo}: use um valor entre ${c.min} e ${c.max}.` };
    if (!c.decimal && !Number.isInteger(n)) return { erro: `${c.rotulo}: use um número inteiro.` };
    corpo[c.chave] = n;
  }
  const r = await enviar('/admin/configuracoes', { metodo: 'PUT', corpo });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/configuracoes');
  return { mensagem: 'Configurações salvas. Valem para o que for criado daqui para a frente.' };
}

export async function criarComunicado(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  const publico = texto(dados, 'publico');
  const titulo = texto(dados, 'titulo');
  const corpoTexto = texto(dados, 'texto');
  const link = texto(dados, 'link');
  const quando = texto(dados, 'quando');
  if (!(publico in PUBLICOS_COMUNICADO)) return { erro: 'Escolha para quem enviar.' };
  if (titulo.length < 3 || titulo.length > 120) return { erro: 'O título precisa ter entre 3 e 120 caracteres.' };
  if (corpoTexto.length < 5 || corpoTexto.length > 2000) return { erro: 'O texto precisa ter entre 5 e 2000 caracteres.' };
  if (link && !link.startsWith('/')) return { erro: 'O link deve ser um caminho do próprio site, como /painel.' };
  const corpo: Record<string, string> = { publico, titulo, texto: corpoTexto };
  if (link) corpo.link = link;
  if (quando === 'agendar') {
    const data = texto(dados, 'data');
    const hora = texto(dados, 'hora');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(hora)) return { erro: 'Informe a data e a hora do envio.' };
    const iso = deInputDataHora(`${data}T${hora}`);
    if (new Date(iso).getTime() <= Date.now()) return { erro: 'A data do envio precisa ser no futuro.' };
    corpo.agendadoPara = iso;
  }
  const r = await enviar('/admin/comunicados', { metodo: 'POST', corpo });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/comunicados');
  return { mensagem: quando === 'agendar' ? 'Comunicado agendado.' : 'Comunicado enviado.' };
}

export async function cancelarComunicado(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  const r = await enviar(`/admin/comunicados/${id}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/comunicados');
  return { mensagem: 'Agendamento cancelado.' };
}

export async function salvarCategorias(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  const lista = dados.getAll('categoria').map(String);
  if (lista.length === 0) return { erro: 'Nenhuma categoria recebida.' };
  const categorias = lista.map((categoria, i) => {
    const ordem = Number.parseInt(texto(dados, `ordem_${categoria}`), 10);
    const nome = texto(dados, `nome_${categoria}`).slice(0, 100);
    return {
      categoria,
      ativa: dados.get(`ativa_${categoria}`) === 'on',
      ordem: Number.isInteger(ordem) && ordem >= 0 ? ordem : i,
      nomeExibicao: nome || undefined,
    };
  });
  if (!categorias.some((c) => c.ativa)) return { erro: 'Deixe pelo menos uma categoria ativa.' };
  const r = await enviar('/admin/catalogo/categorias', { metodo: 'PUT', corpo: { categorias } });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/catalogo');
  return { mensagem: 'Categorias salvas.' };
}

/** Destaques da home: substitui a lista inteira. `ids` vem na ordem; `validoAte` (data) é opcional por item. */
export async function salvarDestaques(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  const ids = dados.getAll('perfil').map(String);
  const vistos = new Set<string>();
  const destaques: Array<{ perfilFornecedorId: string; ordem: number; ativo: boolean; validoAte?: string }> = [];
  for (const id of ids) {
    exigirUuid(id);
    if (vistos.has(id)) continue;
    vistos.add(id);
    const ate = texto(dados, `ate_${id}`);
    destaques.push({
      perfilFornecedorId: id,
      ordem: destaques.length,
      ativo: dados.get(`ativo_${id}`) === 'on',
      ...(/^\d{4}-\d{2}-\d{2}$/.test(ate) ? { validoAte: `${ate}T23:59:59-03:00` } : {}),
    });
  }
  const novo = texto(dados, 'novo');
  if (novo) {
    exigirUuid(novo);
    if (!vistos.has(novo)) destaques.push({ perfilFornecedorId: novo, ordem: destaques.length, ativo: true });
  }
  const r = await enviar('/admin/catalogo/destaques', { metodo: 'PUT', corpo: { destaques } });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/catalogo');
  return { mensagem: 'Destaques salvos.' };
}
