'use client';

import { useState } from 'react';
import { Alerta, Botao, Campo } from '@/components/ui/campos';
import { CampoMoeda } from '@/components/ui/campos-mascarados';
import { CampoNumero } from '@/components/ui/campo-numero';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { Selecao } from '@/components/ui/selecao';
import { Selo, Vazio } from '@/components/ui/blocos';
import { formatarBRL } from '@/lib/formatar';
import { CATEGORIAS_AGORA, type ChamadoAgora, type ItemAgora, type OfertaAgora } from '@/types/agora';
import { criarOferta, removerOferta, responderChamado } from './actions';
import { botaoContorno, botaoPerigo, botaoPrimario, horaCurta, restante, useRelogio, type Executar } from './util';

export const MAX_OFERTAS = 3;

const SITUACAO: Record<ChamadoAgora['situacao'], { rotulo: string; cor: 'amarelo' | 'azul' | 'verde' | 'cinza' | 'vermelho' }> = {
  ABERTO: { rotulo: 'Aberto para você', cor: 'amarelo' },
  RESPONDIDO: { rotulo: 'Você respondeu', cor: 'azul' },
  ATENDIDO_POR_MIM: { rotulo: 'É seu!', cor: 'verde' },
  ATENDIDO_POR_OUTRO: { rotulo: 'Outro fornecedor levou', cor: 'vermelho' },
  EXPIRADO: { rotulo: 'Expirou', cor: 'cinza' },
  CANCELADO: { rotulo: 'Cancelado', cor: 'cinza' },
};

