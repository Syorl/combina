'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { CRITERIOS } from '@/types/dominio';
import { ehUuid } from '@/lib/formatar';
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
  const notas: Record<string, number> = {};
  const campos: Record<string, string> = { comentario: texto(dados, 'comentario') };
  for (const c of CRITERIOS) {
    const n = Number(texto(dados, c));
    campos[c] = String(n);
    if (!Number.isInteger(n) || n < 1 || n > 5) return { erro: 'Dê uma nota de 1 a 5 para cada critério.', campos };
    notas[c] = n;
  }
  const r = await enviar(
    `/contratacoes/${id}/avaliacoes`,
    { metodo: 'POST', corpo: { ...notas, comentario: textoOuUndefined(dados, 'comentario') } },
    'Você já avaliou esta contratação.',
  );
  if (!r.ok) return { ...r.estado, campos };

  // Adendo f8-07: Avaliação dos itens (serviços e pacotes)
  const itensParaEnviar: Array<{ alvoId: string; tipo: string; nota: number; comentario?: string }> = [];
  for (const [chave, valor] of dados.entries()) {
    if (chave.startsWith('item_nota_') && valor) {
      const alvoId = chave.replace('item_nota_', '');
      const notaItem = Number(valor);
      if (ehUuid(alvoId) && Number.isInteger(notaItem) && notaItem >= 1 && notaItem <= 5) {
        const tipo = String(dados.get(`item_tipo_${alvoId}`) || 'SERVICO');
        const comentarioItem = (dados.get(`item_comentario_${alvoId}`) as string)?.trim().slice(0, 280);
        itensParaEnviar.push({
          alvoId,
          tipo,
          nota: notaItem,
          comentario: comentarioItem || undefined,
        });
      }
    }
  }

  if (itensParaEnviar.length > 0) {
    try {
      await enviar(`/contratacoes/${id}/avaliar-itens`, {
        metodo: 'POST',
        corpo: { itens: itensParaEnviar },
      });
    } catch {
      // Ignora falha de itens se a API ainda não tiver a rota
    }
  }

  revalidatePath(`/${visao}/contratacoes/${id}`);
  return { mensagem: 'Avaliação enviada. Obrigado!' };
}

/** Avaliação rápida de 1 toque (estrelas + até 3 etiquetas + comentário opcional), mantendo o double-blind de 14 dias. */
export async function avaliarContratacaoRapido(
  visao: Visao,
  id: string,
  nota: number,
  etiquetas: string[],
  comentario?: string,
): Promise<{ ok: boolean; erro?: string; mensagem?: string }> {
  await exigirUsuario(perfilDe(visao));
  exigirUuid(id);
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) {
    return { ok: false, erro: 'Escolha de 1 a 5 estrelas.' };
  }
  const limpas = Array.isArray(etiquetas) ? etiquetas.slice(0, 3) : [];
  const textoLimpo = comentario?.trim();
  const r = await enviar(
    `/contratacoes/${id}/avaliacoes`,
    {
      metodo: 'POST',
      corpo: {
        qualidade: nota,
        pontualidade: nota,
        comunicacao: nota,
        cumpriuProposta: nota,
        custoBeneficio: nota,
        ...(limpas.length > 0 ? { etiquetas: limpas } : {}),
        ...(textoLimpo ? { comentario: textoLimpo } : {}),
      },
    },
    'Você já avaliou esta contratação.',
  );
  if (!r.ok) return { ok: false, erro: r.estado.erro ?? 'Não foi possível enviar a avaliação.' };
  revalidatePath(`/${visao}/contratacoes/${id}`);
  revalidatePath(`/${visao}/contratacoes`);
  return { ok: true, mensagem: 'Avaliação enviada. Obrigado!' };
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

/** Pedido urgente de proposta a vários substitutos de uma vez (após o fornecedor cancelar). */
export async function pedirSubstitutos(contratacaoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(contratacaoId);
  const ids = dados.getAll('fornecedorIds').map(String).filter(ehUuid);
  if (ids.length === 0) return { erro: 'Marque pelo menos um fornecedor.' };
  if (ids.length > 10) return { erro: 'Escolha no máximo 10 fornecedores por vez.' };
  const r = await enviar(`/contratacoes/${contratacaoId}/pedir-substitutos`, { metodo: 'POST', corpo: { fornecedorIds: ids } });
  if (!r.ok) return r.estado;
  return { mensagem: `Pedido urgente enviado a ${ids.length} ${ids.length === 1 ? 'fornecedor' : 'fornecedores'}. Acompanhe as propostas na página do evento.` };
}

/** Aceite eletrônico do contrato pela parte logada (a API registra data, hora, IP anonimizado e navegador). */
export async function aceitarContrato(visao: Visao, id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario(perfilDe(visao));
  exigirUuid(id);
  if (dados.get('concordo') !== 'on') return { erro: 'Marque que você leu e concorda com o contrato.' };
  const r = await enviar(`/contratacoes/${id}/contrato/aceitar`, { metodo: 'POST' }, 'Você já aceitou este contrato.');
  if (!r.ok) return r.estado;
  revalidatePath(`/${visao}/contratacoes/${id}/contrato`);
  revalidatePath(`/${visao}/contratacoes/${id}`);
  return { mensagem: 'Contrato aceito.' };
}

/** Atualização de status no Modo Dia D (check-in de chegada, montagem, conclusão). */
export async function atualizarStatusDiaD(
  visao: Visao,
  id: string,
  etapa: string,
): Promise<{ ok: boolean; erro?: string; etapaAtual?: string }> {
  await exigirUsuario(perfilDe(visao));
  exigirUuid(id);
  const r = await enviar(
    `/contratacoes/${id}/dia-d/status`,
    { metodo: 'POST', corpo: { etapa } },
    'Não foi possível atualizar o status no Modo Dia D.',
  );
  if (!r.ok) return { ok: false, erro: r.estado.erro || 'Falha ao atualizar status.' };
  revalidatePath(`/${visao}/contratacoes/${id}`);
  return { ok: true, etapaAtual: (r.dados as { etapaAtual?: string })?.etapaAtual };
}
