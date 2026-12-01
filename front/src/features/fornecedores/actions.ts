'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EstadoForm } from '@/types/auth';
import { lerValorBRL } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';

export async function salvarPerfil(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  const campos = {
    nomeComercial: texto(dados, 'nomeComercial'),
    descricao: texto(dados, 'descricao'),
    municipioId: texto(dados, 'municipioId'),
    bairro: texto(dados, 'bairro'),
    raioAtendimentoKm: texto(dados, 'raioAtendimentoKm'),
    telefone: texto(dados, 'telefone'),
  };
  const municipioId = Number(campos.municipioId);
  if (!Number.isInteger(municipioId) || municipioId <= 0) return { erro: 'Escolha a cidade-base na lista.', campos };
  const raio = Number(campos.raioAtendimentoKm);
  if (!Number.isInteger(raio) || raio < 1 || raio > 500) return { erro: 'Informe o raio de atendimento entre 1 e 500 km.', campos };
  const r = await enviar('/fornecedores/meu-perfil', {
    metodo: 'PUT',
    corpo: {
      nomeComercial: campos.nomeComercial,
      descricao: campos.descricao,
      municipioId,
      raioAtendimentoKm: raio,
      bairro: textoOuUndefined(dados, 'bairro'),
      telefone: textoOuUndefined(dados, 'telefone'),
    },
  });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/fornecedor/perfil');
  return { mensagem: 'Perfil salvo.' };
}

function lerServico(dados: FormData): { campos: Record<string, string>; erro?: string; corpo?: Record<string, unknown> } {
  const campos = {
    categoria: texto(dados, 'categoria'),
    titulo: texto(dados, 'titulo'),
    descricao: texto(dados, 'descricao'),
    precoBase: texto(dados, 'precoBase'),
  };
  let preco: number | undefined;
  if (campos.precoBase) {
    const valor = lerValorBRL(campos.precoBase);
    if (valor === null) return { campos, erro: 'Informe o preço no formato 1.234,56.' };
    preco = Number(valor);
  }
  return { campos, corpo: { categoria: campos.categoria, titulo: campos.titulo, descricao: campos.descricao, precoBase: preco } };
}

export async function criarServico(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  const { campos, erro, corpo } = lerServico(dados);
  if (erro) return { erro, campos };
  const r = await enviar('/servicos', { metodo: 'POST', corpo });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/fornecedor/servicos');
  redirect('/fornecedor/servicos');
}

export async function atualizarServico(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const { campos, erro, corpo } = lerServico(dados);
  if (erro) return { erro, campos };
  const r = await enviar(`/servicos/${id}`, { metodo: 'PATCH', corpo: { ...corpo, ativo: dados.get('ativo') === 'on' } });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/fornecedor/servicos');
  redirect('/fornecedor/servicos');
}

/** Volta o serviço para ativo (usada pelo "Desfazer" de Desativar). */
export async function reativarServico(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const r = await enviar(`/servicos/${id}`, { metodo: 'PATCH', corpo: { ativo: true } });
  if (!r.ok) return r.estado;
  revalidatePath('/fornecedor/servicos');
  return {};
}

export async function desativarServico(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const r = await enviar(`/servicos/${id}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidatePath('/fornecedor/servicos');
  return {};
}
