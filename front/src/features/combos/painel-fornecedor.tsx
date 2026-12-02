'use client';

import { AnimatePresence, m } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Folha } from '@/components/ui/folha';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { MOLA } from '@/components/ui/movimento';
import { Selecao } from '@/components/ui/selecao';
import { toast } from '@/components/ui/toasts';
import { formatarBRL } from '@/lib/formatar';
import type { ComboDoFornecedor, StatusCombo } from '@/types/dominio';
import { aceitarCombo, buscarParceiros, convidarParaCombo, criarCombo, responderCombo } from './actions';
import { SeloCombo } from './cartao-combo';

export interface ItemProprio {
  valor: string; // "SERVICO:uuid" | "PACOTE:uuid"
  rotulo: string;
}

interface FotoPropria {
  id: string;
  urlMiniatura: string;
  descricaoAlt: string | null;
}

type Parceiro = { id: string; nomeComercial: string; cidade: string; uf: string; logoUrl: string | null };

const STATUS: Record<StatusCombo, [string, string]> = {
  AGUARDANDO: ['Aguardando parceiros', 'bg-combina-warning-bg text-combina-warning-text'],
  ATIVO: ['No ar', 'bg-combina-success-bg text-combina-success-text'],
  PAUSADO: ['Pausado', 'bg-combina-background text-combina-text-muted'],
  ENCERRADO: ['Encerrado', 'bg-combina-background text-combina-text-muted'],
};

