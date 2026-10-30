'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';

type Visao = 'organizador' | 'fornecedor';

const perfilDe = (visao: Visao) => (visao === 'organizador' ? 'ORGANIZADOR' : 'FORNECEDOR');

export async function cancelarContratacao(visao: Visao, id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario(perfilDe(visao));
  exigirUuid(id);
  const motivo = texto(dados, 'motivo');
  if (motivo.length < 3) return { erro: 'Informe o motivo do cancelamento (mínimo de 3 caracteres).' };
  const r = await enviar(
    `/contratacoes/${id}/cancelar`,
    { metodo: 'POST', corpo: { motivo } },
    'Esta contratação já foi cancelada.',
  );
  if (!r.ok) return r.estado;
  revalidatePath(`/${visao}/contratacoes/${id}`);
  revalidatePath(`/${visao}/contratacoes`);
  return {};
}

export async function avaliarContratacao(visao: Visao, id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario(perfilDe(visao));
  exigirUuid(id);
  const nota = Number(texto(dados, 'nota'));
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) return { erro: 'Escolha uma nota de 1 a 5.' };
  const r = await enviar(
    `/contratacoes/${id}/avaliacoes`,
    { metodo: 'POST', corpo: { nota, comentario: textoOuUndefined(dados, 'comentario') } },
    'Você já avaliou esta contratação.',
  );
  if (!r.ok) return { ...r.estado, campos: { comentario: texto(dados, 'comentario'), nota: String(nota) } };
  revalidatePath(`/${visao}/contratacoes/${id}`);
  return { mensagem: 'Avaliação enviada. Obrigado!' };
}

/**
 * Pagamento simulado do sinal. Só `forma` (e se usa o crédito) vai para a API: os campos do cartão da tela são
 * apenas visuais, não têm `name` e nunca chegam ao servidor.
 */
export async function pagarSinal(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(id);
  const forma = texto(dados, 'forma');
  if (forma !== 'PIX' && forma !== 'CARTAO') return { erro: 'Escolha Pix ou cartão.' };
  const r = await enviar(
    `/contratacoes/${id}/pagar-sinal`,
    { metodo: 'POST', corpo: { forma, usarCredito: dados.get('usarCredito') === 'on' } },
    'A pré-reserva não está mais disponível (já paga ou expirada). Atualize a página.',
  );
  revalidatePath(`/organizador/contratacoes/${id}`);
  if (!r.ok) return r.estado;
  revalidatePath('/organizador/contratacoes');
  return { mensagem: 'Sinal pago. Sua data está confirmada!' };
}

export async function pagarSaldo(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(id);
  const forma = texto(dados, 'forma');
  if (forma !== 'PIX' && forma !== 'CARTAO') return { erro: 'Escolha Pix ou cartão.' };
  const r = await enviar(
    `/contratacoes/${id}/pagar-saldo`,
    { metodo: 'POST', corpo: { forma } },
    'O saldo desta contratação já foi pago ou não pode ser pago agora.',
  );
  if (!r.ok) return r.estado;
  revalidatePath(`/organizador/contratacoes/${id}`);
  revalidatePath('/organizador/contratacoes');
  return { mensagem: 'Saldo pago. Obrigado!' };
}
