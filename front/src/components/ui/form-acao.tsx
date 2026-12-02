'use client';

import { usePathname } from 'next/navigation';
import { useActionState, useEffect, useRef, useState } from 'react';
import { limparRascunho, restaurarRascunho, salvarRascunho } from '@/lib/rascunho';
import type { EstadoForm } from '@/types/auth';
import { Alerta, Botao } from './campos';
import { Icone, type NomeIcone } from './icones';
import { useFolha } from './folha';
import { Selecao, type PropsSelecao } from './selecao';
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
  /** Chamado quando a ação responde com sucesso (mensagem). */
  onSucesso?: () => void;
}

/** Formulário ligado a uma Server Action: erro/sucesso, botão com estado de carregando e valores preservados. */
export function FormAcao({ acao, enviar, children, icone, rascunho = true, onSucesso }: Props) {
  const [estado, executar, pendente] = useActionState(acao, {});
  const folha = useFolha();
  const caminho = usePathname();
  const form = useRef<HTMLFormElement>(null);
  const [ok, setOk] = useState(false);
  const chave = rascunho === false ? null : `${caminho}|${enviar}|${typeof rascunho === 'string' ? rascunho : ''}`;
  const [statusSalvamento, setStatusSalvamento] = useState<'ocioso' | 'salvando' | 'salvo'>('ocioso');
  const [horarioSalvo, setHorarioSalvo] = useState<string | null>(null);
  const timerDebounceRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (timerDebounceRef.current) clearTimeout(timerDebounceRef.current);
    };
  }, []);

  // Sucesso aparece como toast (some sozinho) e fecha o popup, se o formulário estiver num; o erro fica na tela.
  useEffect(() => {
    if (!estado.mensagem) return;
    toast(estado.mensagem);
    setOk(true); // eslint-disable-line react-hooks/set-state-in-effect -- marca o sucesso de uma ação já concluída
    const fim = setTimeout(() => setOk(false), 1200);
    if (chave) limparRascunho(chave);
    onSucesso?.();
    folha?.fechar();
    return () => clearTimeout(fim);
  }, [estado]); // eslint-disable-line react-hooks/exhaustive-deps -- reage só a um novo resultado da ação
  // Ao abrir, devolve o que ficou digitado numa visita anterior.
  useEffect(() => {
    if (chave && form.current && restaurarRascunho(chave, form.current)) {
      toast('Recuperamos o que você tinha digitado.');
      const agora = new Date();
      const hhMm = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setHorarioSalvo(hhMm);
      setStatusSalvamento('salvo');
    }
  }, [chave]);

  const aoDigitar = (e: React.FormEvent<HTMLFormElement>) => {
    if (!chave) return;
    setStatusSalvamento('salvando');
    if (timerDebounceRef.current) clearTimeout(timerDebounceRef.current);
    const formEl = e.currentTarget;
    timerDebounceRef.current = setTimeout(() => {
      salvarRascunho(chave, formEl);
      const agora = new Date();
      const hhMm = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setHorarioSalvo(hhMm);
      setStatusSalvamento('salvo');
    }, 1000);
  };

  return (
    <form
      ref={form}
      action={(dados) => {
        if (chave) limparRascunho(chave);
        executar(dados);
      }}
      onInput={chave ? aoDigitar : undefined}
      className="flex flex-col gap-4"
    >
      {chave && (statusSalvamento === 'salvando' || (statusSalvamento === 'salvo' && horarioSalvo)) ? (
        <div aria-live="polite" className="-mb-2 flex items-center justify-end">
          {statusSalvamento === 'salvando' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-combina-primary-light px-2.5 py-0.5 text-xs font-semibold text-combina-primary-dark">
              <span className="size-2 animate-ping rounded-full bg-combina-primary" />
              Salvando...
            </span>
          )}
          {statusSalvamento === 'salvo' && horarioSalvo && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-combina-success-bg px-2.5 py-0.5 text-xs font-semibold text-combina-success-text">
              <Icone nome="check" tamanho={14} />
              Rascunho salvo às {horarioSalvo}
            </span>
          )}
        </div>
      ) : null}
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
  onInput,
  onFocus,
  onBlur,
  defaultValue,
  ...props
}: { id: string; rotulo: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const chave = `combina:areatexto:${id}`;
  const chaveFoco = `combina:areatexto-foco:${id}`;
  const chaveCursor = `combina:areatexto-cursor:${id}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const aoInputNativo = () => {
      try {
        if (el.value) sessionStorage.setItem(chave, el.value);
        else sessionStorage.removeItem(chave);
      } catch {}
    };
    el.addEventListener('input', aoInputNativo);

    try {
      const salvo = sessionStorage.getItem(chave);
      if (salvo !== null && el.value !== salvo) {
        if (el.value === '' || el.value === defaultValue) {
          el.value = salvo;
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }

      if (sessionStorage.getItem(chaveFoco) === '1') {
        el.focus();
        const cur = Number(sessionStorage.getItem(chaveCursor) || 0);
        el.setSelectionRange(cur, cur);
      }
    } catch {
      /* ignora */
    }

    const form = el.form;
    const aoLimpar = () => {
      try {
        sessionStorage.removeItem(chave);
        sessionStorage.removeItem(chaveFoco);
        sessionStorage.removeItem(chaveCursor);
      } catch {
        /* ignora */
      }
    };
    form?.addEventListener('submit', aoLimpar);
    return () => {
      el.removeEventListener('input', aoInputNativo);
      form?.removeEventListener('submit', aoLimpar);
    };
  }, [chave, chaveCursor, chaveFoco, defaultValue]);

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-combina-dark">{rotulo}</label>
      <textarea
        ref={ref}
        id={id}
        name={id}
        rows={4}
        defaultValue={defaultValue}
        className="rounded-[12px] border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base text-combina-dark hover:border-combina-primary/60 focus:border-combina-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary"
        onInput={(e) => {
          try {
            const v = e.currentTarget.value;
            if (v) {
              sessionStorage.setItem(chave, v);
              sessionStorage.setItem(chaveCursor, String(e.currentTarget.selectionStart ?? v.length));
            } else {
              sessionStorage.removeItem(chave);
              sessionStorage.removeItem(chaveCursor);
            }
          } catch {
            /* ignora */
          }
          onInput?.(e);
        }}
        onFocus={(e) => {
          try {
            sessionStorage.setItem(chaveFoco, '1');
            sessionStorage.setItem(chaveCursor, String(e.currentTarget.selectionStart ?? 0));
          } catch {
            /* ignora */
          }
          onFocus?.(e);
        }}
        onBlur={(e) => {
          try {
            sessionStorage.removeItem(chaveFoco);
          } catch {
            /* ignora */
          }
          onBlur?.(e);
        }}
        {...props}
      />
    </div>
  );
}

export function Seletor(props: PropsSelecao) {
  return <Selecao {...props} />;
}
