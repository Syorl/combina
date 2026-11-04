'use client';

import { Icone } from '@/components/ui/icones';
import { useState, useTransition } from 'react';
import { toast } from '@/components/ui/toasts';
import { salvarPreferencias, type PreferenciaNotificacao } from './acoes';

const ROTULOS: Record<string, string> = {
  SOLICITACAO_RECEBIDA: 'Novo pedido de orçamento',
  SOLICITACAO_RECUSADA: 'Pedido recusado',
  SOLICITACAO_CANCELADA: 'Pedido cancelado',
  PROPOSTA_RECEBIDA: 'Proposta recebida',
  PROPOSTA_ACEITA: 'Proposta aceita',
  PROPOSTA_RECUSADA: 'Proposta recusada',
  CONTRATACAO_CANCELADA: 'Contratação cancelada',
  FORNECEDOR_APROVADO: 'Loja aprovada',
  FORNECEDOR_REJEITADO: 'Loja rejeitada',
  FORNECEDOR_SUSPENSO: 'Loja suspensa',
  MENSAGEM_RECEBIDA: 'Mensagem no chat',
  CONVITE_EQUIPE: 'Convite para equipe',
  PRE_RESERVA_EXPIRADA: 'Pré-reserva expirada',
  SINAL_PAGO: 'Sinal pago',
  SALDO_A_VENCER: 'Saldo perto de vencer',
  SALDO_PAGO: 'Saldo pago',
  REPASSE_LIBERADO: 'Repasse liberado',
  CREDITO_RECEBIDO: 'Crédito recebido',
  AVALIACOES_REVELADAS: 'Avaliações reveladas',
  AVALIACAO_RECEBIDA: 'Avaliação recebida',
  AVALIACAO_RESPONDIDA: 'Resposta a uma avaliação',
  MUDANCA_DATA_SOLICITADA: 'Pedido de mudança de data',
  MUDANCA_DATA_RESPONDIDA: 'Resposta sobre mudança de data',
  MUDANCA_DATA_CONFIRMADA: 'Mudança de data confirmada',
  OCORRENCIA_ABERTA: 'Ocorrência aberta',
  OCORRENCIA_RESPONDIDA: 'Ocorrência respondida',
  OCORRENCIA_DECIDIDA: 'Ocorrência decidida',
  VERIFICACAO_APROVADA: 'Selo Verificado aprovado',
  VERIFICACAO_REJEITADA: 'Selo Verificado rejeitado',
};

const GRUPOS: Array<[string, string[]]> = [
  ['Pedidos e propostas', ['SOLICITACAO_RECEBIDA', 'SOLICITACAO_RECUSADA', 'SOLICITACAO_CANCELADA', 'PROPOSTA_RECEBIDA', 'PROPOSTA_ACEITA', 'PROPOSTA_RECUSADA', 'MENSAGEM_RECEBIDA', 'CONVITE_EQUIPE']],
  ['Contratações e pagamentos', ['CONTRATACAO_CANCELADA', 'PRE_RESERVA_EXPIRADA', 'SINAL_PAGO', 'SALDO_A_VENCER', 'SALDO_PAGO', 'REPASSE_LIBERADO', 'CREDITO_RECEBIDO']],
  ['Data e ocorrências', ['MUDANCA_DATA_SOLICITADA', 'MUDANCA_DATA_RESPONDIDA', 'MUDANCA_DATA_CONFIRMADA', 'OCORRENCIA_ABERTA', 'OCORRENCIA_RESPONDIDA', 'OCORRENCIA_DECIDIDA']],
  ['Avaliações e loja', ['AVALIACOES_REVELADAS', 'AVALIACAO_RECEBIDA', 'AVALIACAO_RESPONDIDA', 'FORNECEDOR_APROVADO', 'FORNECEDOR_REJEITADO', 'FORNECEDOR_SUSPENSO', 'VERIFICACAO_APROVADA', 'VERIFICACAO_REJEITADA']],
];

