'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { TIPOS_EVENTO } from '@/lib/formatar';
import { enviar, exigirUsuario, texto } from '@/lib/servidor';
import type { EstadoForm } from '@/types/auth';

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Cria o evento do onboarding (tipo, nome, data ou "sem data", cidade/bairro, convidados) e abre a jornada dele. */
export async function criarPrimeiroEvento(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  const tipo = texto(dados, 'tipoEvento');
  const nome = texto(dados, 'nome');
  const data = texto(dados, 'data');
  const hora = texto(dados, 'hora') || '18:00';
  const semData = texto(dados, 'semData') === '1';
  const municipioId = Number(texto(dados, 'municipioId'));
  const convidados = Number(texto(dados, 'convidadosEstimados'));

  if (!(TIPOS_EVENTO as readonly string[]).includes(tipo)) return { erro: 'Escolha o tipo do evento.' };
  if (!nome || nome.length > 120) return { erro: 'Dê um nome de até 120 caracteres ao evento.' };
  if (!semData && (!DATA.test(data) || !HORA.test(hora))) return { erro: 'Escolha a data do evento ou marque "Ainda não sei a data".' };
  if (!Number.isInteger(municipioId) || municipioId <= 0) return { erro: 'Escolha a cidade do evento na lista.' };

  const r = await enviar('/eventos', {
    metodo: 'POST',
    corpo: {
      nome,
      tipoEvento: tipo,
      ...(semData ? { semData: true } : { data: `${data}T${hora}:00-03:00` }),
      municipioId,
      bairro: texto(dados, 'bairro') || undefined,
      convidadosEstimados: Number.isInteger(convidados) && convidados > 0 ? convidados : undefined,
    },
  });
  if (!r.ok) return r.estado;
  revalidatePath('/organizador/eventos');
  revalidatePath('/painel');
  redirect(`/organizador/eventos/${(r.dados as { id: string }).id}?criado=1`);
}
