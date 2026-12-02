'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Secao, Selo, Vazio } from '@/components/ui/blocos';
import { Alerta, Botao, Campo } from '@/components/ui/campos';
import { CampoMoeda } from '@/components/ui/campos-mascarados';
import { CampoNumero } from '@/components/ui/campo-numero';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { Interruptor } from '@/components/ui/controles';
import { Selecao } from '@/components/ui/selecao';
import { toast } from '@/components/ui/toasts';
import { formatarBRL } from '@/lib/formatar';
import { mascararMoedaDaApi } from '@/lib/mascaras';
import { alternarCupom, criarCupom, salvarFidelidade, type Cupom, type EscopoCupom, type TipoDesconto } from './actions';

const ESCOPOS: Array<[EscopoCupom, string]> = [['AMBOS', 'Agora e propostas'], ['AGORA', 'Só no Agora'], ['PROPOSTAS', 'Só em propostas']];
const TIPOS: Array<[TipoDesconto, string]> = [['PERCENTUAL', 'Percentual (%)'], ['VALOR_FIXO', 'Valor fixo (R$)']];
const ROTULO_ESCOPO: Record<EscopoCupom, string> = { AGORA: 'Agora', PROPOSTAS: 'Propostas', AMBOS: 'Agora e propostas' };

const botao = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary disabled:opacity-60';

function FormCupom({ aoSalvar, aoFechar }: { aoSalvar: () => void; aoFechar: () => void }) {
  const [codigo, setCodigo] = useState('');
  const [tipo, setTipo] = useState<TipoDesconto>('PERCENTUAL');
  const [valor, setValor] = useState('');
  const [minimo, setMinimo] = useState('');
  const [validade, setValidade] = useState('');
  const [limiteTotal, setLimiteTotal] = useState('');
  const [limiteCliente, setLimiteCliente] = useState('');
  const [escopo, setEscopo] = useState<EscopoCupom>('AMBOS');
  const [erro, setErro] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(undefined);
    setOcupado(true);
    const r = await criarCupom({ codigo, tipo, valor: tipo === 'PERCENTUAL' ? valor : valor, minimoPedido: minimo, validoAte: validade, limiteTotal, limitePorCliente: limiteCliente, escopo });
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    toast(`Cupom ${r.dados.codigo} criado.`);
    aoSalvar();
    aoFechar();
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Alerta erro={erro} />
      <Campo id="cupom-codigo" rotulo="Código (opcional)" ajuda="4 a 16 letras ou números. Vazio = o Combina gera um." value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16))} autoComplete="off" />
      <Selecao id="cupom-tipo" rotulo="Tipo de desconto" opcoes={TIPOS} segmentado value={tipo} aoMudar={(v) => { setTipo(v as TipoDesconto); setValor(''); }} />
      {tipo === 'PERCENTUAL' ? <CampoNumero id="cupom-valor" rotulo="Desconto" sufixo="%" min={1} max={90} value={valor} onChange={setValor} required /> : <CampoMoeda id="cupom-valor" rotulo="Desconto (R$)" value={valor} onChange={(e) => setValor(e.target.value)} required />}
      <CampoMoeda id="cupom-minimo" rotulo="Pedido mínimo (R$, opcional)" value={minimo} onChange={(e) => setMinimo(e.target.value)} />
      <Campo id="cupom-validade" rotulo="Vale até (opcional)" type="date" value={validade} onChange={(e) => setValidade(e.target.value)} min={new Date().toISOString().slice(0, 10)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoNumero id="cupom-limite-total" rotulo="Limite de usos (total)" ajuda="Vazio = sem limite." min={1} max={1000000} value={limiteTotal} onChange={setLimiteTotal} />
        <CampoNumero id="cupom-limite-cliente" rotulo="Limite por cliente" ajuda="Vazio = sem limite." min={1} max={1000} value={limiteCliente} onChange={setLimiteCliente} />
      </div>
      <Selecao id="cupom-escopo" rotulo="Onde vale" opcoes={ESCOPOS} value={escopo} aoMudar={(v) => setEscopo(v as EscopoCupom)} />
      <div className="flex flex-wrap gap-2">
        <Botao carregando={ocupado}>Criar cupom</Botao>
        <button type="button" onClick={aoFechar} className={`${botao} border-[1.5px] border-combina-border-focus bg-combina-surface`}>Cancelar</button>
      </div>
    </form>
  );
}

