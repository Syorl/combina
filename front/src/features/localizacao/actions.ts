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
}

const rotulo = (c: { nome: string; uf: string }) => `${c.nome}, ${c.uf}`;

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
  await gravarLocal(cidade.codigoIbge, rotulo(cidade));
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
  await gravarLocal(r.dados.codigoIbge, rotulo(r.dados));
  redirect(destino(voltar));
}

export async function removerLocal(voltar?: string): Promise<void> {
  await limparLocal();
  redirect(destino(voltar));
}
