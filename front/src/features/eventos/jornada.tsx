import Link from 'next/link';
import { ViewTransition } from 'react';
import { Icone } from '@/components/ui/icones';
import { formatarBRL, formatarData, somarDecimais } from '@/lib/formatar';
import type { Contratacao, DashboardEvento, Evento, Solicitacao, Tarefa } from '@/types/dominio';

const DIA_MS = 24 * 60 * 60 * 1000;

/** Dias inteiros entre hoje e a data do evento (no fuso de São Paulo, comparando só o dia). */
export function diasAte(iso: string): number {
  const dia = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
  const hoje = new Date(`${dia(new Date())}T00:00:00Z`).getTime();
  const alvo = new Date(`${dia(new Date(iso))}T00:00:00Z`).getTime();
  return Math.round((alvo - hoje) / DIA_MS);
}

const rotuloDias = (n: number) => (n === 0 ? 'É hoje!' : n === 1 ? 'Falta 1 dia' : n > 1 ? `Faltam ${n} dias` : n === -1 ? 'Foi ontem' : `Foi há ${-n} dias`);

interface Parte {
  rotulo: string;
  feito: number;
  total: number;
}

/** Anel de progresso (SVG, só stroke-dashoffset animado). O texto de dentro é o que leitores de tela recebem. */
function Anel({ pct }: { pct: number }) {
  const r = 52;
  const circ = 2 * Math.PI * r;
  return (
    <div className="relative size-36 shrink-0" role="img" aria-label={`Progresso geral: ${pct}%`}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="var(--cor-acao)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct / 100)}
          className="anim-anel"
          style={{ ['--circ' as string]: circ }}
        />
      </svg>
      <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold tabular-nums">{pct}%</span>
        <span className="text-[11px] font-semibold text-white/70">pronto</span>
      </div>
    </div>
  );
}

/**
 * Dashboard do evento como jornada: contagem regressiva, anel de progresso (tarefas, fornecedores e pagamentos),
 * linha do tempo do que falta e próximos passos clicáveis. Tudo calculado dos dados reais; partes sem base
 * (ex.: nenhuma tarefa criada) não entram na média e aparecem como "ainda sem itens".
 */
