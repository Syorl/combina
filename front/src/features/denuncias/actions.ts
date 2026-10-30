'use server';

import type { EstadoForm } from '@/types/auth';
import { chamarApi } from '@/lib/api';
import { ALVOS_DENUNCIA, MOTIVOS_DENUNCIA, ehUuid } from '@/lib/formatar';
import { exigirUsuario, texto, textoOuUndefined } from '@/lib/servidor';

/** Denuncia um perfil de fornecedor, uma avaliação ou uma mensagem de chat. O dono do alvo nunca vem do cliente. */
export async function denunciar(alvo: string, alvoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  const motivo = texto(dados, 'motivo');
  if (!(alvo in ALVOS_DENUNCIA) || !ehUuid(alvoId)) return { erro: 'Não foi possível identificar o item denunciado.' };
  if (!(motivo in MOTIVOS_DENUNCIA)) return { erro: 'Escolha o motivo da denúncia.' };

  const r = await chamarApi('/denuncias', {
    metodo: 'POST',
    corpo: { alvo, alvoId, motivo, descricao: textoOuUndefined(dados, 'descricao') },
  });
  if (r.ok) return { mensagem: 'Denúncia enviada. Nossa equipe vai analisar. Obrigado!' };
  if (r.status === 409) return { erro: 'Você já tem uma denúncia em análise para este item.' };
  if (r.status === 429) return { erro: 'Você atingiu o limite de denúncias por dia. Tente de novo amanhã.' };
  if (r.status === 404) return { erro: 'Este item não está mais disponível para denúncia.' };
  return { erro: r.erro };
}