/* ===== Busca de parceiros ===== */
function BuscaParceiro({ aoEscolher, excluir, rotulo = 'Buscar loja parceira' }: { aoEscolher: (p: Parceiro) => void; excluir: string[]; rotulo?: string }) {
  const [termo, setTermo] = useState('');
  const [resultado, setResultado] = useState<Parceiro[]>([]);
  useEffect(() => {
    if (termo.trim().length < 2) return;
    const t = setTimeout(async () => setResultado(await buscarParceiros(termo)), 250);
    return () => clearTimeout(t);
  }, [termo]);
  const lista = termo.trim().length < 2 ? [] : resultado.filter((p) => !excluir.includes(p.id));
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        {rotulo}
        <input value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Nome da loja (ex.: bebidas, som)" className="rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base font-normal" />
      </label>
      {lista.length > 0 ? (
        <ul className="flex flex-col gap-1 rounded-2xl border border-combina-border-base bg-combina-surface p-1" aria-label="Lojas encontradas">
          {lista.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  aoEscolher(p);
                  setTermo('');
                  setResultado([]);
                }}
                className="sem-pilula flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-combina-background"
              >
                <LogoFornecedor logoUrl={p.logoUrl} tamanho="size-9" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{p.nomeComercial}</span>
                  <span className="text-xs text-combina-text-muted">
                    {p.cidade}/{p.uf}
                  </span>
                </span>
                <span className="text-sm font-bold text-combina-primary-dark">Convidar</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ===== Criar combo ===== */
function NovoCombo({ itens, fotos, meuId, aoCriar }: { itens: ItemProprio[]; fotos: FotoPropria[]; meuId: string; aoCriar: () => void }) {
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [desconto, setDesconto] = useState(10);
  const [item, setItem] = useState(itens[0]?.valor ?? '');
  const [parceiros, setParceiros] = useState<Parceiro[]>([]);
  const [capa, setCapa] = useState<string | undefined>(undefined);
  const [pendente, iniciar] = useTransition();
  const enviar = () =>
    iniciar(async () => {
      const r = await criarCombo({ nome, descricao, descontoPercentual: desconto, item, parceiros: parceiros.map((p) => p.id), capaFotoId: capa });
      if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
      toast('Combo criado. Agora é com os parceiros: eles aceitam pelo app.', { tipo: 'sucesso' });
      aoCriar();
    });
  if (itens.length === 0) return <p className="text-sm text-combina-text-muted">Cadastre um serviço ou pacote antes de montar um combo.</p>;
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        Nome do combo
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} placeholder="Ex.: Festa completa" className="rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base font-normal" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        Descrição
        <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={600} rows={3} placeholder="O que está incluso e por que vale a pena juntar." className="rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base font-normal" />
      </label>
      <Selecao id="combo-item" rotulo="O que a sua loja coloca no combo" opcoes={itens.map((i) => [i.valor, i.rotulo, i.valor.startsWith('PACOTE') ? 'lista' : 'caixa'] as const)} value={item} aoMudar={setItem} />
      <div className="flex flex-col gap-2">
        <span className="flex items-baseline justify-between text-sm font-bold">
          Desconto do combo
          <output className="font-display text-2xl font-bold tabular-nums text-combina-primary">{desconto}%</output>
        </span>
        <div className="flex items-center gap-2" role="group" aria-label="Desconto do combo">
          <button type="button" onClick={() => setDesconto((d) => Math.max(5, d - 1))} disabled={desconto <= 5} aria-label="Menos desconto" className="grid size-11 place-items-center rounded-full bg-combina-background text-xl font-extrabold disabled:opacity-40">−</button>
          <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-combina-background" aria-hidden="true">
            <m.div className="absolute inset-y-0 left-0 rounded-full bg-combina-primary" animate={{ width: `${((desconto - 5) / 15) * 100}%` }} transition={MOLA} />
          </div>
          <button type="button" onClick={() => setDesconto((d) => Math.min(20, d + 1))} disabled={desconto >= 20} aria-label="Mais desconto" className="grid size-11 place-items-center rounded-full bg-combina-background text-xl font-extrabold disabled:opacity-40">+</button>
        </div>
        <span className="flex justify-between text-xs text-combina-text-muted">
          <span>5%</span>
          <span>20%</span>
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold">Parceiros ({parceiros.length}/2)</span>
        <ul className="flex flex-wrap gap-2">
          {parceiros.map((p) => (
            <li key={p.id} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-combina-primary-light py-1 pl-1 pr-2 text-sm font-bold text-combina-primary-dark">
              <LogoFornecedor logoUrl={p.logoUrl} tamanho="size-8" />
              {p.nomeComercial}
              <button type="button" onClick={() => setParceiros((l) => l.filter((x) => x.id !== p.id))} aria-label={`Tirar ${p.nomeComercial}`} className="grid size-7 place-items-center rounded-full hover:bg-white/60">
                ×
              </button>
            </li>
          ))}
        </ul>
        {parceiros.length < 2 ? <BuscaParceiro excluir={[meuId, ...parceiros.map((p) => p.id)]} aoEscolher={(p) => setParceiros((l) => [...l, p].slice(0, 2))} /> : null}
      </div>
      {fotos.length > 0 ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold">Capa (uma foto do seu portfólio)</span>
          <ul className="carrossel gap-2 pb-1" role="radiogroup" aria-label="Capa do combo">
            {fotos.map((f) => (
              <li key={f.id}>
                <button type="button" role="radio" aria-checked={capa === f.id} aria-label={f.descricaoAlt ?? 'Foto do portfólio'} onClick={() => setCapa(capa === f.id ? undefined : f.id)} className={`sem-pilula block overflow-hidden rounded-2xl border-[3px] ${capa === f.id ? 'border-combina-primary' : 'border-transparent'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- rota própria da API */}
                  <img src={f.urlMiniatura} alt="" className="h-20 w-28 object-cover" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <button type="button" onClick={enviar} disabled={pendente || parceiros.length === 0 || nome.trim().length < 3 || descricao.trim().length < 10} className="inline-flex min-h-12 items-center justify-center rounded-full bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-50">
        Criar combo e convidar
      </button>
    </div>
  );
}

/* ===== Cartão do combo no painel ===== */
function CartaoPainel({ combo, itens, meuId, indice }: { combo: ComboDoFornecedor; itens: ItemProprio[]; meuId: string; indice: number }) {
  const router = useRouter();
  const [escolha, setEscolha] = useState(itens[0]?.valor ?? '');
  const [pendente, iniciar] = useTransition();
  const [confirmando, setConfirmando] = useState(false);
  const [rotulo, cor] = STATUS[combo.status];
  const convite = combo.meuStatus === 'CONVIDADO' && combo.status !== 'ENCERRADO';
  const rodar = (f: () => Promise<{ ok: true } | { ok: false; erro: string }>, msg: string) =>
    iniciar(async () => {
      const r = await f();
      if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
      toast(msg, { tipo: 'sucesso' });
      router.refresh();
    });
  const vagas = 3 - combo.participantes.filter((p) => p.status === 'ACEITO' || p.status === 'CONVIDADO').length;
  return (
    <m.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...MOLA, delay: indice * 0.04 }} className={`flex flex-col gap-4 rounded-[18px] border border-combina-border-base bg-combina-surface p-4 md:p-5 ${convite ? '!border-combina-primary' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <SeloCombo />
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${cor}`}>{rotulo}</span>
            <span className="rounded-full bg-combina-primary px-2.5 py-1 text-[11px] font-extrabold text-combina-on-primary">−{combo.descontoPercentual}%</span>
          </span>
          <h3 className="text-lg font-display font-bold">{combo.nome}</h3>
          <p className="line-clamp-2 text-sm text-combina-text-muted">{combo.descricao}</p>
        </div>
      </div>
      <ol className="flex flex-col gap-2" aria-label="Lojas do combo">
        {combo.participantes.map((p) => (
          <li key={p.fornecedor.id} className="flex items-center gap-3 rounded-2xl bg-combina-background p-2 pr-3">
            <LogoFornecedor logoUrl={p.fornecedor.logoUrl} tamanho="size-10" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">
                {p.fornecedor.nomeComercial}
                {p.criador ? <span className="font-semibold text-combina-text-muted"> · criou</span> : null}
                {p.fornecedor.id === meuId ? <span className="font-semibold text-combina-text-muted"> · você</span> : null}
              </span>
              <span className="block truncate text-xs text-combina-text-muted">{p.item ? `${p.item.titulo}${p.item.preco ? ` · ${formatarBRL(p.item.preco)}` : ''}` : 'Escolhe o item ao aceitar'}</span>
            </span>
            <span className={`shrink-0 text-xs font-extrabold ${p.status === 'ACEITO' ? 'text-combina-success-text' : p.status === 'CONVIDADO' ? 'text-combina-warning-text' : 'text-combina-text-muted'}`}>
              {p.status === 'ACEITO' ? '✓ aceitou' : p.status === 'CONVIDADO' ? 'convidado' : p.status === 'RECUSADO' ? 'recusou' : 'saiu'}
            </span>
          </li>
        ))}
      </ol>
      {combo.totalComDesconto ? (
        <p className="text-sm">
          Total para o cliente: <s className="text-combina-text-muted">{formatarBRL(combo.totalBase)}</s> <strong className="text-base font-extrabold">{formatarBRL(combo.totalComDesconto)}</strong>
        </p>
      ) : null}

      {convite ? (
        <div className="flex flex-col gap-3 rounded-2xl bg-combina-primary-light p-3">
          <p className="text-sm font-bold text-combina-primary-dark">Você foi convidado. Escolha o que a sua loja coloca no combo:</p>
          {itens.length > 0 ? <Selecao id={`aceitar-${combo.id}`} rotulo="Seu item no combo" opcoes={itens.map((i) => [i.valor, i.rotulo] as const)} value={escolha} aoMudar={setEscolha} /> : <p className="text-sm">Cadastre um serviço ou pacote para aceitar.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pendente || !escolha} onClick={() => rodar(() => aceitarCombo(combo.id, escolha), 'Você entrou no combo.')} className="inline-flex min-h-11 items-center rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-50">
              Aceitar e entrar
            </button>
            <button type="button" disabled={pendente} onClick={() => rodar(() => responderCombo(combo.id, 'recusar'), 'Convite recusado.')} className="min-h-11 rounded-full px-4 font-bold text-combina-text-subtle hover:bg-white/60">
              Recusar
            </button>
          </div>
        </div>
      ) : null}

      {combo.meuStatus === 'ACEITO' && combo.status !== 'ENCERRADO' ? (
        <div className="flex flex-col gap-3">
          {combo.souCriador && vagas > 0 && combo.status !== 'ATIVO' ? <BuscaParceiro rotulo="Convidar outra loja" excluir={combo.participantes.map((p) => p.fornecedor.id)} aoEscolher={(p) => rodar(() => convidarParaCombo(combo.id, p.id), `Convite enviado para ${p.nomeComercial}.`)} /> : null}
          <div className="flex flex-wrap gap-2">
            {combo.souCriador ? (
              <button type="button" disabled={pendente} onClick={() => (confirmando ? rodar(() => responderCombo(combo.id, 'encerrar'), 'Combo encerrado.') : setConfirmando(true))} className="min-h-11 rounded-full px-4 text-sm font-bold text-combina-danger-text hover:bg-combina-danger-bg">
                {confirmando ? 'Toque de novo para encerrar (sai do ar para todos)' : 'Encerrar combo'}
              </button>
            ) : (
              <button type="button" disabled={pendente} onClick={() => (confirmando ? rodar(() => responderCombo(combo.id, 'sair'), 'Você saiu do combo.') : setConfirmando(true))} className="min-h-11 rounded-full px-4 text-sm font-bold text-combina-danger-text hover:bg-combina-danger-bg">
                {confirmando ? 'Toque de novo para sair (o combo pausa)' : 'Sair do combo'}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </m.li>
  );
}

export function PainelCombos({ combos, itens, fotos, meuId }: { combos: ComboDoFornecedor[]; itens: ItemProprio[]; fotos: FotoPropria[]; meuId: string }) {
  const router = useRouter();
  const [criando, setCriando] = useState(false);
  const convites = combos.filter((c) => c.meuStatus === 'CONVIDADO' && c.status !== 'ENCERRADO');
  const ativos = combos.filter((c) => c.meuStatus === 'ACEITO');
  const outros = combos.filter((c) => !convites.includes(c) && !ativos.includes(c));
  return (
    <div className="flex flex-col gap-6">
      <section className="combo-hero relative flex flex-col items-start gap-3 overflow-hidden rounded-[28px] p-6 text-white md:flex-row md:items-center md:justify-between md:p-8">
        <div className="relative max-w-xl">
          <h2 className="text-2xl font-display font-bold tracking-[-0.02em] md:text-3xl">Junte forças com outras lojas</h2>
          <p className="mt-1 text-sm text-white/85">Buffet, bebidas e som num pacote só, com desconto de 5% a 20%. O cliente faz um pedido e cada loja manda a própria proposta.</p>
        </div>
        <button type="button" onClick={() => setCriando(true)} className="relative inline-flex min-h-12 shrink-0 items-center rounded-full bg-white px-6 font-bold text-combina-primary-dark shadow-marca">
          Montar um combo
        </button>
      </section>

      <AnimatePresence>
        {convites.length > 0 ? (
          <m.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-3" aria-labelledby="t-convites">
            <h2 id="t-convites" className="text-lg font-display font-bold">
              Convites para você ({convites.length})
            </h2>
            <ul className="grid gap-3 md:grid-cols-2">
              {convites.map((c, i) => (
                <CartaoPainel key={c.id} combo={c} itens={itens} meuId={meuId} indice={i} />
              ))}
            </ul>
          </m.section>
        ) : null}
      </AnimatePresence>

      <section className="flex flex-col gap-3" aria-labelledby="t-meus">
        <h2 id="t-meus" className="text-lg font-display font-bold">
          Seus combos
        </h2>
        {ativos.length === 0 ? (
          <p className="rounded-[22px] border-2 border-dashed border-combina-border-focus p-6 text-center text-sm text-combina-text-muted">Nenhum combo ainda. Que tal chamar a loja de bebidas que você sempre indica?</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {ativos.map((c, i) => (
              <CartaoPainel key={c.id} combo={c} itens={itens} meuId={meuId} indice={i} />
            ))}
          </ul>
        )}
      </section>

      {outros.length > 0 ? (
        <details className="rounded-[18px] border border-combina-border-base bg-combina-surface p-4">
          <summary className="cursor-pointer font-bold">Encerrados, recusados e saídas ({outros.length})</summary>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {outros.map((c, i) => (
              <CartaoPainel key={c.id} combo={c} itens={itens} meuId={meuId} indice={i} />
            ))}
          </ul>
        </details>
      ) : null}

      <Folha aberta={criando} aoFechar={() => setCriando(false)} titulo="Montar um combo">
        <NovoCombo
          itens={itens}
          fotos={fotos}
          meuId={meuId}
          aoCriar={() => {
            setCriando(false);
            router.refresh();
          }}
        />
      </Folha>
    </div>
  );
}
