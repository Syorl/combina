'use client';

import { useEffect, useMemo, useState } from 'react';
import { Alerta } from '@/components/ui/campos';
import { Carregando, Selo, Vazio } from '@/components/ui/blocos';
import { ErroComTentar } from '@/components/ui/estados';
import { Icone } from '@/components/ui/icones';
import { Selecao } from '@/components/ui/selecao';
import { formatarData } from '@/lib/formatar';
import type { AvaliacaoDeItem, CriticasItens, NotaItem } from '@/types/agora';
import { carregarCriticas, responderAvaliacao } from './actions';
import { botaoContorno, botaoPrimario, type Executar } from './util';

function Estrelas({ nota }: { nota: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-combina-warning-text" role="img" aria-label={`${nota} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => <Icone key={n} nome="estrela" tamanho={14} style={{ fill: n <= Math.round(nota) ? 'currentColor' : 'none', opacity: n <= Math.round(nota) ? 1 : 0.35 }} />)}
    </span>
  );
}

function Tendencia({ valor }: { valor: number | null }) {
  if (valor === null || Math.abs(valor) < 0.05) return <span className="text-xs text-combina-text-muted">Estável</span>;
  const sobe = valor > 0;
  return (
    <span className={`text-xs font-bold ${sobe ? 'text-combina-success-text' : 'text-combina-danger-text'}`}>
      {sobe ? '▲' : '▼'} {Math.abs(valor).toFixed(1).replace('.', ',')} em 30 dias
    </span>
  );
}

function CartaoNota({ n }: { n: NotaItem }) {
  return (
    <li className="flex flex-col gap-1.5 rounded-[18px] border border-combina-border-base bg-combina-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="min-w-0 break-words font-extrabold">{n.nome}</span>
        <Selo cor="cinza">{n.tipo === 'ITEM_AGORA' ? 'Agora' : n.tipo === 'PACOTE' ? 'Pacote' : 'Serviço'}</Selo>
      </div>
      {n.media === null ? (
        <p className="text-sm text-combina-text-muted">Sem avaliações ainda.</p>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-display text-2xl font-bold tabular-nums">{n.media.toFixed(1).replace('.', ',')}</span>
          <Estrelas nota={n.media} />
          <span className="text-sm text-combina-text-muted">({n.total})</span>
          <Tendencia valor={n.tendencia} />
        </p>
      )}
    </li>
  );
}

function CartaoAvaliacao({ a, aoResponder }: { a: AvaliacaoDeItem; aoResponder: (id: string, texto: string) => Promise<string | null> }) {
  const [respondendo, setRespondendo] = useState(false);
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);
  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setOcupado(true);
    const falha = await aoResponder(a.id, texto);
    setOcupado(false);
    if (falha) return setErro(falha);
    setRespondendo(false);
  }
  return (
    <li className="flex flex-col gap-2 rounded-[18px] border border-combina-border-base bg-combina-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm"><Estrelas nota={a.nota} /> <b>{a.itemNome}</b></span>
        <span className="text-xs text-combina-text-muted">{a.autor} · {formatarData(a.criadoEm, false)}</span>
      </div>
      {a.comentario ? <p className="break-words text-[15px]">“{a.comentario}”</p> : <p className="text-sm text-combina-text-muted">Só deixou a nota.</p>}
      {a.resposta ? (
        <p className="rounded-xl bg-combina-background px-3 py-2 text-sm"><b>Sua resposta:</b> {a.resposta}</p>
      ) : respondendo ? (
        <form onSubmit={enviar} className="flex flex-col gap-2">
          <Alerta erro={erro} />
          <label htmlFor={`resp-${a.id}`} className="text-sm font-semibold">Resposta pública (até 500 caracteres)</label>
          <textarea id={`resp-${a.id}`} rows={3} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} className="w-full resize-none rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary" />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={ocupado} className={botaoPrimario}>{ocupado ? 'Aguarde...' : 'Publicar resposta'}</button>
            <button type="button" onClick={() => setRespondendo(false)} className={botaoContorno}>Cancelar</button>
          </div>
        </form>
      ) : (
        <div><button type="button" onClick={() => setRespondendo(true)} className={botaoContorno}>Responder</button></div>
      )}
    </li>
  );
}

export function Criticas({ executar }: { executar: Executar }) {
  const [dados, setDados] = useState<CriticasItens | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [filtroItem, setFiltroItem] = useState('');
  const [filtroNota, setFiltroNota] = useState('');

  useEffect(() => {
    let vivo = true;
    void carregarCriticas().then((d) => {
      if (!vivo) return;
      if (d) setDados(d);
      else setFalhou(true);
    });
    return () => {
      vivo = false;
    };
  }, []);

  const ordenados = useMemo(() => [...(dados?.itens ?? [])].sort((a, b) => (a.media ?? 99) - (b.media ?? 99)), [dados]);
  const avaliacoes = useMemo(() => (dados?.avaliacoes ?? []).filter((a) => (!filtroItem || a.alvoId === filtroItem) && (!filtroNota || a.nota === Number(filtroNota))), [dados, filtroItem, filtroNota]);

  async function responder(id: string, texto: string): Promise<string | null> {
    const falha = await executar(() => responderAvaliacao(id, texto), [], true);
    if (falha) return falha;
    const novo = await carregarCriticas();
    if (novo) setDados(novo);
    return null;
  }

  const recarregar = () => {
    setFalhou(false);
    setDados(null);
    void carregarCriticas().then((d) => {
      if (d) setDados(d);
      else setFalhou(true);
    });
  };

  if (falhou) {
    return (
      <ErroComTentar
        mensagem="Não foi possível carregar as críticas e elogios agora. Tente de novo em instantes."
        aoTentar={recarregar}
      />
    );
  }
  if (!dados) return <Carregando />;
  if (dados.itens.length === 0 && dados.avaliacoes.length === 0) return <Vazio icone="estrela">Ainda não há avaliações dos seus itens. Depois que o cliente avaliar o pedido, as notas e comentários por item aparecem aqui.</Vazio>;

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Nota por item" className="flex flex-col gap-3">
        <h3 className="text-lg font-display font-bold">Nota por item</h3>
        <p className="text-sm text-combina-text-muted">Os itens com pior nota vêm primeiro, para você saber onde melhorar. A tendência compara os últimos 30 dias com os 30 anteriores.</p>
        <ul className="grid gap-3 md:grid-cols-2">{ordenados.map((n) => <CartaoNota key={n.alvoId} n={n} />)}</ul>
      </section>

      <section aria-label="Comentários" className="flex flex-col gap-3">
        <h3 className="text-lg font-display font-bold">Comentários ({avaliacoes.length})</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Selecao id="crit-item" rotulo="Filtrar por item" vazio="Todos os itens" opcoes={ordenados.map((n) => [n.alvoId, n.nome] as const)} value={filtroItem} aoMudar={setFiltroItem} />
          <Selecao id="crit-nota" rotulo="Filtrar por estrelas" vazio="Todas as notas" opcoes={[['5', '5 estrelas'], ['4', '4 estrelas'], ['3', '3 estrelas'], ['2', '2 estrelas'], ['1', '1 estrela']]} value={filtroNota} aoMudar={setFiltroNota} />
        </div>
        {avaliacoes.length === 0 ? <Vazio icone="inbox">Nenhum comentário com esses filtros.</Vazio> : <ul className="grid gap-3 md:grid-cols-2">{avaliacoes.map((a) => <CartaoAvaliacao key={a.id} a={a} aoResponder={responder} />)}</ul>}
      </section>
    </div>
  );
}
