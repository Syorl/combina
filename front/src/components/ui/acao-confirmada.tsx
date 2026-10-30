'use client';

import { useActionState, useState } from 'react';
import type { EstadoForm } from '@/types/auth';
import { Alerta } from './campos';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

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
    ? 'border border-combina-danger-text/40 text-combina-danger-text hover:bg-combina-danger-bg'
    : 'bg-combina-primary text-white hover:bg-combina-primary-hover';

  if (!exigeConfirmar) {
    return (
      <form action={executar} className="flex flex-col gap-2">
        <Alerta erro={estado.erro} />
        <button type="submit" disabled={pendente} className={`rounded-xl px-5 py-2 font-bold disabled:opacity-60 ${cor} ${foco}`}>
          {pendente ? 'Aguarde...' : rotulo}
        </button>
      </form>
    );
  }

  if (!aberto) {
    return (
      <div className="flex flex-col gap-2">
        <Alerta erro={estado.erro} />
        <button type="button" onClick={() => setAberto(true)} className={`rounded-xl px-5 py-2 font-bold ${cor} ${foco}`}>
          {rotulo}
        </button>
      </div>
    );
  }

  return (
    <form action={executar} role="alertdialog" aria-label={rotulo} className="flex flex-col gap-3 rounded-2xl border border-combina-border-base bg-combina-background p-4">
      {confirmacao ? <p className="text-sm text-combina-dark">{confirmacao}</p> : null}
      {campoMotivo ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={`motivo-${campoMotivo.nome}`} className="text-sm font-semibold">{campoMotivo.rotulo}</label>
          <textarea
            id={`motivo-${campoMotivo.nome}`}
            name={campoMotivo.nome}
            required={campoMotivo.obrigatorio}
            maxLength={500}
            minLength={campoMotivo.obrigatorio ? 3 : undefined}
            rows={3}
            className={`rounded-lg border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base ${foco}`}
          />
        </div>
      ) : null}
      <Alerta erro={estado.erro} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pendente} className={`rounded-xl px-5 py-2 font-bold disabled:opacity-60 ${cor} ${foco}`}>
          {pendente ? 'Aguarde...' : `Confirmar: ${rotulo.toLowerCase()}`}
        </button>
        <button type="button" onClick={() => setAberto(false)} className={`rounded-xl border-[1.5px] border-combina-border-focus bg-white px-5 py-2 font-bold ${foco}`}>
          Voltar
        </button>
      </div>
    </form>
  );
}
