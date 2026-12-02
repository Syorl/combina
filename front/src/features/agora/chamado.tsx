'use client';

import { AnimatePresence, m } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { CampoMoeda } from '@/components/ui/campos-mascarados';
import { CampoHora } from '@/components/ui/campo-hora';
import { CampoNumero } from '@/components/ui/campo-numero';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { MOLA } from '@/components/ui/movimento';
import { toast } from '@/components/ui/toasts';
import { formatarBRL, lerValorBRL, rotuloDistancia } from '@/lib/formatar';
import type { CategoriaAgora, ChamadoAgora, FornecedorAberto } from '@/types/agora-cliente';
import { cancelarChamado, criarChamado, lerChamado } from './actions';
import { useAgoraAoVivo } from './ao-vivo';
import { Anel, mmss, Nota, useAgora } from './pecas';
import { CATEGORIAS_AGORA, LISTA_CATEGORIAS } from './rotulos';
import { AcaoPrincipalFixa } from '@/components/ui/acao-principal-fixa';

export function NovoChamado({ abertos, inicial, bairroId }: { abertos: FornecedorAberto[]; inicial: { descricao?: string; categorias: CategoriaAgora[]; pessoas?: number; horario?: string }; bairroId?: string }) {
  const router = useRouter();
  const [descricao, setDescricao] = useState(inicial.descricao ?? '');
  const [categorias, setCategorias] = useState<CategoriaAgora[]>(inicial.categorias);
  const [pessoas, setPessoas] = useState(inicial.pessoas ? String(inicial.pessoas) : '');
  const [horario, setHorario] = useState(inicial.horario ?? '');
  const [orcamento, setOrcamento] = useState('');
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [pendente, iniciar] = useTransition();

  const alternar = (id: string) => setEscolhidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : e.length >= 8 ? e : [...e, id]));
  const enviar = () => {
    let iso: string | undefined;
    if (/^\d{2}:\d{2}$/.test(horario)) {
      const [h, mi] = horario.split(':').map(Number);
      const d = new Date();
      d.setHours(h, mi, 0, 0);
      if (d.getTime() < Date.now() - 60_000) d.setDate(d.getDate() + 1);
      iso = d.toISOString();
    }
    iniciar(async () => {
      const r = await criarChamado({
        descricao,
        categorias,
        fornecedores: escolhidos,
        pessoas: pessoas ? Number(pessoas) : undefined,
        horario: iso,
        bairroId,
        orcamentoMaximo: orcamento ? (lerValorBRL(orcamento) ?? undefined) : undefined,
      });
      if (!r.ok) {
        toast(r.erro, { tipo: 'erro' });
        return;
      }
      router.push(`/agora/chamados/${r.dados.id}`);
    });
  };
  const pronto = escolhidos.length >= 2 && descricao.trim().length >= 3;

  return (
    <div className="flex flex-col gap-6 pb-24 md:pb-0">
      <section className="flex flex-col gap-4 rounded-[24px] bg-combina-surface p-5 shadow-card">
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          O que você quer
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={300} rows={2} placeholder="Ex.: 3 pizzas grandes e 24 latas, entregues às 21h" className="rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base font-normal" />
        </label>
        <div role="group" aria-label="Categorias" className="flex flex-wrap gap-1.5">
          {LISTA_CATEGORIAS.map((c) => {
            const on = categorias.includes(c);
            return (
              <button key={c} type="button" aria-pressed={on} onClick={() => setCategorias((s) => (on ? s.filter((x) => x !== c) : [...s, c]))} className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-bold ${on ? 'bg-combina-dark text-white' : 'bg-combina-background text-combina-text-subtle'}`}>
                <span aria-hidden="true">{CATEGORIAS_AGORA[c].emoji}</span>
                {CATEGORIAS_AGORA[c].rotulo}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
          <CampoNumero id="chamado-pessoas" rotulo="Pessoas" min={1} max={500} value={pessoas} onChange={setPessoas} />
          <CampoHora id="chamado-horario" rotulo="Para quando" value={horario} onChange={setHorario} limpavel />
          <CampoMoeda id="chamado-orcamento" rotulo="Até quanto (opcional)" onChange={(e: React.ChangeEvent<HTMLInputElement>) => setOrcamento(e.target.value)} />
        </div>
      </section>

      <section aria-labelledby="titulo-escolher" className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="titulo-escolher" className="font-display text-lg font-bold">
              Para quem mandar
            </h2>
            <p className="text-sm text-combina-text-muted">Escolha de 2 a 8. O primeiro que aceitar dentro do orçamento leva.</p>
          </div>
          <span className="rounded-full bg-combina-primary-light px-3 py-1 text-sm font-bold tabular-nums text-combina-primary-dark" aria-live="polite">
            {escolhidos.length}/8
          </span>
        </div>
        {abertos.length < 2 ? <p className="rounded-[22px] bg-combina-surface p-6 text-center text-sm text-combina-text-muted">Precisa de pelo menos 2 fornecedores abertos agora. Tente de novo em instantes.</p> : null}
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-2">
          {abertos.map((f) => {
            const on = escolhidos.includes(f.id);
            return (
              <li key={f.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={!on && escolhidos.length >= 8}
                  onClick={() => alternar(f.id)}
                  className={`sem-pilula flex w-full items-center gap-3 rounded-[20px] border-2 bg-combina-surface p-3 text-left transition-colors disabled:opacity-50 ${on ? 'border-combina-primary' : 'border-transparent shadow-card'}`}
                >
                  <LogoFornecedor logoUrl={f.logoUrl} categoria={f.categoria} tamanho="size-12" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-bold">{f.nomeComercial}</span>
                    <span className="flex items-center gap-2 text-xs text-combina-text-muted">
                      <Nota nota={f.notaMedia} />
                      {f.distanciaKm !== null && f.distanciaKm !== undefined ? rotuloDistancia(f.distanciaKm) : null}
                    </span>
                  </span>
                  <span aria-hidden="true" className={`grid size-7 place-items-center rounded-full border-2 text-sm font-bold ${on ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-focus'}`}>
                    {on ? '✓' : ''}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Ação principal fixa embaixo no celular (acompanha a barra inferior); no computador, no fim do formulário. */}
      <AcaoPrincipalFixa>
        <button type="button" onClick={enviar} disabled={!pronto || pendente} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-50 md:w-auto">
          Mandar para {escolhidos.length || '…'} {escolhidos.length === 1 ? 'fornecedor' : 'fornecedores'}
        </button>
      </AcaoPrincipalFixa>
    </div>
  );
}

export function AcompanharChamado({ inicial }: { inicial: ChamadoAgora }) {
  const [c, setC] = useState(inicial);
  const agora = useAgora();
  const [pendente, iniciar] = useTransition();
  const reler = useCallback(async () => {
    const novo = await lerChamado(inicial.id);
    if (novo) setC(novo);
  }, [inicial.id]);
  useAgoraAoVivo('agora:chamado', (a) => {
    const alvo = a.chamadoId ?? a.id;
    if (!alvo || alvo === inicial.id) void reler();
  });
  const aberto = c.status === 'ABERTO';
  useEffect(() => {
    if (!aberto) return;
    const t = setInterval(() => void reler(), 5000);
    return () => clearInterval(t);
  }, [aberto, reler]);

  const viram = c.convidados.filter((x) => x.visto || x.respondidoEm).length;
  const responderam = c.convidados.filter((x) => x.respondidoEm).length;
  const fim = new Date(c.expiraEm).getTime();
  const resta = agora ? Math.max(0, fim - agora) : 10 * 60_000;
  const vencedor = c.convidados.find((x) => x.vencedor);

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
      <section className="flex flex-col items-center gap-4 rounded-[28px] bg-combina-surface p-6 text-center shadow-card">
        {aberto ? (
          <>
            <Anel fracao={resta / (10 * 60_000)} tamanho={150} espessura={10} urgente={resta < 2 * 60_000}>
              <span className="text-3xl font-bold tabular-nums">{agora ? mmss(resta) : '10:00'}</span>
            </Anel>
            <p className="text-lg font-bold" aria-live="polite">
              {viram} {viram === 1 ? 'viu' : 'viram'} · {responderam} {responderam === 1 ? 'respondeu' : 'responderam'} · faltam {Math.ceil(resta / 60_000)} min
            </p>
            <p className="max-w-sm text-sm text-combina-text-muted">O primeiro que aceitar dentro do orçamento leva. Você vê a resposta aqui na hora.</p>
            <button
              type="button"
              disabled={pendente}
              onClick={() =>
                iniciar(async () => {
                  const r = await cancelarChamado(c.id);
                  if (!r.ok) toast(r.erro, { tipo: 'erro' });
                  await reler();
                })
              }
              className="min-h-11 rounded-full px-4 text-sm font-bold text-combina-danger-text hover:bg-combina-danger-bg"
            >
              Cancelar pedido aberto
            </button>
          </>
        ) : c.status === 'ATENDIDO' ? (
          <m.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={MOLA} className="flex flex-col items-center gap-3">
            <span aria-hidden="true" className="text-6xl">🏆</span>
            <h2 className="font-display text-xl font-bold">{vencedor ? `${vencedor.nomeComercial} levou!` : 'Temos um vencedor!'}</h2>
            {vencedor?.valor ? <p className="text-2xl font-bold">{formatarBRL(vencedor.valor)}</p> : null}
            {c.pedidoId ? (
              <Link href={`/agora/pedidos/${c.pedidoId}`} className="inline-flex min-h-12 items-center rounded-full bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
                Acompanhar o pedido
              </Link>
            ) : null}
          </m.div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <span aria-hidden="true" className="text-6xl">{c.status === 'EXPIRADO' ? '⌛' : '🚫'}</span>
            <h2 className="font-display text-xl font-bold">{c.status === 'EXPIRADO' ? 'Ninguém aceitou a tempo' : 'Pedido aberto cancelado'}</h2>
            <Link href="/agora/chamado" className="inline-flex min-h-12 items-center rounded-full bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
              Tentar de novo
            </Link>
          </div>
        )}
      </section>
      <section aria-label="Fornecedores chamados" className="rounded-[24px] bg-combina-surface p-5 shadow-card">
        <ul className="flex flex-col divide-y divide-combina-border-light">
          <AnimatePresence initial={false}>
            {c.convidados.map((x) => (
              <m.li layout key={x.perfilFornecedorId} transition={MOLA} className="flex items-center justify-between gap-3 py-3">
                <span className="font-bold">{x.nomeComercial}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${x.vencedor ? 'bg-combina-success-bg text-combina-success-text' : x.respondidoEm ? 'bg-combina-info-bg text-combina-info-text' : x.visto ? 'bg-combina-background text-combina-text-subtle' : 'text-combina-text-muted'}`}>
                  {x.vencedor ? `Levou · ${formatarBRL(x.valor)}` : x.respondidoEm ? (x.valor ? `Aceitou por ${formatarBRL(x.valor)}` : 'Respondeu') : x.visto ? 'Viu' : 'Enviado'}
                </span>
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      </section>
    </div>
  );
}