function LinhaCupom({ c, aoMudar }: { c: Cupom; aoMudar: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [agora] = useState(() => Date.now());
  const vencido = c.validoAte ? new Date(c.validoAte).getTime() < agora : false;
  const esgotado = c.limiteTotal !== null && c.usos >= c.limiteTotal;
  async function alternar() {
    setOcupado(true);
    const r = await alternarCupom(c.id, !c.ativo);
    setOcupado(false);
    if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
    toast(c.ativo ? 'Cupom pausado.' : 'Cupom ativado.');
    aoMudar();
  }
  return (
    <li className="flex flex-col gap-3 rounded-[18px] border border-combina-border-base bg-combina-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="break-all font-display text-xl font-bold tabular-nums">{c.codigo}</span>
          <span className="text-sm text-combina-text-muted">
            {c.tipo === 'PERCENTUAL' ? `${Number(c.valor)}% de desconto` : `${formatarBRL(c.valor)} de desconto`} · {ROTULO_ESCOPO[c.escopo]}
          </span>
        </div>
        {c.desativadoPeloAdmin ? <Selo cor="vermelho">Desativado pela administração</Selo> : vencido ? <Selo cor="cinza">Vencido</Selo> : esgotado ? <Selo cor="cinza">Esgotado</Selo> : c.ativo ? <Selo cor="verde">Ativo</Selo> : <Selo cor="amarelo">Pausado</Selo>}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><dt className="text-combina-text-muted">Usos</dt><dd className="font-extrabold tabular-nums">{c.usos}{c.limiteTotal ? ` de ${c.limiteTotal}` : ''}</dd></div>
        <div><dt className="text-combina-text-muted">Desconto dado</dt><dd className="font-extrabold tabular-nums">{formatarBRL(c.descontoDado)}</dd></div>
        <div><dt className="text-combina-text-muted">Mínimo</dt><dd className="font-extrabold tabular-nums">{c.minimoPedido ? formatarBRL(c.minimoPedido) : '—'}</dd></div>
        <div><dt className="text-combina-text-muted">Vale até</dt><dd className="font-extrabold">{c.validoAte ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(c.validoAte)) : 'Sem prazo'}</dd></div>
      </dl>
      {c.desativadoPeloAdmin ? null : (
        <div>
          <button type="button" disabled={ocupado} onClick={alternar} className={`${botao} border-[1.5px] border-combina-border-focus bg-combina-surface text-combina-dark hover:bg-combina-background`}>{c.ativo ? 'Pausar cupom' : 'Ativar cupom'}</button>
        </div>
      )}
    </li>
  );
}

function CartaoFidelidadeForm({ inicial }: { inicial: { ativo: boolean; pedidosNecessarios: number; tipo: TipoDesconto; valor: string } }) {
  const roteador = useRouter();
  const [ativo, setAtivo] = useState(inicial.ativo);
  const [n, setN] = useState(String(inicial.pedidosNecessarios));
  const [tipo, setTipo] = useState<TipoDesconto>(inicial.tipo);
  const [valor, setValor] = useState(tipo === 'PERCENTUAL' ? String(Number(inicial.valor)) : mascararMoedaDaApi(inicial.valor));
  const [erro, setErro] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(undefined);
    setOcupado(true);
    const r = await salvarFidelidade({ ativo, pedidosNecessarios: n, tipo, valor });
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    toast(ativo ? 'Cartão fidelidade salvo.' : 'Cartão fidelidade desativado.');
    roteador.refresh();
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Alerta erro={erro} />
      <Interruptor rotulo="Cartão fidelidade ativo" descricao="Quem pede com frequência ganha desconto no Combina Agora." checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoNumero id="fid-n" rotulo="A cada quantos pedidos concluídos" min={2} max={50} value={n} onChange={setN} required />
        <Selecao id="fid-tipo" rotulo="Prêmio" opcoes={TIPOS} segmentado value={tipo} aoMudar={(v) => { setTipo(v as TipoDesconto); setValor(''); }} />
      </div>
      {tipo === 'PERCENTUAL' ? <CampoNumero id="fid-valor" rotulo="Desconto no próximo pedido" sufixo="%" min={1} max={90} value={valor} onChange={setValor} required /> : <CampoMoeda id="fid-valor" rotulo="Desconto no próximo pedido (R$)" value={valor} onChange={(e) => setValor(e.target.value)} required />}
      <div><Botao carregando={ocupado}>Salvar cartão</Botao></div>
    </form>
  );
}

export function PainelCupons({ cupons, fidelidade }: { cupons: Cupom[]; fidelidade: { ativo: boolean; pedidosNecessarios: number; tipo: TipoDesconto; valor: string } }) {
  const roteador = useRouter();
  const [criando, setCriando] = useState(false);
  const ativos = cupons.filter((c) => c.ativo);
  const totalUsos = cupons.reduce((s, c) => s + c.usos, 0);
  const totalDesconto = cupons.reduce((s, c) => s + Number(c.descontoDado), 0);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-3">
        {[['Ativos', String(ativos.length)], ['Usos', String(totalUsos)], ['Desconto dado', formatarBRL(totalDesconto.toFixed(2))]].map(([r, v]) => (
          <div key={r} className="rounded-[18px] border border-combina-border-base bg-combina-surface p-4"><p className="text-sm font-semibold text-combina-text-muted">{r}</p><p className="font-display text-xl font-bold tabular-nums md:text-2xl">{v}</p></div>
        ))}
      </div>

      <Secao titulo="Cupons" descricao="O desconto é sempre calculado pelo Combina. Pagamento simulado, sem dinheiro real." acao={<button type="button" onClick={() => setCriando(true)} className={`${botao} bg-combina-primary text-combina-on-primary hover:bg-combina-primary-hover`}><Icone nome="mais" tamanho={16} /> Novo cupom</button>}>
        {cupons.length === 0 ? <Vazio icone="estrela">Você ainda não criou cupons. Um cupom de boas-vindas ajuda a trazer o primeiro pedido.</Vazio> : <ul className="grid gap-3 md:grid-cols-2">{cupons.map((c) => <LinhaCupom key={c.id} c={c} aoMudar={() => roteador.refresh()} />)}</ul>}
      </Secao>

      <Secao titulo="Cartão fidelidade (Agora)" descricao="Ex.: a cada 5 pedidos concluídos, R$ 15 de desconto no próximo. O cliente vê os selos na sua loja e no acompanhamento do pedido.">
        <CartaoFidelidadeForm key={`${fidelidade.ativo}-${fidelidade.pedidosNecessarios}-${fidelidade.tipo}-${fidelidade.valor}`} inicial={fidelidade} />
      </Secao>

      <Folha aberta={criando} aoFechar={() => setCriando(false)} titulo="Novo cupom">
        <FormCupom aoSalvar={() => roteador.refresh()} aoFechar={() => setCriando(false)} />
      </Folha>
    </div>
  );
}
