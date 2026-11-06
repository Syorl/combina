'use server';

import { chamarApi } from '@/lib/api';
import { exigirUsuario } from '@/lib/servidor';

export type GrupoBusca = 'Fornecedores' | 'Pra agora' | 'Eventos' | 'Pedidos' | 'Conversas';

export interface ResultadoBusca {
  grupo: GrupoBusca;
  titulo: string;
  detalhe: string;
  href: string;
}

interface Linha {
  id: string;
  titulo: string;
  detalhe: string;
  fornecedorId?: string;
}

interface RespostaBusca {
  fornecedores?: Linha[];
  agora?: Linha[];
  eventos?: Linha[];
  pedidos?: Linha[];
  conversas?: Linha[];
}

/**
 * Busca global (Ctrl+K). A API já devolve só o que o perfil pode ver, no máximo 5 por grupo; aqui só se monta o
 * endereço de cada resultado conforme o perfil. O grupo "Pra agora" fica vazio até a API do Agora existir.
 */
export async function buscarGlobal(termoBruto: string): Promise<ResultadoBusca[]> {
  const usuario = await exigirUsuario();
  const termo = termoBruto.trim().slice(0, 60);
  if (termo.length < 2) return [];
  const r = await chamarApi<RespostaBusca>('/busca', { query: { q: termo } });
  if (!r.ok || !r.dados) return [];
  const d = r.dados;
  const organizador = usuario.perfil === 'ORGANIZADOR';
  const pasta = organizador ? 'organizador' : 'fornecedor';
  const saida: ResultadoBusca[] = [];
  for (const x of d.fornecedores ?? []) saida.push({ grupo: 'Fornecedores', titulo: x.titulo, detalhe: x.detalhe, href: usuario.perfil === 'ADMIN' ? `/admin/fornecedores/${x.id}` : `/organizador/marketplace/${x.id}` });
  for (const x of d.agora ?? []) saida.push({ grupo: 'Pra agora', titulo: x.titulo, detalhe: x.detalhe, href: `/organizador/marketplace/${x.fornecedorId ?? x.id}` });
  for (const x of d.eventos ?? []) saida.push({ grupo: 'Eventos', titulo: x.titulo, detalhe: x.detalhe, href: `/organizador/eventos/${x.id}` });
  for (const x of d.pedidos ?? []) saida.push({ grupo: 'Pedidos', titulo: x.titulo, detalhe: x.detalhe, href: `/${pasta}/solicitacoes/${x.id}` });
  for (const x of d.conversas ?? []) saida.push({ grupo: 'Conversas', titulo: x.titulo, detalhe: x.detalhe, href: `/conversas/${x.id}` });
  return saida;
}
