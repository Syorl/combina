'use client';

import { useActionState, useState } from 'react';
import { Alerta } from '@/components/ui/campos';
import { MOTIVOS_DENUNCIA } from '@/lib/formatar';
import type { EstadoForm } from '@/types/auth';
import { denunciar } from './actions';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

interface Props {
  alvo: 'PERFIL_FORNECEDOR' | 'AVALIACAO' | 'MENSAGEM';
  alvoId: string;
  /** Texto do botão que abre o formulário. */
  rotulo?: string;
}

/** Botão "Denunciar" que abre um formulário com motivo e descrição. */
export function BotaoDenunciar({ alvo, alvoId, rotulo = 'Denunciar' }: Props) {
  const [aberto, setAberto] = useState(false);
  const [estado, executar, pendente] = useActionState((anterior: EstadoForm, dados: FormData) => denunciar(alvo, alvoId, anterior, dados), {});
  const id = `denuncia-${alvo}-${alvoId}`;

  if (estado.mensagem) return <p role="status" className="text-sm text-green-800">{estado.mensagem}</p>;

  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className={`text-sm text-slate-700 underline ${foco}`}>
        {rotulo}
      </button>
    );
  }

  return (
    <form action={executar} aria-label="Denunciar" className="flex flex-col gap-3 rounded-md border border-slate-400 bg-slate-50 p-3">
      <Alerta erro={estado.erro} />
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-motivo`} className="text-sm font-medium">Motivo</label>
        <select id={`${id}-motivo`} name="motivo" required defaultValue="" className={`rounded-md border border-slate-400 bg-white px-3 py-2 ${foco}`}>
          <option value="" disabled>Escolha um motivo</option>
          {Object.entries(MOTIVOS_DENUNCIA).map(([valor, texto]) => (
            <option key={valor} value={valor}>{texto}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-descricao`} className="text-sm font-medium">Descrição (opcional)</label>
        <textarea id={`${id}-descricao`} name="descricao" rows={3} maxLength={1000} className={`rounded-md border border-slate-400 px-3 py-2 ${foco}`} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pendente} className={`rounded-md bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-60 ${foco}`}>
          {pendente ? 'Enviando...' : 'Enviar denúncia'}
        </button>
        <button type="button" onClick={() => setAberto(false)} className={`rounded-md border border-slate-500 px-4 py-2 text-sm font-medium ${foco}`}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
