'use client';

import { CartaoFidelidadeAgora } from '@/features/cupons/cartao-fidelidade';
import { AnimatePresence, m } from 'motion/react';
import Link from 'next/link';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { Celebracao } from '@/components/ui/celebracao';
import { Icone } from '@/components/ui/icones';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { MOLA } from '@/components/ui/movimento';
import { toast } from '@/components/ui/toasts';
import { formatarBRL } from '@/lib/formatar';
import { vibrar } from '@/lib/vibrar';
import type { PedidoAgora, StatusPedidoAgora } from '@/types/agora-cliente';
import { avaliarItens, avaliarPedido, cancelarPedido, lerPedido } from './actions';
import { useAgoraAoVivo } from './ao-vivo';
import { Anel, horaCurta, mmss, useAgora } from './pecas';
import { ETIQUETAS_CLIENTE, FINAIS, MODOS_AGORA, STATUS_PEDIDO_AGORA } from './rotulos';

const DEZ_MIN = 10 * 60_000;

function etapas(p: PedidoAgora): Array<{ status: StatusPedidoAgora; titulo: string; texto: string; emoji: string }> {
  const fim = p.modo === 'ENTREGA' ? { status: 'A_CAMINHO' as const, titulo: 'A caminho', texto: 'Saiu para entrega.', emoji: '🛵' } : { status: 'PRONTO' as const, titulo: p.modo === 'RESERVA' ? 'Mesa pronta' : 'Pronto para retirar', texto: p.modo === 'RESERVA' ? 'Sua mesa está esperando.' : 'Pode buscar.', emoji: p.modo === 'RESERVA' ? '🪑' : '🛍️' };
  return [
    { status: 'ACEITO', titulo: 'Aceito', texto: 'O fornecedor topou o pedido.', emoji: '🤝' },
    { status: 'PREPARANDO', titulo: 'Preparando', texto: 'Mão na massa.', emoji: '👩‍🍳' },
    fim,
    { status: 'CONCLUIDO', titulo: 'Concluído', texto: 'Tudo certo. Bom proveito!', emoji: '🎉' },
  ];
}

const ORDEM: StatusPedidoAgora[] = ['AGUARDANDO', 'ACEITO', 'PREPARANDO', 'A_CAMINHO', 'PRONTO', 'CONCLUIDO'];
const indice = (s: StatusPedidoAgora) => (s === 'A_CAMINHO' || s === 'PRONTO' ? 3 : ORDEM.indexOf(s));

function Aguardando({ p, aoCancelar, cancelando }: { p: PedidoAgora; aoCancelar: () => void; cancelando: boolean }) {
  const agora = useAgora();
  const fim = p.expiraEm ? new Date(p.expiraEm).getTime() : new Date(p.criadoEm).getTime() + DEZ_MIN;
  const resta = agora ? Math.max(0, fim - agora) : DEZ_MIN;
  return (
    <div className="flex flex-col items-center gap-5 py-4 text-center">
      <div className="relative">
        <span aria-hidden="true" className="agora-onda absolute inset-3 rounded-full" />
        <Anel fracao={resta / DEZ_MIN} tamanho={200} espessura={12} urgente={resta < 2 * 60_000}>
          <div className="flex flex-col items-center">
            <span className="text-[40px] font-bold leading-none tabular-nums" aria-hidden="true">
              {agora ? mmss(resta) : '10:00'}
            </span>
            <span className="mt-1 text-xs font-bold text-combina-text-muted">para responder</span>
          </div>
        </Anel>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-xl font-bold">Aguardando o fornecedor</h2>
        <p className="max-w-xs text-sm text-combina-text-muted">{p.fornecedor.nomeComercial} recebeu agora e tem até 10 minutos para aceitar. Você é avisado aqui na hora.</p>
        <p className="sr-only" aria-live="polite">
          {agora ? `Faltam ${Math.ceil(resta / 60_000)} minutos` : ''}
        </p>
      </div>
      <button type="button" onClick={aoCancelar} disabled={cancelando} className="min-h-11 rounded-full px-4 text-sm font-bold text-combina-danger-text hover:bg-combina-danger-bg disabled:opacity-50">
        Cancelar pedido
      </button>
    </div>
  );
}

