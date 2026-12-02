'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icone } from '@/components/ui/icones';
import { Selecao } from '@/components/ui/selecao';
import { toast } from '@/components/ui/toasts';
import { formatarBRL } from '@/lib/formatar';
import { vibrar } from '@/lib/vibrar';
import type { ChamadoAgora, DisponibilidadeAgora, FilaAgora, ItemAgora, ResumoAgora } from '@/types/agora';
import { carregarDisponibilidade, carregarFila, carregarItens, carregarResumo, salvarLoja } from './actions';
import { conectarAgora, guardarSom, liberarSom, somLigado, tocarSomPedido } from './ao-vivo';
import { Cardapio } from './cardapio';
import { Criticas } from './criticas';
import { Chamados, Ofertas } from './chamados-ofertas';
import { Fila } from './fila';
import { AjustesLoja, entradaDaLoja } from './loja';
import { Resumo } from './resumo';
import { horaCurta, useRelogio, type Executar, type Parte } from './util';

type Aba = 'pedidos' | 'cardapio' | 'chamados' | 'ofertas' | 'resumo' | 'criticas' | 'ajustes';

const HORAS: Array<[string, string]> = [['2', '2 h'], ['4', '4 h'], ['6', '6 h'], ['8', '8 h']];

/** Abertura da loja: botão grande que liga e desliga, com a animação do interruptor. */
function Abertura({ disp, horas, aoMudarHoras, ligando, aoAlternar, conectado }: { disp: DisponibilidadeAgora; horas: number; aoMudarHoras: (h: number) => void; ligando: boolean; aoAlternar: () => void; conectado: boolean }) {
  const agora = useRelogio(disp.aberto);
  const ate = disp.abertoAte ? new Date(disp.abertoAte).getTime() : 0;
  const aberta = disp.aberto && agora !== null ? ate > agora : disp.aberto;
  return (
    <section aria-label="Abertura da loja" className={`flex flex-col gap-4 rounded-[28px] border p-5 transition-colors duration-300 md:p-7 ${aberta ? 'border-combina-primary bg-combina-primary-light' : 'border-combina-border-base bg-combina-surface'}`}>
      <button
        type="button"
        role="switch"
        aria-checked={aberta}
        disabled={ligando}
        onClick={aoAlternar}
        className={`group flex min-h-20 w-full items-center justify-between gap-4 rounded-[20px] px-5 py-4 text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary disabled:opacity-70 ${aberta ? 'bg-combina-primary text-combina-on-primary' : 'bg-combina-dark text-combina-surface'}`}
      >
        <span className="flex min-w-0 flex-col">
          <span className="font-display text-[22px] font-bold leading-7 tracking-[-0.02em] md:text-[28px] md:leading-9">{aberta ? 'Estou aberto agora' : 'Estou fechado'}</span>
          <span className="text-sm font-medium opacity-90">
            {ligando ? 'Aguarde...' : aberta ? `Recebendo pedidos até ${horaCurta(disp.abertoAte)}. Toque para fechar.` : 'Toque para abrir e receber pedidos.'}
          </span>
        </span>
        <span aria-hidden="true" className={`relative inline-flex h-10 w-[72px] shrink-0 items-center rounded-full transition-colors duration-300 ${aberta ? 'bg-black/15' : 'bg-white/20'}`}>
          <span className={`absolute left-1 top-1 flex size-8 items-center justify-center rounded-full bg-white transition-transform duration-300 ease-out motion-reduce:transition-none ${aberta ? 'translate-x-8 text-combina-primary-dark' : 'translate-x-0 text-combina-dark'}`}>
            <Icone nome={aberta ? 'check' : 'raio'} tamanho={18} />
          </span>
        </span>
      </button>

      {aberta ? null : (
        <div className="max-w-sm">
          <Selecao id="agora-horas" rotulo="Ficar aberto por" opcoes={HORAS} segmentado value={String(horas)} aoMudar={(v) => aoMudarHoras(Number(v))} />
        </div>
      )}

      <ul className="flex flex-wrap gap-2 text-sm font-semibold" aria-label="Resumo da loja">
        <li className="rounded-full border border-combina-border-base bg-combina-surface px-3 py-1.5">Raio de {disp.raioKm} km</li>
        <li className="rounded-full border border-combina-border-base bg-combina-surface px-3 py-1.5">Até {disp.capacidadePedidosSimultaneos} {disp.capacidadePedidosSimultaneos === 1 ? 'pedido' : 'pedidos'} ao mesmo tempo</li>
        <li className="rounded-full border border-combina-border-base bg-combina-surface px-3 py-1.5">{[disp.entrega ? 'Entrega' : null, disp.retirada ? 'Retirada' : null].filter(Boolean).join(' e ') || 'Sem entrega nem retirada'}</li>
        {disp.entrega ? <li className="rounded-full border border-combina-border-base bg-combina-surface px-3 py-1.5">{Number(disp.taxaEntrega) > 0 ? `Taxa ${formatarBRL(disp.taxaEntrega)}` : 'Entrega grátis'}</li> : null}
        {disp.pedidoMinimo ? <li className="rounded-full border border-combina-border-base bg-combina-surface px-3 py-1.5">Mínimo {formatarBRL(disp.pedidoMinimo)}</li> : null}
        {aberta ? <li className={`rounded-full px-3 py-1.5 ${conectado ? 'bg-combina-success-bg text-combina-success-text' : 'bg-combina-warning-bg text-combina-warning-text'}`}>{conectado ? 'Ao vivo' : 'Reconectando…'}</li> : null}
      </ul>
    </section>
  );
}

