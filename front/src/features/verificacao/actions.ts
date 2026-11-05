'use server';

import { revalidatePath } from 'next/cache';
import { chamarApi } from '@/lib/api';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';
import { cnpjValido } from '@/lib/mascaras';

/** Pedido do selo Verificado (dados da empresa; a API exige 3+ fotos de portfólio com descrição). */
export async function solicitarVerificacao(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  const campos = {
    cnpj: texto(dados, 'cnpj'),
    razaoSocial: texto(dados, 'razaoSocial'),
    telefoneVerificado: texto(dados, 'telefoneVerificado'),
    comprovanteEnderecoDescricao: texto(dados, 'comprovanteEnderecoDescricao'),
  };
  if (campos.cnpj.replace(/\D/g, '').length !== 14) return { erro: 'Informe o CNPJ com 14 números.', campos };
  if (!cnpjValido(campos.cnpj)) return { erro: 'Esse CNPJ não existe: confira os números.', campos };
  if (campos.razaoSocial.length < 3) return { erro: 'Informe a razão social.', campos };
  if (campos.telefoneVerificado.length < 8) return { erro: 'Informe um telefone válido.', campos };
  if (!campos.comprovanteEnderecoDescricao) return { erro: 'Descreva o comprovante de endereço.', campos };
  const r = await enviar('/fornecedores/verificacao', { metodo: 'POST', corpo: campos });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/fornecedor/verificacao');
  return { mensagem: 'Pedido enviado. A equipe vai analisar e você será avisado.' };
}

/** Decisão do admin sobre um pedido de selo (usada na fila unificada). */
export async function decidirVerificacao(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  const status = texto(dados, 'status');
  if (status !== 'APROVADO' && status !== 'REJEITADO') return { erro: 'Escolha aprovar ou rejeitar.' };
  const motivo = textoOuUndefined(dados, 'motivoRejeicao');
  if (status === 'REJEITADO' && !motivo) return { erro: 'Informe o motivo da rejeição.' };
  const r = await enviar(`/admin/verificacoes/${id}/decidir`, { metodo: 'POST', corpo: { status, motivoRejeicao: motivo } }, 'Este pedido já foi decidido.');
  if (!r.ok) return r.estado;
  revalidatePath('/admin/fila');
  revalidatePath('/admin/fornecedores');
  revalidatePath('/painel');
  return { mensagem: status === 'APROVADO' ? 'Selo concedido.' : 'Pedido rejeitado.' };
}

/** Conta uma visualização da loja (a API ignora o próprio dono). Chamada no máximo uma vez por sessão do navegador. */
export async function registrarVisualizacao(fornecedorId: string): Promise<void> {
  exigirUuid(fornecedorId);
  await chamarApi(`/fornecedores/${fornecedorId}/visualizacoes`, { metodo: 'POST' });
}
