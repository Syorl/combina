'use client';

import { useActionState, useState } from 'react';
import { Alerta } from '@/components/ui/campos';
import type { EstadoForm } from '@/types/auth';
import { decidirDenuncia } from './actions';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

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
    <form action={executar} className="flex flex-col gap-3 rounded-md border border-slate-300 bg-slate-50 p-3">
      <Alerta erro={estado.erro} />
      <div className="flex flex-col gap-1">
        <label htmlFor={`acao-${denunciaId}`} className="text-sm font-medium">Ação</label>
        <select
          id={`acao-${denunciaId}`}
          name="acao"
          value={acao}
          onChange={(e) => { setAcao(e.target.value); setConfirmando(false); }}
          required
          className={`rounded-md border border-slate-400 bg-white px-3 py-2 ${foco}`}
        >
          <option value="" disabled>Escolha a ação</option>
          {acoes.map((a) => <option key={a} value={a}>{ROTULOS[a]}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`decisao-${denunciaId}`} className="text-sm font-medium">Decisão (obrigatória, fica registrada)</label>
        <textarea
          id={`decisao-${denunciaId}`}
          name="decisao"
          value={decisao}
          onChange={(e) => { setDecisao(e.target.value); setConfirmando(false); }}
          required
          minLength={3}
          maxLength={1000}
          rows={3}
          className={`rounded-md border border-slate-400 px-3 py-2 ${foco}`}
        />
      </div>
      {confirmando ? (
        <div role="alertdialog" aria-label="Confirmar decisão" className="flex flex-col gap-2 rounded-md border border-amber-400 bg-amber-50 p-3">
          <p className="text-sm">Confirmar: <strong>{ROTULOS[acao]}</strong>? A decisão fecha todas as denúncias abertas deste alvo e fica na auditoria.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pendente} className={`rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60 ${foco}`}>
              {pendente ? 'Aguarde...' : 'Confirmar decisão'}
            </button>
            <button type="button" onClick={() => setConfirmando(false)} className={`rounded-md border border-slate-500 px-4 py-2 text-sm font-medium ${foco}`}>Voltar</button>
          </div>
        </div>
      ) : (
        <div>
          <button type="button" disabled={!valido} onClick={() => setConfirmando(true)} className={`rounded-md bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-60 ${foco}`}>
            Decidir
          </button>
        </div>
      )}
    </form>
  );
}