function CartaoChamado({ chamado, agora, executar }: { chamado: ChamadoAgora; agora: number | null; executar: Executar }) {
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);
  const aberto = chamado.situacao === 'ABERTO';
  const prazo = restante(chamado.expiraEm, agora);
  const sit = SITUACAO[chamado.situacao];

  async function responder(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(undefined);
    setOcupado(true);
    const falha = await executar(() => responderChamado(chamado.id, valor), ['fila'], true);
    setOcupado(false);
    if (falha) setErro(falha);
  }

  return (
    <li className={`flex flex-col gap-3 rounded-[18px] border border-combina-border-base bg-combina-surface p-4 md:p-5 ${aberto ? '!border-combina-primary' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 break-words text-base font-bold">{chamado.descricao}</p>
        <Selo cor={sit.cor}>{sit.rotulo}</Selo>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-combina-text-muted">
        {chamado.categorias.length > 0 ? <span>{chamado.categorias.map((c) => CATEGORIAS_AGORA[c]).join(', ')}</span> : null}
        {chamado.pessoas ? <span>{chamado.pessoas} pessoas</span> : null}
        {chamado.horario ? <span>para {horaCurta(chamado.horario)}</span> : null}
        {chamado.bairro ? <span>{chamado.bairro}</span> : null}
        {chamado.orcamentoMaximo ? <span>orçamento até {formatarBRL(chamado.orcamentoMaximo)}</span> : null}
      </p>
      {aberto ? (
        <>
          <p className="text-sm font-bold text-combina-warning-text">
            O primeiro a aceitar leva. Faltam <span role="timer" aria-label={`Faltam ${prazo.texto} para o prazo`} className="tabular-nums">{prazo.texto}</span>
          </p>
          <form onSubmit={responder} className="flex flex-col gap-3">
            <Alerta erro={erro} />
            <CampoMoeda id={`agora-chamado-${chamado.id}`} rotulo="Aceito por R$" value={valor} onChange={(e) => setValor(e.target.value)} required />
            <Botao carregando={ocupado} icone="check">Aceitar o chamado</Botao>
          </form>
        </>
      ) : chamado.situacao === 'RESPONDIDO' && chamado.meuValor ? (
        <p className="text-sm">Você aceitou por <b>{formatarBRL(chamado.meuValor)}</b>. Se o cliente fechar com você, o pedido aparece na fila.</p>
      ) : chamado.situacao === 'ATENDIDO_POR_OUTRO' ? (
        <p className="rounded-xl bg-combina-danger-bg px-3 py-2 text-sm font-semibold text-combina-danger-text">Outro fornecedor aceitou antes. Na próxima, responda mais rápido!</p>
      ) : null}
    </li>
  );
}

export function Chamados({ chamados, executar }: { chamados: ChamadoAgora[]; executar: Executar }) {
  const abertos = chamados.filter((c) => c.situacao === 'ABERTO');
  const agora = useRelogio(abertos.length > 0);
  const outros = chamados.filter((c) => c.situacao !== 'ABERTO');
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-combina-text-muted">Chamados são pedidos abertos: o cliente descreve o que quer e vários fornecedores recebem. Quem aceitar primeiro, dentro do orçamento, leva.</p>
      {chamados.length === 0 ? <Vazio icone="inbox">Nenhum chamado agora. Com a loja aberta, os chamados do seu bairro chegam aqui.</Vazio> : null}
      {abertos.length > 0 ? (
        <section aria-label="Chamados abertos" className="flex flex-col gap-3">
          <h3 className="text-lg font-display font-bold">Abertos ({abertos.length})</h3>
          <ul className="grid gap-3 md:grid-cols-2">{abertos.map((c) => <CartaoChamado key={c.id} chamado={c} agora={agora} executar={executar} />)}</ul>
        </section>
      ) : null}
      {outros.length > 0 ? (
        <section aria-label="Chamados anteriores" className="flex flex-col gap-3">
          <h3 className="text-lg font-display font-bold">Anteriores</h3>
          <ul className="grid gap-3 md:grid-cols-2">{outros.map((c) => <CartaoChamado key={c.id} chamado={c} agora={agora} executar={executar} />)}</ul>
        </section>
      ) : null}
    </div>
  );
}

const VALIDADES: Array<[string, string]> = [['15', '15 minutos'], ['30', '30 minutos'], ['60', '1 hora'], ['120', '2 horas'], ['240', '4 horas']];

function FormOferta({ itens, executar, aoFechar }: { itens: ItemAgora[]; executar: Executar; aoFechar: () => void }) {
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [itemId, setItemId] = useState('');
  const [tipo, setTipo] = useState<'PRECO' | 'PERCENTUAL'>('PERCENTUAL');
  const [valor, setValor] = useState('');
  const [minimo, setMinimo] = useState('');
  const [validade, setValidade] = useState('60');
  const [erro, setErro] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(undefined);
    setOcupado(true);
    const falha = await executar(() => criarOferta({ titulo, descricao, itemId, tipoDesconto: tipo, valor, minimoPessoas: minimo, validadeMin: Number(validade) }), ['fila'], true);
    setOcupado(false);
    if (falha) return setErro(falha);
    aoFechar();
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Alerta erro={erro} />
      <Campo id="agora-oferta-titulo" rotulo="Título da oferta" ajuda="Ex.: Pizza grande pela metade do preço." value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={60} required />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="agora-oferta-descricao" className="text-sm font-semibold">Descrição (opcional)</label>
        <textarea id="agora-oferta-descricao" rows={2} maxLength={200} value={descricao} onChange={(e) => setDescricao(e.target.value)} className="w-full resize-none rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary" />
      </div>
      <Selecao id="agora-oferta-item" rotulo="Item da oferta (opcional)" vazio="Oferta geral da loja" opcoes={itens.filter((i) => i.ativo).map((i) => [i.id, i.nome] as const)} value={itemId} aoMudar={setItemId} />
      <Selecao id="agora-oferta-tipo" rotulo="Tipo de desconto" opcoes={[['PERCENTUAL', 'Percentual'], ['PRECO', 'Preço promocional']]} value={tipo} aoMudar={(v) => { setTipo(v as 'PRECO' | 'PERCENTUAL'); setValor(''); }} />
      {tipo === 'PERCENTUAL' ? <CampoNumero id="agora-oferta-valor" rotulo="Desconto" sufixo="%" min={1} max={90} value={valor} onChange={setValor} required /> : <CampoMoeda id="agora-oferta-valor" rotulo="Preço promocional (R$)" value={valor} onChange={(e) => setValor(e.target.value)} required />}
      <CampoNumero id="agora-oferta-minimo" rotulo="Mínimo de pessoas (opcional)" min={1} max={500} value={minimo} onChange={setMinimo} />
      <Selecao id="agora-oferta-validade" rotulo="Vale por" opcoes={VALIDADES} value={validade} aoMudar={setValidade} />
      <div className="flex flex-wrap gap-2">
        <Botao carregando={ocupado} icone="raio">Lançar oferta relâmpago</Botao>
        <button type="button" onClick={aoFechar} className={botaoContorno}>Cancelar</button>
      </div>
    </form>
  );
}

export function Ofertas({ ofertas, itens, executar }: { ofertas: OfertaAgora[]; itens: ItemAgora[]; executar: Executar }) {
  const [criando, setCriando] = useState(false);
  const agora = useRelogio(ofertas.length > 0);
  const lotado = ofertas.length >= MAX_OFERTAS;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[60ch] text-sm text-combina-text-muted">Ofertas relâmpago aparecem no topo do Agora para quem está no seu raio. Até {MAX_OFERTAS} ativas ao mesmo tempo ({ofertas.length} de {MAX_OFERTAS}).</p>
        <button type="button" disabled={lotado} onClick={() => setCriando(true)} className={botaoPrimario} title={lotado ? 'Encerre uma oferta para criar outra' : undefined}><Icone nome="raio" tamanho={16} /> Nova oferta</button>
      </div>
      {lotado ? <p role="status" className="rounded-xl bg-combina-warning-bg px-4 py-3 text-sm font-semibold text-combina-warning-text">Você já tem {MAX_OFERTAS} ofertas ativas. Encerre uma para lançar outra.</p> : null}
      {ofertas.length === 0 ? <Vazio icone="estrela">Sem ofertas ativas. Uma oferta relâmpago de 1 hora é um bom jeito de encher a casa num horário fraco.</Vazio> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {ofertas.map((o) => {
            const prazo = restante(o.validaAte, agora);
            return (
              <li key={o.id} className="flex flex-col gap-2 rounded-[18px] border border-combina-border-base bg-combina-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="min-w-0 break-words text-base font-display font-bold">{o.titulo}</h4>
                  <Selo cor="terracota">{o.descontoPercentual ? `${o.descontoPercentual}% off` : formatarBRL(o.precoPromocional)}</Selo>
                </div>
                {o.descricao ? <p className="text-sm text-combina-text-subtle">{o.descricao}</p> : null}
                <p className="text-sm text-combina-text-muted">
                  Termina em <span role="timer" aria-label={`Faltam ${prazo.texto} para a oferta acabar`} className="font-bold tabular-nums text-combina-dark">{prazo.texto}</span> (até {horaCurta(o.validaAte)})
                  {o.minimoPessoas ? ` · a partir de ${o.minimoPessoas} pessoas` : ''}
                </p>
                <div>
                  <button type="button" onClick={() => void executar(() => removerOferta(o.id), ['fila'])} className={botaoPerigo}>Encerrar oferta</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Folha aberta={criando} aoFechar={() => setCriando(false)} titulo="Nova oferta relâmpago">
        <FormOferta itens={itens} executar={executar} aoFechar={() => setCriando(false)} />
      </Folha>
    </div>
  );
}