export function PainelAgora({ inicial }: { inicial: { disp: DisponibilidadeAgora; itens: ItemAgora[]; fila: FilaAgora; resumo: ResumoAgora | null } }) {
  const [disp, setDisp] = useState(inicial.disp);
  const [itens, setItens] = useState(inicial.itens);
  const [fila, setFila] = useState(inicial.fila);
  const [resumo, setResumo] = useState(inicial.resumo);
  const [horas, setHoras] = useState(4);
  const [aba, setAba] = useState<Aba>('pedidos');
  const [ligando, setLigando] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [silenciado, setSilenciado] = useState(false);

  const silenciadoRef = useRef(false);
  const vistos = useRef(new Set(inicial.fila.pedidos.map((p) => p.id)));
  const chamadosAntes = useRef(new Map<string, ChamadoAgora['situacao']>(inicial.fila.chamados.map((c) => [c.id, c.situacao])));
  const carregando = useRef(false);

  useEffect(() => {
    const mudo = !somLigado();
    silenciadoRef.current = mudo;
    const t = setTimeout(() => setSilenciado(mudo), 0);
    return () => clearTimeout(t);
  }, []);

  const atualizar = useCallback(async (partes: Parte[]) => {
    const tarefas: Array<Promise<void>> = [];
    if (partes.includes('fila') && !carregando.current) {
      carregando.current = true;
      tarefas.push(
        carregarFila()
          .then((nova) => {
            if (!nova) return;
            const novos = nova.pedidos.filter((p) => p.status === 'AGUARDANDO' && !vistos.current.has(p.id));
            nova.pedidos.forEach((p) => vistos.current.add(p.id));
            if (novos.length > 0) {
              toast(novos.length === 1 ? 'Novo pedido! Responda em até 10 minutos.' : `${novos.length} novos pedidos!`, { tipo: 'info' });
              vibrar(120);
              if (!silenciadoRef.current) tocarSomPedido();
            }
            for (const c of nova.chamados) {
              if (c.situacao === 'ATENDIDO_POR_OUTRO' && chamadosAntes.current.get(c.id) === 'RESPONDIDO') toast('Outro fornecedor levou um chamado que você respondeu.', { tipo: 'info' });
              if (c.situacao === 'ABERTO' && !chamadosAntes.current.has(c.id)) {
                toast('Chamado novo: o primeiro a aceitar leva!', { tipo: 'info' });
                if (!silenciadoRef.current) tocarSomPedido();
              }
            }
            chamadosAntes.current = new Map(nova.chamados.map((c) => [c.id, c.situacao]));
            setFila(nova);
          })
          .finally(() => {
            carregando.current = false;
          }),
      );
    }
    if (partes.includes('itens')) tarefas.push(carregarItens().then((n) => { if (n) setItens(n); }));
    if (partes.includes('resumo')) tarefas.push(carregarResumo().then((n) => { if (n) setResumo(n); }));
    if (partes.includes('loja')) tarefas.push(carregarDisponibilidade().then((n) => { if (n) setDisp(n); }));
    await Promise.all(tarefas);
  }, []);

  // Tempo real pelo socket; a cada 20 s também confere (rede ruim, socket fora do ar, aba em segundo plano).
  useEffect(() => {
    const desligar = conectarAgora(() => void atualizar(['fila', 'resumo']), setConectado);
    const intervalo = setInterval(() => {
      if (document.visibilityState === 'visible') void atualizar(['fila']);
    }, 20_000);
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void atualizar(['fila', 'resumo']);
    };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      desligar();
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [atualizar]);

  const executar: Executar = useCallback(
    async (acao, recarregar = [], silencioso = false) => {
      const r = await acao();
      if (!r.ok) {
        if (!silencioso) toast(r.erro, { tipo: 'erro' });
        return r.erro;
      }
      if (r.mensagem) toast(r.mensagem);
      vibrar();
      if (recarregar.length > 0) await atualizar(recarregar);
      return null;
    },
    [atualizar],
  );

  async function alternarAbertura() {
    liberarSom(); // o toque do usuário libera o áudio do navegador
    setLigando(true);
    const abrir = !(disp.aberto && (!disp.abertoAte || new Date(disp.abertoAte).getTime() > Date.now()));
    const r = await salvarLoja(entradaDaLoja(disp, abrir, horas));
    setLigando(false);
    if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
    setDisp(r.dados);
    if (r.mensagem) toast(r.mensagem);
    vibrar(20);
    void atualizar(['fila']);
  }

  function alternarSom() {
    liberarSom();
    const mudo = !silenciado;
    setSilenciado(mudo);
    silenciadoRef.current = mudo;
    guardarSom(!mudo);
    if (!mudo) tocarSomPedido();
  }

  const aguardando = fila.pedidos.filter((p) => p.status === 'AGUARDANDO').length;
  const chamadosAbertos = fila.chamados.filter((c) => c.situacao === 'ABERTO').length;

  const abas: Array<{ id: Aba; rotulo: string; aviso?: number }> = [
    { id: 'pedidos', rotulo: 'Pedidos', aviso: aguardando },
    { id: 'cardapio', rotulo: 'Cardápio' },
    { id: 'chamados', rotulo: 'Chamados', aviso: chamadosAbertos },
    { id: 'ofertas', rotulo: 'Ofertas' },
    { id: 'resumo', rotulo: 'Resumo do dia' },
    { id: 'criticas', rotulo: 'Críticas e elogios' },
    { id: 'ajustes', rotulo: 'Ajustes' },
  ];

  function teclaAba(e: React.KeyboardEvent, indice: number) {
    const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const prox = abas[(indice + passo + abas.length) % abas.length];
    setAba(prox.id);
    document.getElementById(`agora-aba-${prox.id}`)?.focus();
  }

  return (
    <div className="flex flex-col gap-5">
      <Abertura disp={disp} horas={horas} aoMudarHoras={setHoras} ligando={ligando} aoAlternar={alternarAbertura} conectado={conectado} />

      <div role="tablist" aria-label="Seções do Combina Agora" className="flex flex-wrap gap-2">
        {abas.map((a, i) => (
          <button
            key={a.id}
            id={`agora-aba-${a.id}`}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            aria-controls={`agora-painel-${a.id}`}
            tabIndex={aba === a.id ? 0 : -1}
            onClick={() => setAba(a.id)}
            onKeyDown={(e) => teclaAba(e, i)}
            className={`relative inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary ${aba === a.id ? 'bg-combina-dark text-combina-surface' : 'border border-combina-border-base bg-combina-surface text-combina-text-subtle hover:border-combina-primary hover:text-combina-dark'}`}
          >
            {a.rotulo}
            {a.aviso ? (
              <span key={a.aviso} className={`anim-salto flex min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-extrabold leading-5 ${aba === a.id ? 'bg-combina-surface text-combina-dark' : 'bg-combina-primary text-combina-on-primary'}`}>
                <span aria-hidden="true">{a.aviso}</span>
                <span className="sr-only">{a.aviso} {a.aviso === 1 ? 'novo' : 'novos'}</span>
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`agora-painel-${aba}`} aria-labelledby={`agora-aba-${aba}`} tabIndex={0} className="focus-visible:outline-none">
        {aba === 'pedidos' ? <Fila pedidos={fila.pedidos} executar={executar} silenciado={silenciado} aoAlternarSom={alternarSom} /> : null}
        {aba === 'cardapio' ? <Cardapio itens={itens} executar={executar} aoMudar={() => void atualizar(['itens'])} /> : null}
        {aba === 'chamados' ? <Chamados chamados={fila.chamados} executar={executar} /> : null}
        {aba === 'ofertas' ? <Ofertas ofertas={fila.ofertas} itens={itens} executar={executar} /> : null}
        {aba === 'resumo' ? <Resumo resumo={resumo} /> : null}
        {aba === 'criticas' ? <Criticas executar={executar} /> : null}
        {aba === 'ajustes' ? <AjustesLoja key={`${disp.raioKm}-${disp.capacidadePedidosSimultaneos}-${disp.entrega}-${disp.retirada}-${disp.taxaEntrega}-${disp.pedidoMinimo}`} disp={disp} horas={horas} executar={executar} /> : null}
      </div>
    </div>
  );
}
