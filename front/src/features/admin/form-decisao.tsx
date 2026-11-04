'use client';

import { Icone } from '@/components/ui/icones';
import { useActionState, useState } from 'react';
import { Alerta } from '@/components/ui/campos';
import type { EstadoForm } from '@/types/auth';
import { decidirDenuncia } from './actions';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

const ROTULOS: Record<string, string> = {
  OCULTAR: 'Ocultar o conteúdo (denúncia procedente)',
  SUSPENDER_FORNECEDOR: 'Suspender o fornecedor (denúncia procedente)',
  ARQUIVAR: 'Arquivar (sem ação)',
};

/** Decisão em dois passos: escolhe a ação e escreve a decisão; depois confirma o que será feito. */
export function FormDecisao({ denunciaId, alvo }: { denunciaId: string; alvo: 'PERFIL_FORNECEDOR' | 'AVALIACAO' | 'MENSAGEM' }) {
  const [estado, executar, pendente] = useActionState((anterior: EstadoForm, dados: FormData) => decidirDenuncia(denunciaId, anterior, dados), {});
  const [acao, setAcao] = useState('');
  const [decisao, setDecisao] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const acoes = alvo === 'PERFIL_FORNECEDOR' ? ['SUSPENDER_FORNECEDOR', 'ARQUIVAR'] : ['OCULTAR', 'ARQUIVAR'];
  const valido = acao !== '' && decisao.trim().length >= 3;

  return (
    <form action={executar} className="flex flex-col gap-3 rounded-xl border border-combina-border-base bg-combina-background p-3">
      <Alerta erro={estado.erro} />
      <div className="flex flex-col gap-1">
        <label htmlFor={`acao-${denunciaId}`} className="text-sm font-semibold">Ação</label>
        <select
          id={`acao-${denunciaId}`}
          name="acao"
          value={acao}
          onChange={(e) => { setAcao(e.target.value); setConfirmando(false); }}
          required
          className={`rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base ${foco}`}
        >
          <option value="" disabled>Escolha a ação</option>
          {acoes.map((a) => <option key={a} value={a}>{ROTULOS[a]}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`decisao-${denunciaId}`} className="text-sm font-semibold">Decisão (obrigatória, fica registrada)</label>
        <textarea
          id={`decisao-${denunciaId}`}
          name="decisao"
          value={decisao}
          onChange={(e) => { setDecisao(e.target.value); setConfirmando(false); }}
          required
          minLength={3}
          maxLength={1000}
          rows={3}
          className={`rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base ${foco}`}
        />
      </div>
      {confirmando ? (
        <div role="alertdialog" aria-label="Confirmar decisão" className="flex flex-col gap-2 rounded-xl border border-combina-warning-text/40 bg-combina-warning-bg p-3">
          <p className="text-sm">Confirmar: <strong>{ROTULOS[acao]}</strong>? A decisão fecha todas as denúncias abertas deste alvo e fica na auditoria.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pendente} className={`rounded-xl bg-combina-danger-text px-5 py-2 text-sm font-bold text-white hover:bg-combina-danger-dark disabled:opacity-60 ${foco}`}>
              {pendente ? 'Aguarde...' : 'Confirmar decisão'}
            </button>
            <button type="button" onClick={() => setConfirmando(false)} className={`rounded-xl border-[1.5px] border-combina-border-focus bg-white px-5 py-2 text-sm font-bold ${foco}`}>Voltar</button>
          </div>
        </div>
      ) : (
        <div>
          <button type="button" disabled={!valido} onClick={() => setConfirmando(true)} className={`inline-flex items-center gap-2 rounded-xl bg-combina-primary px-5 py-2 text-sm font-bold text-white hover:bg-combina-primary-hover disabled:opacity-60 ${foco}`}>
            <Icone nome="check" tamanho={16} /> Decidir
          </button>
        </div>
      )}
    </form>
  );
}
