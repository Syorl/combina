'use server';

import { redirect } from 'next/navigation';
import { chamarApi } from '@/lib/api';
import { ehCaminhoRelativoSeguro } from '@/lib/formatar';
import { gravarLocal, limparLocal } from '@/lib/local';

export interface Cidade {
  codigoIbge: number;
  nome: string;
  uf: string;
  capital: boolean;
}

interface CidadeApi extends Cidade {
  latitude: number;
  longitude: number;
  /** Bairro conhecido mais próximo (até 3 km), se houver. */
  bairro?: { id: string; nome: string } | null;
}


/** Autocomplete de cidades (a API exige 3 letras ou mais e ignora acentos). */
export async function buscarCidades(termo: string): Promise<Cidade[]> {
  const busca = termo.trim().slice(0, 80);
  if (busca.length < 3) return [];
  const r = await chamarApi<CidadeApi[]>('/localidades', { query: { busca } });
  return r.ok && r.dados ? r.dados.slice(0, 8).map(({ codigoIbge, nome, uf, capital }) => ({ codigoIbge, nome, uf, capital })) : [];
}

/** Confere no servidor o par código/nome vindo do navegador e devolve o rótulo oficial. */
async function validarCidade(codigo: number, nome: string): Promise<Cidade | null> {
  if (!Number.isInteger(codigo)) return null;
  return (await buscarCidades(nome)).find((c) => c.codigoIbge === codigo) ?? null;
}

function destino(voltar: string | undefined): string {
  return voltar && ehCaminhoRelativoSeguro(voltar) ? voltar : '/painel';
}

export async function escolherCidade(codigo: number, nome: string, voltar?: string): Promise<{ erro: string }> {
  const cidade = await validarCidade(codigo, nome);
  if (!cidade) return { erro: 'Escolha uma cidade da lista.' };
  await gravarLocal(cidade.codigoIbge);
  redirect(destino(voltar));
}

/**
 * Acha a cidade mais próxima da coordenada. A coordenada só viaja até aqui para essa consulta:
 * não é guardada nem registrada; só o código da cidade vai para o cookie.
 */
export async function usarMinhaLocalizacao(lat: number, lng: number, voltar?: string): Promise<{ erro: string }> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { erro: 'Não foi possível ler a sua localização.' };
  const r = await chamarApi<CidadeApi>('/localidades/proxima', { query: { lat: lat.toFixed(2), lng: lng.toFixed(2) } });
  if (!r.ok || !r.dados) {
    return { erro: r.status === 400 || r.status === 404 ? 'Não encontramos uma cidade brasileira perto de você. Escolha a cidade na busca.' : 'Não foi possível descobrir a cidade agora. Escolha na busca.' };
  }
  // O bairro sugerido é o mais próximo já conhecido; a coordenada do GPS não é guardada.
  await gravarLocal(r.dados.codigoIbge, r.dados.bairro ? { id: r.dados.bairro.id, nome: r.dados.bairro.nome } : null);
  redirect(destino(voltar));
}

export async function removerLocal(voltar?: string): Promise<void> {
  await limparLocal();
  redirect(destino(voltar));
}

export interface EnderecoCep {
  codigoIbge: number;
  cidade: string;
  uf: string;
  bairro: string;
}

/** Consulta o CEP na API (ViaCEP). O logradouro vem na resposta mas é descartado aqui: só ajuda a preencher e nunca é enviado nem guardado. */
export async function buscarCep(cep: string): Promise<{ endereco?: EnderecoCep; erro?: string }> {
  const digitos = cep.replace(/\D/g, '');
  if (digitos.length !== 8) return { erro: 'Digite o CEP com 8 números.' };
  const r = await chamarApi<EnderecoCep>(`/localidades/cep/${digitos}`);
  if (r.status === 404) return { erro: 'CEP não encontrado. Confira os números ou escolha a cidade abaixo.' };
  if (!r.ok || !r.dados) return { erro: 'Não foi possível consultar o CEP agora. Escolha a cidade abaixo.' };
  const { codigoIbge, cidade, uf, bairro } = r.dados;
  return { endereco: { codigoIbge, cidade, uf, bairro } };
}

export interface BairroSugerido {
  id: string;
  nome: string;
}

/** Autocomplete de bairros de uma cidade (a API ignora acentos). */
export async function buscarBairros(municipioId: number, termo: string): Promise<BairroSugerido[]> {
  if (!Number.isInteger(municipioId) || municipioId <= 0) return [];
  const busca = termo.trim().slice(0, 80);
  const r = await chamarApi<BairroSugerido[]>('/localidades/bairros', { query: { municipioId, ...(busca ? { busca } : {}) } });
  return r.ok && r.dados ? r.dados.slice(0, 10).map(({ id, nome }) => ({ id, nome })) : [];
}

/** Acha ou cria o bairro (por nome) na cidade; devolve o id e o nome oficial. */
async function resolverBairro(municipioId: number, nome: string): Promise<BairroSugerido | null> {
  const limpo = nome.trim().slice(0, 120);
  if (!limpo) return null;
  const r = await chamarApi<BairroSugerido>('/localidades/bairros', { metodo: 'POST', corpo: { municipioId, nome: limpo } });
  return r.ok && r.dados ? { id: r.dados.id, nome: r.dados.nome } : null;
}

/** Guarda cidade + bairro (opcional) e volta para a tela de origem. */
export async function escolherLocal(codigo: number, nomeCidade: string, bairro: string, voltar?: string): Promise<{ erro: string }> {
  const cidade = await validarCidade(codigo, nomeCidade);
  if (!cidade) return { erro: 'Escolha uma cidade da lista.' };
  const b = bairro.trim() ? await resolverBairro(cidade.codigoIbge, bairro) : null;
  await gravarLocal(cidade.codigoIbge, b);
  redirect(destino(voltar));
}
