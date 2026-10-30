'use client';

import { useActionState, useState } from 'react';
import type { EstadoForm } from '@/types/auth';
import { Alerta } from './campos';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

interface Props {
  /** Server Action já ligada ao id (ex.: `cancelarEvento.bind(null, id)`). */
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  rotulo: string;
  /** Texto de confirmação; se omitido, executa direto. */
  confirmacao?: string;
  perigo?: boolean;
  /** Campo de texto opcional/obrigatório exibido junto da confirmação (ex.: motivo). */
  campoMotivo?: { nome: string; rotulo: string; obrigatorio?: boolean };
}

export function AcaoConfirmada({ acao, rotulo, confirmacao, perigo, campoMotivo }: Props) {
  const [estado, executar, pendente] = useActionState(acao, {});
  const [aberto, setAberto] = useState(false);
  const exigeConfirmar = Boolean(confirmacao || campoMotivo);
  const cor = perigo
    ? 'border border-red-700 text-red-800 hover:bg-red-50'
    : 'bg-indigo-700 text-white hover:bg-indigo-800';

  if (!exigeConfirmar) {
    return (
      <form action={executar} className="flex flex-col gap-2">
        <Alerta erro={estado.erro} />
        <button type="submit" disabled={pendente} className={`rounded-md px-4 py-2 font-medium disabled:opacity-60 ${cor} ${foco}`}>
          {pendente ? 'Aguarde...' : rotulo}
        </button>
      </form>
    );
  }

  if (!aberto) {
    return (
      <div className="flex flex-col gap-2">
        <Alerta erro={estado.erro} />
        <button type="button" onClick={() => setAberto(true)} className={`rounded-md px-4 py-2 font-medium ${cor} ${foco}`}>
          {rotulo}
        </button>
      </div>
    );
  }

  return (
    <form action={executar} role="alertdialog" aria-label={rotulo} className="flex flex-col gap-3 rounded-md border border-slate-400 bg-slate-50 p-3">
      {confirmacao ? <p className="text-sm text-slate-900">{confirmacao}</p> : null}
      {campoMotivo ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={`motivo-${campoMotivo.nome}`} className="text-sm font-medium">{campoMotivo.rotulo}</label>
          <textarea
            id={`motivo-${campoMotivo.nome}`}
            name={campoMotivo.nome}
            required={campoMotivo.obrigatorio}
            maxLength={500}
            minLength={campoMotivo.obrigatorio ? 3 : undefined}
            rows={3}
            className={`rounded-md border border-slate-400 px-3 py-2 ${foco}`}
          />
        </div>
      ) : null}
      <Alerta erro={estado.erro} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pendente} className={`rounded-md px-4 py-2 font-medium disabled:opacity-60 ${cor} ${foco}`}>
          {pendente ? 'Aguarde...' : `Confirmar: ${rotulo.toLowerCase()}`}
        </button>
        <button type="button" onClick={() => setAberto(false)} className={`rounded-md border border-slate-500 px-4 py-2 font-medium ${foco}`}>
          Voltar
        </button>
      </div>
    </form>
  );
}
