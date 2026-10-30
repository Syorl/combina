'use client';

import { useState } from 'react';
import { classeCampo } from '@/components/ui/campos';
import { FormAcao } from '@/components/ui/form-acao';
import { formatarBRL } from '@/lib/formatar';
import type { EstadoForm } from '@/types/auth';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

interface Props {
  acao: Acao;
  /** Valor da parcela (sinal ou saldo), já como string decimal. */
  valor: string;
  enviar: string;
  /** Saldo de crédito do organizador, se houver (só no sinal). */
  credito?: string;
}

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

/**
 * Escolha de Pix ou cartão (pagamento SIMULADO). A parte do cartão é só visual: os campos não têm `name`,
 * então não entram no FormData e nada do cartão sai do navegador; a Server Action recebe apenas `forma`.
 */
export function FormPagamento({ acao, valor, enviar, credito }: Props) {
  const [forma, setForma] = useState<'PIX' | 'CARTAO'>('PIX');
  const semNome = { autoComplete: 'off', spellCheck: false } as const;

  return (
    <FormAcao acao={acao} enviar={enviar}>
      {() => (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">Forma de pagamento ({formatarBRL(valor)})</legend>
            {(['PIX', 'CARTAO'] as const).map((f) => (
              <label key={f} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] px-4 ${forma === f ? 'border-combina-primary bg-combina-primary-light' : 'border-combina-border-focus bg-white'}`}>
                <input type="radio" name="forma" value={f} checked={forma === f} onChange={() => setForma(f)} className="size-4 accent-[var(--color-combina-primary)]" />
                <span className="font-bold">{f === 'PIX' ? 'Pix' : 'Cartão de crédito'}</span>
              </label>
            ))}
          </fieldset>

          {forma === 'PIX' ? (
            <p className="rounded-xl bg-combina-background p-3 text-sm">
              Pix simulado: ao confirmar, o pagamento é registrado na hora. Nenhum valor real é cobrado.
            </p>
          ) : (
            <div className="flex flex-col gap-3 rounded-xl bg-combina-background p-3" aria-label="Dados do cartão (apenas ilustrativo)">
              <p className="text-sm">Tela ilustrativa: estes dados <strong>não são enviados nem guardados</strong>. Pode deixar em branco.</p>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="cartao-numero" className="text-sm font-semibold">Número do cartão</label>
                <input id="cartao-numero" type="text" inputMode="numeric" placeholder="0000 0000 0000 0000" maxLength={19} className={classeCampo} {...semNome} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="cartao-validade" className="text-sm font-semibold">Validade</label>
                  <input id="cartao-validade" type="text" inputMode="numeric" placeholder="MM/AA" maxLength={5} className={classeCampo} {...semNome} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="cartao-codigo" className="text-sm font-semibold">Código</label>
                  <input id="cartao-codigo" type="password" inputMode="numeric" placeholder="123" maxLength={4} className={classeCampo} {...semNome} />
                </div>
              </div>
            </div>
          )}

          {credito && Number(credito) > 0 ? (
            <label className={`flex min-h-11 items-center gap-2 text-sm ${foco}`}>
              <input type="checkbox" name="usarCredito" defaultChecked className="size-4" />
              Usar meu crédito de {formatarBRL(credito)} neste sinal
            </label>
          ) : null}
        </>
      )}
    </FormAcao>
  );
}