function LinhaDoTempo({ p }: { p: PedidoAgora }) {
  const atual = indice(p.status);
  const quando = (s: StatusPedidoAgora) => p.historico?.find((h) => h.status === s)?.em;
  return (
    <ol className="relative flex flex-col gap-0 py-2" aria-label="Andamento do pedido">
      {etapas(p).map((e, i) => {
        const n = i + 1;
        const feito = atual >= n;
        const agoraAqui = atual === n && p.status !== 'CONCLUIDO';
        return (
          <li key={e.status} className="relative flex gap-4 pb-6 last:pb-0" aria-current={agoraAqui ? 'step' : undefined}>
            {i < 3 ? (
              <span aria-hidden="true" className="absolute left-[23px] top-12 h-[calc(100%-48px)] w-1 overflow-hidden rounded-full bg-combina-border-light">
                <m.span className="block w-full origin-top bg-combina-primary" initial={false} animate={{ scaleY: atual > n ? 1 : 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} style={{ height: '100%' }} />
              </span>
            ) : null}
            <m.span
              aria-hidden="true"
              initial={false}
              animate={{ scale: agoraAqui ? 1.08 : 1 }}
              transition={MOLA}
              className={`relative grid size-12 shrink-0 place-items-center rounded-full text-xl transition-colors ${feito ? 'bg-combina-primary text-combina-on-primary shadow-marca' : 'bg-combina-background grayscale'}`}
            >
              {agoraAqui ? <span className="agora-onda absolute inset-0 rounded-full" /> : null}
              <span className="relative">{e.emoji}</span>
            </m.span>
            <div className="flex min-w-0 flex-col justify-center pt-1">
              <span className={`text-base font-bold ${feito ? '' : 'text-combina-text-muted'}`}>
                {e.titulo}
                <span className="sr-only">{feito ? ' (feito)' : ' (ainda não)'}</span>
              </span>
              <AnimatePresence initial={false}>
                {feito ? (
                  <m.span initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} transition={MOLA} className="text-sm text-combina-text-muted">
                    {e.texto} {quando(e.status) ? <span className="tabular-nums">· {horaCurta(quando(e.status))}</span> : null}
                  </m.span>
                ) : null}
              </AnimatePresence>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Encerrado({ p }: { p: PedidoAgora }) {
  const titulos: Partial<Record<StatusPedidoAgora, [string, string, string]>> = {
    RECUSADO: ['😕', 'O fornecedor não pôde aceitar', p.motivo ? `Motivo: ${p.motivo}` : 'Acontece. Tem gente aberta perto que pode topar agora.'],
    EXPIRADO: ['⌛', 'Sem resposta em 10 minutos', 'O pedido expirou e nada foi cobrado. Bora tentar outro fornecedor?'],
    CANCELADO: ['🚫', 'Pedido cancelado', p.motivo ? `Motivo: ${p.motivo}` : 'Nada foi cobrado.'],
  };
  const [emoji, titulo, texto] = titulos[p.status] ?? ['', '', ''];
  return (
    <m.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={MOLA} className="flex flex-col items-center gap-3 py-6 text-center">
      <span aria-hidden="true" className="text-6xl">
        {emoji}
      </span>
      <h2 className="font-display text-xl font-bold">{titulo}</h2>
      <p className="max-w-sm text-sm text-combina-text-muted">{texto}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Link href="/agora#abertos" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
          <Icone nome="busca" tamanho={18} /> Tentar outro fornecedor
        </Link>
        <Link href={`/agora/fornecedores/${p.fornecedor.id}`} className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-combina-border-focus px-5 font-bold hover:bg-combina-background">
          Ver o cardápio de novo
        </Link>
      </div>
    </m.div>
  );
}

/* ===== Avaliação de 10 segundos + "E os itens?" ===== */
function Estrelas({ valor, aoMudar, rotulo, tamanho = 'text-4xl' }: { valor: number; aoMudar: (n: number) => void; rotulo: string; tamanho?: string }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <m.button
          key={n}
          type="button"
          role="radio"
          aria-checked={valor === n}
          aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
          onClick={() => {
            vibrar(5);
            aoMudar(n);
          }}
          whileTap={{ scale: 0.85 }}
          animate={{ scale: valor >= n ? [1, 1.25, 1] : 1 }}
          transition={{ duration: 0.25, delay: valor >= n ? (n - 1) * 0.04 : 0 }}
          className={`sem-pilula leading-none ${tamanho} ${valor >= n ? 'text-combina-warning-text drop-shadow' : 'text-combina-border-focus'}`}
        >
          ★
        </m.button>
      ))}
    </div>
  );
}

function AvaliarItens({ p, aoTerminar }: { p: PedidoAgora; aoTerminar: () => void }) {
  const itens = p.itens.filter((i): i is typeof i & { itemId: string } => Boolean(i.itemId));
  const [notas, setNotas] = useState<Record<string, number>>({});
  const [comentarios, setComentarios] = useState<Record<string, string>>({});
  const [pendente, iniciar] = useTransition();
  const enviar = () =>
    iniciar(async () => {
      const r = await avaliarItens(
        p.id,
        Object.entries(notas).map(([alvoId, nota]) => ({ alvoId, nota, comentario: comentarios[alvoId] })),
      );
      if (!r.ok) {
        toast(r.erro, { tipo: 'erro' });
        return;
      }
      toast('Valeu! Sua opinião ajuda quem pede depois.', { tipo: 'sucesso' });
      aoTerminar();
    });
  if (itens.length === 0) return null;
  return (
    <m.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={MOLA} aria-labelledby="titulo-itens" className="flex flex-col gap-4">
      <div>
        <h2 id="titulo-itens" className="font-display text-lg font-bold">
          E os itens?
        </h2>
        <p className="text-sm text-combina-text-muted">Opcional. Avalie só os que quiser.</p>
      </div>
      <ul className="flex flex-col gap-3">
        {itens.map((i) => (
          <li key={i.itemId} className="flex flex-col gap-2 rounded-2xl bg-combina-background p-3">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">{i.nome}</span>
              <Estrelas valor={notas[i.itemId] ?? 0} aoMudar={(n) => setNotas((s) => ({ ...s, [i.itemId]: n }))} rotulo={`Nota para ${i.nome}`} tamanho="text-2xl" />
            </span>
            {notas[i.itemId] ? (
              <input
                value={comentarios[i.itemId] ?? ''}
                onChange={(e) => setComentarios((s) => ({ ...s, [i.itemId]: e.target.value }))}
                maxLength={280}
                aria-label={`Comentário sobre ${i.nome} (opcional)`}
                placeholder="Algo a dizer sobre este item? (opcional)"
                className="rounded-xl border border-combina-border-base bg-combina-surface px-3 py-2 text-sm"
              />
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={enviar} disabled={pendente || Object.keys(notas).length === 0} className="inline-flex min-h-12 items-center rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-50">
          Enviar notas dos itens
        </button>
        <button type="button" onClick={aoTerminar} className="min-h-12 rounded-full px-4 font-bold text-combina-text-muted hover:bg-combina-background">
          Pular
        </button>
      </div>
    </m.section>
  );
}

function Avaliacao({ p, aoAvaliar }: { p: PedidoAgora; aoAvaliar: () => void }) {
  const [nota, setNota] = useState(0);
  const [etiquetas, setEtiquetas] = useState<string[]>([]);
  const [comentario, setComentario] = useState('');
  const [etapa, setEtapa] = useState<'geral' | 'itens' | 'fim'>(p.avaliado ? 'fim' : 'geral');
  const [pendente, iniciar] = useTransition();
  const enviar = () =>
    iniciar(async () => {
      const r = await avaliarPedido(p.id, nota, etiquetas, comentario);
      if (!r.ok) {
        toast(r.erro, { tipo: 'erro' });
        return;
      }
      vibrar(15);
      aoAvaliar();
      setEtapa('itens');
    });
  if (etapa === 'fim') return <p className="rounded-2xl bg-combina-success-bg p-4 text-sm font-bold text-combina-success-text">Avaliação enviada. Ela aparece quando o fornecedor também avaliar (ou em 72 h).</p>;
  if (etapa === 'itens') return <AvaliarItens p={p} aoTerminar={() => setEtapa('fim')} />;
  return (
    <section aria-labelledby="titulo-avaliar" className="flex flex-col items-center gap-4 text-center">
      <div>
        <h2 id="titulo-avaliar" className="font-display text-lg font-bold">
          Avalie {p.fornecedor.nomeComercial}
        </h2>
        <p className="text-sm text-combina-text-muted">Leva 10 segundos — toque nas estrelas e escolha até 3 etiquetas.</p>
      </div>
      <Estrelas valor={nota} aoMudar={setNota} rotulo="Sua nota" />
      <AnimatePresence>
        {nota > 0 ? (
          <m.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} transition={MOLA} className="flex w-full flex-col items-center gap-3 overflow-hidden">
            <div role="group" aria-label="O que se destacou (até 3)" className="flex flex-wrap justify-center gap-2">
              {Object.entries(ETIQUETAS_CLIENTE).map(([k, rot]) => {
                const on = etiquetas.includes(k);
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    disabled={!on && etiquetas.length >= 3}
                    onClick={() => setEtiquetas((e) => (on ? e.filter((x) => x !== k) : [...e, k]))}
                    className={`min-h-10 rounded-full border-[1.5px] px-3.5 text-sm font-bold transition-colors disabled:opacity-40 ${on ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-base hover:border-combina-primary'}`}
                  >
                    {on ? '✓ ' : ''}
                    {rot}
                  </button>
                );
              })}
            </div>
            <input value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={280} aria-label="Comentário (opcional)" placeholder="Quer dizer mais alguma coisa? (opcional)" className="w-full max-w-md rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base" />
            <button type="button" onClick={enviar} disabled={pendente} className="inline-flex min-h-12 items-center rounded-full bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-50">
              Enviar avaliação
            </button>
          </m.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

/* ===== Tela ===== */
export function Acompanhamento({ inicial }: { inicial: PedidoAgora }) {
  const [p, setP] = useState(inicial);
  const [cancelando, iniciarCancelar] = useTransition();

  const reler = useCallback(async () => {
    const novo = await lerPedido(inicial.id);
    if (!novo) return;
    setP((velho) => {
      if (velho.status !== novo.status) vibrar(novo.status === 'CONCLUIDO' ? 25 : 10);
      return novo;
    });
  }, [inicial.id]);

  useAgoraAoVivo('agora:pedido', (a) => {
    const alvo = a.pedidoId ?? a.id;
    if (!alvo || alvo === inicial.id) void reler();
  });

  // Rede de segurança: se o socket cair, relê a cada 5 s enquanto o pedido anda (e na hora que expira).
  const final = FINAIS.includes(p.status);
  useEffect(() => {
    if (final) return;
    const t = setInterval(() => void reler(), 5000);
    return () => clearInterval(t);
  }, [final, reler]);

  const cancelar = () =>
    iniciarCancelar(async () => {
      const r = await cancelarPedido(p.id);
      if (!r.ok) toast(r.erro, { tipo: 'erro' });
      await reler();
    });

  const total = formatarBRL(p.total);

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
      <div className="flex items-start gap-3">
        <LogoFornecedor logoUrl={p.fornecedor.logoUrl} tamanho="size-12" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="truncate font-display font-bold">{p.fornecedor.nomeComercial}</p>
          <p className="text-sm text-combina-text-muted">
            {MODOS_AGORA[p.modo]}, {total}
            {p.horario ? `, para ${horaCurta(p.horario)}` : ''}
          </p>
          {/* O status fica embaixo do nome: no celular a pílula ao lado cortava o texto. */}
          <span role="status" className={`self-start whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${final && p.status !== 'CONCLUIDO' ? 'bg-combina-danger-bg text-combina-danger-text' : p.status === 'CONCLUIDO' ? 'bg-combina-success-bg text-combina-success-text' : 'bg-combina-primary-light text-combina-primary-dark'}`}>
            {STATUS_PEDIDO_AGORA[p.status]}
          </span>
        </div>
      </div>

      <section aria-live="polite" className="rounded-[28px] bg-combina-surface p-5 shadow-card md:p-7">
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={p.status === 'AGUARDANDO' ? 'aguardando' : final && p.status !== 'CONCLUIDO' ? 'encerrado' : 'andamento'} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={MOLA}>
            {p.status === 'AGUARDANDO' ? (
              <Aguardando p={p} aoCancelar={cancelar} cancelando={cancelando} />
            ) : final && p.status !== 'CONCLUIDO' ? (
              <Encerrado p={p} />
            ) : (
              <LinhaDoTempo p={p} />
            )}
          </m.div>
        </AnimatePresence>
      </section>

      {p.status === 'CONCLUIDO' ? (
        <>
          <Celebracao titulo="Pedido concluído" texto="Valeu por pedir pelo Combina Agora." />
          <section className="rounded-[28px] bg-combina-surface p-5 shadow-card md:p-7">
            <Avaliacao p={p} aoAvaliar={() => setP((x) => ({ ...x, avaliado: true }))} />
          </section>
        </>
      ) : null}

      <CartaoFidelidadeAgora perfilFornecedorId={p.fornecedor.id} recarregarEm={p.status} />

      <details className="group rounded-[24px] bg-combina-surface p-5 shadow-card">
        <summary className="flex cursor-pointer list-none items-center justify-between font-bold">
          Itens do pedido
          <Icone nome="seta" tamanho={16} className="rotate-90 transition-transform group-open:-rotate-90" />
        </summary>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {p.itens.map((i, k) => (
            <li key={`${i.itemId}-${k}`} className="flex justify-between gap-3">
              <span>
                <span className="font-bold tabular-nums">{i.quantidade}×</span> {i.nome}
              </span>
              <span className="tabular-nums">{formatarBRL((Number(i.precoUnitario) * i.quantidade).toFixed(2))}</span>
            </li>
          ))}
          {Number(p.taxaEntrega) > 0 ? (
            <li className="flex justify-between text-combina-text-muted">
              <span>Taxa de entrega</span>
              <span className="tabular-nums">{formatarBRL(p.taxaEntrega)}</span>
            </li>
          ) : null}
          {Number(p.desconto) > 0 ? (
            <li className="flex justify-between font-semibold text-combina-success-text">
              <span>Cupom</span>
              <span className="tabular-nums">−{formatarBRL(p.desconto)}</span>
            </li>
          ) : null}
          {Number(p.descontoFidelidade) > 0 ? (
            <li className="flex justify-between font-semibold text-combina-success-text">
              <span>Prêmio do cartão fidelidade</span>
              <span className="tabular-nums">−{formatarBRL(p.descontoFidelidade)}</span>
            </li>
          ) : null}
          <li className="flex justify-between border-t border-combina-border-light pt-2 font-bold">
            <span>Total</span>
            <span className="tabular-nums">{total}</span>
          </li>
        </ul>
      </details>
    </div>
  );
}