export function JornadaEvento({
  evento,
  tarefas,
  contratacoes,
  solicitacoes,
  dash,
}: {
  evento: Evento;
  tarefas: Tarefa[];
  contratacoes: Contratacao[];
  solicitacoes: Solicitacao[];
  /** Resumo oficial da API (`GET /eventos/:id/dashboard`); quando existe, manda na contagem e nos serviços contratados. */
  dash?: DashboardEvento | null;
}) {
  // Evento criado com "ainda não sei a data" vem com `data` nula: sem contagem, sem marco do dia.
  const temData = Boolean(evento.data);
  const dias = temData ? (dash?.evento.diasRestantes ?? diasAte(evento.data)) : null;
  const vivas = contratacoes.filter((c) => c.status === 'ATIVA' || c.status === 'PRE_RESERVADA');
  const ativas = vivas.filter((c) => c.status === 'ATIVA');
  const emAberto = solicitacoes.filter((s) => s.status === 'PENDENTE' || s.status === 'RESPONDIDA');

  const total = vivas.reduce((acc, c) => acc + Number(c.valor), 0);
  const pagoTexto = somarDecimais(
    ...vivas.flatMap((c) => c.pagamentos.filter((p) => ['SINAL', 'SALDO', 'PAGAMENTO'].includes(p.tipo) && p.status !== 'REEMBOLSADO').map((p) => p.valor)),
  );

  const partes: Parte[] = [
    { rotulo: 'Tarefas', feito: tarefas.filter((t) => t.status === 'CONCLUIDA').length, total: tarefas.length },
    dash && dash.servicos.total > 0
      ? { rotulo: 'Fornecedores contratados', feito: dash.servicos.contratados, total: dash.servicos.total }
      : { rotulo: 'Fornecedores contratados', feito: ativas.length, total: vivas.length + emAberto.length },
    { rotulo: 'Pagamentos', feito: Math.round(Number(pagoTexto) * 100), total: Math.round(total * 100) },
  ];
  const comBase = partes.filter((p) => p.total > 0);
  const pct = comBase.length === 0 ? 0 : Math.round((comBase.reduce((acc, p) => acc + p.feito / p.total, 0) / comBase.length) * 100);

  // Linha do tempo: marcos reais com data, em ordem.
  const marcos: Array<{ quando: Date; texto: string; href?: string; urgente?: boolean }> = [];
  for (const c of vivas) {
    if (c.status === 'PRE_RESERVADA' && c.preReservaExpiraEm) {
      marcos.push({ quando: new Date(c.preReservaExpiraEm), texto: `Pagar o sinal de ${formatarBRL(c.valorSinal)} (${c.perfilFornecedor.nomeComercial})`, href: `/organizador/contratacoes/${c.id}`, urgente: true });
    } else if (c.status === 'ATIVA' && !c.saldoPagoEm && c.saldoVenceEm) {
      marcos.push({ quando: new Date(c.saldoVenceEm), texto: `Pagar o saldo de ${formatarBRL(c.saldoRestante)} (${c.perfilFornecedor.nomeComercial})`, href: `/organizador/contratacoes/${c.id}` });
    }
  }
  for (const t of tarefas.filter((t) => t.status !== 'CONCLUIDA' && t.prazo)) {
    marcos.push({ quando: new Date(t.prazo as string), texto: `Tarefa: ${t.titulo}`, href: `/organizador/eventos/${evento.id}/tarefas` });
  }
  if (temData) marcos.push({ quando: new Date(evento.data), texto: `Dia do evento: ${evento.nome}` });
  marcos.sort((a, b) => a.quando.getTime() - b.quando.getTime());

  // Próximos passos: o que o organizador pode fazer agora.
  const passos: Array<{ texto: string; href: string }> = [];
  for (const c of vivas.filter((c) => c.status === 'PRE_RESERVADA')) {
    const pr = dash?.preReservasAtivas.find((p) => p.contratacaoId === c.id);
    const resta = pr?.minutosRestantes != null ? ` (resta ${Math.floor(pr.minutosRestantes / 60)} h)` : '';
    passos.push({ texto: `Pague o sinal para confirmar ${c.perfilFornecedor.nomeComercial}${resta}`, href: `/organizador/contratacoes/${c.id}` });
  }
  for (const s of emAberto.filter((s) => s.propostas.some((p) => p.status === 'ENVIADA'))) passos.push({ texto: `Compare a proposta de ${s.perfilFornecedor?.nomeComercial ?? 'um fornecedor'}`, href: `/organizador/solicitacoes/${s.id}` });
  if (tarefas.length === 0) passos.push({ texto: 'Crie as primeiras tarefas do evento', href: `/organizador/eventos/${evento.id}/tarefas` });
  if (vivas.length === 0 && emAberto.length === 0) passos.push({ texto: 'Busque fornecedores e peça orçamentos', href: '/organizador/marketplace' });

  return (
    <section aria-label="Jornada do evento" className="flex flex-col gap-4">
      <ViewTransition name={`evento-${evento.id}`} share="morph" default="none">
        <div className="flex flex-col gap-5 rounded-3xl bg-combina-dark p-5 text-white shadow-marca md:flex-row md:items-center md:p-8">
          <Anel pct={pct} />
          <div className="flex flex-1 flex-col gap-3">
            <div>
              <p className="text-4xl font-bold leading-10 tracking-[-0.8px] md:text-5xl md:leading-[3.25rem]">{dias === null ? 'Data a definir' : rotuloDias(dias)}</p>
              <p className="text-sm text-white/70">{temData ? `${formatarData(evento.data)} · ` : ''}{evento.cidade}/{evento.uf}</p>
            </div>
            {dash ? (
              <p className="text-xs text-white/70">
                Orçamento: previsto {formatarBRL(dash.orcamento.totalPrevisto)} · contratado {formatarBRL(dash.orcamento.contratado)} · pago {formatarBRL(dash.orcamento.pago)} · livre {formatarBRL(dash.orcamento.livre)}
              </p>
            ) : null}
            <ul className="flex flex-col gap-2">
              {partes.map((p) => (
                <li key={p.rotulo} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{p.rotulo}</span>
                    <span className="text-white/70">{p.total === 0 ? 'ainda sem itens' : p.rotulo === 'Pagamentos' ? `${formatarBRL(pagoTexto)} de ${formatarBRL(String(total.toFixed(2)))}` : `${p.feito} de ${p.total}`}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                    <div className="h-full rounded-full bg-combina-primary" style={{ width: `${p.total === 0 ? 0 : Math.round((p.feito / p.total) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </ViewTransition>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        <section aria-label="Próximos passos" className="flex flex-col gap-3 rounded-2xl bg-combina-surface p-5 shadow-card">
          <h2 className="font-display text-xl font-bold tracking-[-0.3px]">Próximos passos</h2>
          {passos.length === 0 ? (
            <p className="text-sm text-combina-text-muted">Tudo em dia por aqui. Acompanhe as tarefas e a linha do tempo.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {passos.map((p) => (
                <li key={p.href + p.texto}>
                  <Link href={p.href} className="comprime flex min-h-12 items-center justify-between gap-3 rounded-xl bg-combina-background px-4 py-3 text-sm font-bold transition-shadow hover:bg-combina-primary-light hover:shadow-marca">
                    <span>{p.texto}</span>
                    <Icone nome="seta" tamanho={16} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Linha do tempo" className="flex flex-col gap-3 rounded-2xl bg-combina-surface p-5 shadow-card">
          <h2 className="font-display text-xl font-bold tracking-[-0.3px]">Linha do tempo</h2>
          <ol className="relative flex flex-col gap-4 border-l-2 border-combina-border-base pl-5">
            {marcos.map((m, i) => (
              <li key={i} className="relative anim-entrar" style={{ ['--i' as string]: i }}>
                <span aria-hidden="true" className={`absolute -left-[27px] top-1 size-3 rounded-full border-2 border-white ${m.urgente ? 'bg-combina-warning-text' : i === marcos.length - 1 && m.texto.startsWith('Dia do evento') ? 'bg-combina-primary' : 'bg-combina-dark'}`} />
                <p className="text-xs font-bold text-combina-text-muted">{formatarData(m.quando.toISOString(), false)}</p>
                {m.href ? <Link href={m.href} className="text-sm font-semibold text-combina-primary-dark underline underline-offset-2">{m.texto}</Link> : <p className="text-sm font-bold">{m.texto}</p>}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </section>
  );
}
