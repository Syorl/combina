'use client';

import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import type { EstadoForm } from '@/types/auth';
import { Alerta, classeCampo } from '@/components/ui/campos';
import { classeBotao, classeBotaoSecundario } from '@/components/ui/blocos';
import { Folha } from '@/components/ui/folha';
import { toast } from '@/components/ui/toasts';
import { salvarConfiguracoes } from './actions-gestao';
import { CAMPOS_CONFIGURACAO, type CampoConfiguracao, type Configuracoes } from './tipos-gestao';

const texto = (c: CampoConfiguracao, n: number) => `${String(n).replace('.', ',')} ${c.unidade}`;

/** Valida na hora; devolve a mensagem de erro ou null. */
function validar(c: CampoConfiguracao, bruto: string): string | null {
  if (bruto.trim() === '') return 'Informe um valor.';
  const n = Number(bruto.replace(',', '.'));
  if (!Number.isFinite(n)) return 'Informe um número.';
  if (!c.decimal && !Number.isInteger(n)) return 'Use um número inteiro.';
  if (n < c.min || n > c.max) return `Use um valor entre ${c.min} e ${c.max}.`;
  return null;
}

export function FormConfiguracoes({ atuais }: { atuais: Configuracoes }) {
  const [estado, executar, pendente] = useActionState(salvarConfiguracoes, {} as EstadoForm);
  const [valores, setValores] = useState<Record<string, string>>(() => Object.fromEntries(CAMPOS_CONFIGURACAO.map((c) => [c.chave, String(atuais[c.chave])])));
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  const [revisando, setRevisando] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const eraPendente = useRef(false);

  const erros = Object.fromEntries(CAMPOS_CONFIGURACAO.map((c) => [c.chave, validar(c, valores[c.chave] ?? '')]));
  const mudancas = CAMPOS_CONFIGURACAO.filter((c) => !erros[c.chave] && Number(valores[c.chave].replace(',', '.')) !== Number(atuais[c.chave]));
  const invalido = Object.values(erros).some(Boolean);

  useEffect(() => {
    if (eraPendente.current && !pendente) {
      setRevisando(false);
      if (estado.mensagem) toast(estado.mensagem);
    }
    eraPendente.current = pendente;
  }, [pendente, estado]);

  const revisar = (e: React.FormEvent) => {
    e.preventDefault();
    setTocados(Object.fromEntries(CAMPOS_CONFIGURACAO.map((c) => [c.chave, true])));
    if (invalido) return;
    if (mudancas.length === 0) {
      toast('Nenhum valor foi alterado.');
      return;
    }
    setRevisando(true);
  };

  const confirmar = () => {
    if (!form.current) return;
    const dados = new FormData(form.current);
    startTransition(() => executar(dados));
  };

  return (
    <form ref={form} onSubmit={revisar} noValidate className="flex flex-col gap-5">
      <div className="grid gap-4 md:grid-cols-2">
        {CAMPOS_CONFIGURACAO.map((c) => {
          const erro = tocados[c.chave] ? erros[c.chave] : null;
          const mudou = !erros[c.chave] && Number(valores[c.chave].replace(',', '.')) !== Number(atuais[c.chave]);
          return (
            <div key={c.chave} className="flex flex-col gap-1.5 rounded-2xl border border-combina-border-light bg-combina-surface-2 p-4">
              <label htmlFor={c.chave} className="flex items-center justify-between gap-2 text-sm font-bold text-combina-dark">
                {c.rotulo}
                {mudou ? <span className="rounded-full bg-combina-warning-bg px-2 py-0.5 text-[11px] font-bold text-combina-warning-text">Alterado</span> : null}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id={c.chave}
                  name={c.chave}
                  inputMode={c.decimal ? 'decimal' : 'numeric'}
                  value={valores[c.chave]}
                  onChange={(e) => setValores((v) => ({ ...v, [c.chave]: e.target.value }))}
                  onBlur={() => setTocados((t) => ({ ...t, [c.chave]: true }))}
                  aria-invalid={erro ? true : undefined}
                  aria-describedby={`${c.chave}-ajuda`}
                  className={`${classeCampo} max-w-36 tabular-nums ${erro ? 'border-combina-danger-text' : ''}`}
                />
                <span className="text-sm text-combina-text-muted">{c.unidade}</span>
              </div>
              <p id={`${c.chave}-ajuda`} className={`text-[13px] leading-[18px] ${erro ? 'font-semibold text-combina-danger-text' : 'text-combina-text-muted'}`}>
                {erro ?? `${c.ajuda} Faixa: ${c.min} a ${c.max}. Padrão: ${String(c.padrao).replace('.', ',')}.`}
              </p>
            </div>
          );
        })}
      </div>
      <Alerta erro={estado.erro} />
      <div>
        <button type="submit" className={classeBotao}>Revisar alterações</button>
      </div>

      <Folha aberta={revisando} aoFechar={() => setRevisando(false)} titulo="Confirmar alterações">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-combina-dark">Estas regras mudam para o que for criado a partir de agora. Contratações já fechadas não são afetadas. A alteração fica registrada na auditoria.</p>
          <ul className="flex flex-col divide-y divide-combina-border-light rounded-2xl border border-combina-border-light">
            {mudancas.map((c) => (
              <li key={c.chave} className="flex flex-col gap-0.5 px-4 py-3 text-sm">
                <span className="font-bold text-combina-dark">{c.rotulo}</span>
                <span className="text-combina-text-muted">
                  <s>{texto(c, Number(atuais[c.chave]))}</s> <span aria-hidden="true">→</span> <strong className="text-combina-dark">{texto(c, Number(valores[c.chave].replace(',', '.')))}</strong>
                </span>
              </li>
            ))}
          </ul>
          <Alerta erro={estado.erro} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={confirmar} disabled={pendente} className={`${classeBotao} disabled:opacity-60`}>
              {pendente ? 'Salvando...' : 'Confirmar e salvar'}
            </button>
            <button type="button" onClick={() => setRevisando(false)} className={classeBotaoSecundario}>Voltar</button>
          </div>
        </div>
      </Folha>
    </form>
  );
}
