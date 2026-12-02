'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import type { EstadoForm } from '@/types/auth';
import { Alerta, iconeDoRotulo } from './campos';
import { Icone, type NomeIcone } from './icones';
import { Folha } from './folha';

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
  /** Ícone do botão; se omitido, vem do verbo do rótulo. */
  icone?: NomeIcone | false;
}

export function AcaoConfirmada({ acao, rotulo, confirmacao, perigo, campoMotivo, icone }: Props) {
  const nomeIcone = icone === false ? null : (icone ?? iconeDoRotulo(rotulo));
  const miolo = <>{nomeIcone ? <Icone nome={nomeIcone} tamanho={16} /> : null}{rotulo}</>;
  const [estado, executar, pendente] = useActionState(acao, {});
  const [aberto, setAberto] = useState(false);
  // Fecha a folha quando a ação termina sem erro (com erro ela fica aberta mostrando a mensagem).
  const eraPendente = useRef(false);
  useEffect(() => {
    if (eraPendente.current && !pendente && !estado.erro) setAberto(false);
    eraPendente.current = pendente;
  }, [pendente, estado.erro]);
  const exigeConfirmar = Boolean(confirmacao || campoMotivo);
  const cor = perigo
    ? 'border border-combina-danger-text/35 bg-combina-surface text-combina-danger-text hover:bg-combina-danger-bg'
    : 'bg-combina-primary text-combina-on-primary hover:bg-combina-primary-hover';

  if (!exigeConfirmar) {
    return (
      <form action={executar} className="flex flex-col gap-2">
        <Alerta erro={estado.erro} />
        <button type="submit" disabled={pendente} className={`inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-[12px] px-5 py-2 font-semibold disabled:opacity-60 ${cor} ${foco}`}>
          {pendente ? 'Aguarde...' : miolo}
        </button>
      </form>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <Alerta erro={estado.erro} />
        <button type="button" onClick={() => setAberto(true)} className={`inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-[12px] px-5 py-2 font-semibold ${cor} ${foco}`}>
          {miolo}
        </button>
      </div>
      {/* Folha no celular, diálogo centrado no computador; foco preso, Esc e arrastar para baixo fecham. */}
      <Folha aberta={aberto} aoFechar={() => setAberto(false)} titulo={rotulo}>
        <form action={executar} className="flex flex-col gap-3">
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
                className={`rounded-[12px] border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base ${foco}`}
              />
            </div>
          ) : null}
          <Alerta erro={estado.erro} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pendente} className={`min-h-12 rounded-[12px] px-5 py-2 font-semibold disabled:opacity-60 ${cor} ${foco}`}>
              {pendente ? 'Aguarde...' : `Confirmar: ${rotulo.toLowerCase()}`}
            </button>
            <button type="button" onClick={() => setAberto(false)} className={`min-h-12 rounded-[12px] border border-combina-border-focus bg-combina-surface px-5 py-2 font-semibold hover:border-combina-primary ${foco}`}>
              Voltar
            </button>
          </div>
        </form>
      </Folha>
    </>
  );
}
