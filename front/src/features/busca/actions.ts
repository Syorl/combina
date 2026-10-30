'use server';

import { chamarApi } from '@/lib/api';
import { CATEGORIAS, formatarData } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type { Contratacao, Evento, FornecedorPublico, Pagina, Solicitacao } from '@/types/dominio';

export interface ResultadoBusca {
  grupo: 'Fornecedores' | 'Eventos' | 'Contratações' | 'Pedidos';
  titulo: string;
  detalhe: string;
  href: string;
}

const contem = (texto: string, termo: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().includes(termo);

/**
 * Busca global do cabeçalho. Cada perfil só pesquisa o que já pode ver: organizador acha fornecedores, eventos e
 * contratações; fornecedor acha pedidos e contratações. Eventos e contratações são filtrados aqui (a API não busca por texto).
 */
export async function buscarGlobal(termoBruto: string): Promise<ResultadoBusca[]> {
  const usuario = await exigirUsuario();
  const termo = termoBruto.trim().slice(0, 80);
  if (termo.length < 2) return [];
  const alvo = termo.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const saida: ResultadoBusca[] = [];

  if (usuario.perfil === 'ORGANIZADOR') {
    const [f, e, c] = await Promise.all([
      chamarApi<Pagina<FornecedorPublico>>('/fornecedores', { query: { busca: termo, porPagina: 5 } }),
      chamarApi<Pagina<Evento>>('/eventos', { query: { porPagina: 50 } }),
      chamarApi<Pagina<Contratacao>>('/contratacoes', { query: { porPagina: 50 } }),
    ]);
    for (const x of f.ok ? (f.dados?.dados ?? []) : []) {
      saida.push({ grupo: 'Fornecedores', titulo: x.nomeComercial, detalhe: `${x.cidade}/${x.uf}${x.servicos[0] ? ` · ${CATEGORIAS[x.servicos[0].categoria]}` : ''}`, href: `/organizador/marketplace/${x.id}` });
    }
    for (const x of (e.ok ? (e.dados?.dados ?? []) : []).filter((v) => contem(v.nome, alvo)).slice(0, 5)) {
      saida.push({ grupo: 'Eventos', titulo: x.nome, detalhe: `${formatarData(x.data, false)} · ${x.cidade}/${x.uf}`, href: `/organizador/eventos/${x.id}` });
    }
    for (const x of (c.ok ? (c.dados?.dados ?? []) : []).filter((v) => contem(v.evento.nome, alvo) || contem(v.perfilFornecedor.nomeComercial, alvo)).slice(0, 5)) {
      saida.push({ grupo: 'Contratações', titulo: `${x.evento.nome} · ${x.perfilFornecedor.nomeComercial}`, detalhe: `${formatarData(x.evento.data, false)}`, href: `/organizador/contratacoes/${x.id}` });
    }
  } else if (usuario.perfil === 'FORNECEDOR') {
    const [s, c] = await Promise.all([
      chamarApi<Pagina<Solicitacao>>('/solicitacoes/recebidas', { query: { porPagina: 50 } }),
      chamarApi<Pagina<Contratacao>>('/contratacoes', { query: { porPagina: 50 } }),
    ]);
    for (const x of (s.ok ? (s.dados?.dados ?? []) : []).filter((v) => contem(v.evento.nome, alvo)).slice(0, 5)) {
      saida.push({ grupo: 'Pedidos', titulo: x.evento.nome, detalhe: formatarData(x.evento.data, false), href: `/fornecedor/solicitacoes/${x.id}` });
    }
    for (const x of (c.ok ? (c.dados?.dados ?? []) : []).filter((v) => contem(v.evento.nome, alvo) || contem(v.evento.organizador.nome, alvo)).slice(0, 5)) {
      saida.push({ grupo: 'Contratações', titulo: `${x.evento.nome} · ${x.evento.organizador.nome}`, detalhe: formatarData(x.evento.data, false), href: `/fornecedor/contratacoes/${x.id}` });
    }
  }
  return saida;
}
