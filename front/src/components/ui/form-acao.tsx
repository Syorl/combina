'use client';

import { useActionState } from 'react';
import type { EstadoForm } from '@/types/auth';
import { Alerta, Botao } from './campos';

interface Props {
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  enviar: string;
  children: (estado: EstadoForm) => React.ReactNode;
}

/** Formulário ligado a uma Server Action: erro/sucesso, botão com estado de carregando e valores preservados. */
export function FormAcao({ acao, enviar, children }: Props) {
  const [estado, executar, pendente] = useActionState(acao, {});
  return (
    <form action={executar} className="flex flex-col gap-4">
      <Alerta erro={estado.erro} mensagem={estado.mensagem} />
      {children(estado)}
      <div>
        <Botao carregando={pendente}>{enviar}</Botao>
      </div>
    </form>
  );
}

export function AreaTexto({
  id,
  rotulo,
  ...props
}: { id: string; rotulo: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-combina-dark">{rotulo}</label>
      <textarea
        id={id}
        name={id}
        rows={4}
        className="rounded-lg border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary"
        {...props}
      />
    </div>
  );
}

export function Seletor({
  id,
  rotulo,
  opcoes,
  vazio,
  ...props
}: {
  id: string;
  rotulo: string;
  opcoes: Array<[string, string]>;
  vazio?: string;
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-combina-dark">{rotulo}</label>
      <select
        id={id}
        name={id}
        className="rounded-lg border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary"
        {...props}
      >
        {vazio !== undefined ? <option value="">{vazio}</option> : null}
        {opcoes.map(([valor, texto]) => (
          <option key={valor} value={valor}>{texto}</option>
        ))}
      </select>
    </div>
  );
}
