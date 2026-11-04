'use client';

import { usePathname } from 'next/navigation';
import { useActionState, useEffect, useRef, useState } from 'react';
import { limparRascunho, restaurarRascunho, salvarRascunho } from '@/lib/rascunho';
import type { EstadoForm } from '@/types/auth';
import { Alerta, Botao } from './campos';
import type { NomeIcone } from './icones';
import { useFolha } from './folha';
import { toast } from './toasts';

interface Props {
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  enviar: string;
  children: (estado: EstadoForm) => React.ReactNode;
  /** Ícone no botão de enviar; se omitido, vem do verbo do rótulo. */
  icone?: NomeIcone | false;
  /**
   * Rascunho local: `true` (padrão) usa a rota + o rótulo do botão como chave; informe um texto para diferenciar
   * formulários iguais na mesma página (ex.: um por item de lista); `false` desliga.
   */
  rascunho?: boolean | string;
}

/** Formulário ligado a uma Server Action: erro/sucesso, botão com estado de carregando e valores preservados. */
export function FormAcao({ acao, enviar, children, icone, rascunho = true }: Props) {
  const [estado, executar, pendente] = useActionState(acao, {});
  const folha = useFolha();
  const caminho = usePathname();
  const form = useRef<HTMLFormElement>(null);
  const [ok, setOk] = useState(false);
  const chave = rascunho === false ? null : `${caminho}|${enviar}|${typeof rascunho === 'string' ? rascunho : ''}`;
  // Sucesso aparece como toast (some sozinho) e fecha o popup, se o formulário estiver num; o erro fica na tela.
  useEffect(() => {
    if (!estado.mensagem) return;
    toast(estado.mensagem);
    setOk(true); // eslint-disable-line react-hooks/set-state-in-effect -- marca o sucesso de uma ação já concluída
    const fim = setTimeout(() => setOk(false), 1200);
    if (chave) limparRascunho(chave);
    folha?.fechar();
    return () => clearTimeout(fim);
  }, [estado]); // eslint-disable-line react-hooks/exhaustive-deps -- reage só a um novo resultado da ação
  // Ao abrir, devolve o que ficou digitado numa visita anterior.
  useEffect(() => {
    if (chave && form.current && restaurarRascunho(chave, form.current)) toast('Recuperamos o que você tinha digitado.');
  }, [chave]);
  return (
    <form
      ref={form}
      action={(dados) => {
        if (chave) limparRascunho(chave);
        executar(dados);
      }}
      onInput={chave ? (e) => salvarRascunho(chave, e.currentTarget) : undefined}
      className="flex flex-col gap-4"
    >
      <Alerta erro={estado.erro} />
      {children(estado)}
      <div>
        <Botao carregando={pendente} sucesso={ok} icone={icone}>{enviar}</Botao>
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
        className="rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary"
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
        className="rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary"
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