/** Interruptor acessível (checkbox com papel de switch) em formato de pílula. */
function Interruptor({ rotulo, marcado, desabilitado, aoMudar }: { rotulo: string; marcado: boolean; desabilitado?: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <label className={`relative inline-flex h-11 w-14 items-center ${desabilitado ? 'opacity-60' : 'cursor-pointer'}`}>
      <input type="checkbox" role="switch" checked={marcado} disabled={desabilitado} onChange={(e) => aoMudar(e.target.checked)} className="peer sr-only" aria-label={rotulo} />
      <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 rounded-full bg-combina-border-focus transition-colors peer-checked:bg-combina-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-combina-primary" />
      <span aria-hidden="true" className="absolute left-1 top-1/2 size-5 -translate-y-1/2 rounded-full bg-white shadow-card transition-transform peer-checked:translate-x-7" />
    </label>
  );
}

export function FormNotificacoes({ inicial }: { inicial: PreferenciaNotificacao[] }) {
  const [prefs, setPrefs] = useState(inicial);
  const [original, setOriginal] = useState(inicial);
  const [pendente, iniciar] = useTransition();
  const mudou = JSON.stringify(prefs) !== JSON.stringify(original);
  const por = new Map(prefs.map((p) => [p.tipo, p]));
  const altera = (tipo: string, campo: 'plataforma' | 'email', v: boolean) => setPrefs((a) => a.map((p) => (p.tipo === tipo ? { ...p, [campo]: v } : p)));

  function salvar() {
    iniciar(async () => {
      const r = await salvarPreferencias(prefs.map(({ tipo, plataforma, email }) => ({ tipo, plataforma, email })));
      if (r.ok) {
        const anterior = original;
        setOriginal(prefs);
        toast('Preferências salvas.', { acao: { rotulo: 'Desfazer', aoClicar: () => { setPrefs(anterior); setOriginal(anterior); void salvarPreferencias(anterior.map(({ tipo, plataforma, email }) => ({ tipo, plataforma, email }))); } } });
      } else toast(r.erro ?? 'Não foi possível salvar.', { tipo: 'erro' });
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {GRUPOS.map(([titulo, tipos]) => (
        <section key={titulo} aria-label={titulo} className="flex flex-col gap-1">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-combina-text-muted">{titulo}</h3>
          <div className="flex items-center justify-end gap-3 pr-1 text-[11px] font-bold uppercase text-combina-text-muted">
            <span className="w-14 text-center">No app</span>
            <span className="w-14 text-center">E-mail</span>
          </div>
          <ul>
            {tipos.filter((t) => por.has(t)).map((t) => {
              const p = por.get(t) as PreferenciaNotificacao;
              return (
                <li key={t} className="flex items-center justify-between gap-3 border-b border-combina-border-light py-1">
                  <span className="text-sm font-semibold">
                    {ROTULOS[t] ?? t}
                    {p.obrigatorio ? <span className="ml-2 text-xs font-normal text-combina-text-muted">(segurança, sempre ativo)</span> : null}
                  </span>
                  <span className="flex gap-3">
                    <Interruptor rotulo={`${ROTULOS[t] ?? t}: avisar no app`} marcado={p.plataforma} desabilitado={p.obrigatorio} aoMudar={(v) => altera(t, 'plataforma', v)} />
                    <Interruptor rotulo={`${ROTULOS[t] ?? t}: avisar por e-mail`} marcado={p.email} desabilitado={p.obrigatorio} aoMudar={(v) => altera(t, 'email', v)} />
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <div className="sticky bottom-24 flex justify-end md:bottom-4">
        <button type="button" onClick={salvar} disabled={!mudou || pendente} title={!mudou ? 'Mude alguma preferência para salvar' : undefined} className="relative min-h-12 rounded-full bg-combina-primary px-7 font-bold text-white shadow-marca hover:bg-combina-primary-hover disabled:opacity-60">
          {pendente ? 'Salvando...' : <span className="inline-flex items-center gap-2"><Icone nome="check" tamanho={16} /> Salvar preferências</span>}
        </button>
      </div>
    </div>
  );
}
