'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';
import type { PerfilFornecedor } from '@/types/dominio';
import { chamarApi } from '@/lib/api';

const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Bloqueia um dia (só data de início) ou um intervalo. As datas vão como dia inteiro em UTC, o mesmo critério da API. */
export async function bloquearAgenda(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  const campos = { dataInicio: texto(dados, 'dataInicio'), dataFim: texto(dados, 'dataFim'), motivo: texto(dados, 'motivo') };
  if (!DATA.test(campos.dataInicio)) return { erro: 'Informe o dia a bloquear.', campos };
  if (campos.dataFim && !DATA.test(campos.dataFim)) return { erro: 'Data final inválida.', campos };
  if (campos.dataFim && campos.dataFim < campos.dataInicio) return { erro: 'A data final não pode ser antes da inicial.', campos };
  // Rota nova (f7-01): datas como dia inteiro (coluna DATE na API); os bloqueios de contratação não passam por aqui.
  const r = await enviar('/fornecedores/me/agenda', {
    metodo: 'POST',
    corpo: {
      dataInicio: campos.dataInicio,
      dataFim: campos.dataFim || campos.dataInicio,
      motivo: textoOuUndefined(dados, 'motivo'),
    },
  });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/fornecedor/agenda');
  return { mensagem: campos.dataFim && campos.dataFim !== campos.dataInicio ? 'Período bloqueado.' : 'Dia bloqueado.' };
}

export async function desbloquearAgenda(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  // A API recusa (400) bloqueio vindo de contratação; a interface nem oferece o botão nesse caso.
  const r = await enviar(`/fornecedores/me/agenda/${id}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidatePath('/fornecedor/agenda');
  return { mensagem: 'Data desbloqueada.' };
}

export async function alternarDisponivelHoje(disponivel: boolean, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  const r = await enviar('/fornecedores/agenda/disponivel-hoje', { metodo: 'PATCH', corpo: { disponivelHoje: disponivel } });
  if (!r.ok) return r.estado;
  revalidatePath('/fornecedor/agenda');
  revalidatePath('/painel');
  return {};
}

/** A API só altera a capacidade pelo perfil (PUT), então reenviamos os dados atuais do perfil junto. */
export async function salvarCapacidade(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  const campos = { capacidadePorDia: texto(dados, 'capacidadePorDia') };
  const capacidade = Number(campos.capacidadePorDia);
  if (!Number.isInteger(capacidade) || capacidade < 1 || capacidade > 50) return { erro: 'Informe de 1 a 50 eventos por dia.', campos };
  const atual = await chamarApi<PerfilFornecedor>('/fornecedores/meu-perfil');
  if (!atual.ok || !atual.dados) return { erro: atual.erro ?? 'Não foi possível carregar o seu perfil.', campos };
  const p = atual.dados;
  const r = await enviar('/fornecedores/meu-perfil', {
    metodo: 'PUT',
    corpo: {
      nomeComercial: p.nomeComercial,
      descricao: p.descricao,
      municipioId: p.municipioId,
      raioAtendimentoKm: p.raioAtendimentoKm,
      bairro: p.bairro ?? undefined,
      telefone: p.telefone ?? undefined,
      capacidadePorDia: capacidade,
    },
  });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/fornecedor/agenda');
  return { mensagem: 'Capacidade salva.' };
}
