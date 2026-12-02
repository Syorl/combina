'use client';

import { useState } from 'react';
import { Alerta } from '@/components/ui/campos';
import { Selo, Vazio } from '@/components/ui/blocos';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { SeloNota } from '@/components/ui/selo-nota';
import { CartaoAvaliarRapido } from '@/features/avaliacoes/cartao-avaliar-rapido';
import { ETIQUETAS_AGORA_PARA_CLIENTE, rotuloEtiqueta } from '@/features/avaliacoes/etiquetas';
import { formatarBRL } from '@/lib/formatar';
import { EM_ANDAMENTO, MODO_PEDIDO_AGORA, STATUS_PEDIDO_AGORA, proximoStatus, type PedidoAgora } from '@/types/agora';
import { aceitarPedido, avaliarPedidoCliente, avancarPedido, cancelarPedido, recusarPedido, type ResultadoAgora } from './actions';
import { COR_STATUS, botaoContorno, botaoPerigo, botaoPrimario, horaCurta, restante, useRelogio, type Executar, type Parte } from './util';

const PRAZO_TOTAL_SEG = 600;
const RECARREGAR: Parte[] = ['fila', 'itens', 'resumo'];
const MOTIVOS_RECUSA = ['Sem estoque', 'Fora do meu horário', 'Muito longe', 'Capacidade cheia'];
const MOTIVOS_CANCELAMENTO = ['Faltou ingrediente', 'Problema na entrega', 'Cliente não respondeu', 'Imprevisto na loja'];

/** Folha que pede o motivo (recusa e cancelamento). */
function FolhaMotivo({ aberta, aoFechar, titulo, aviso, sugestoes, rotuloBotao, aoConfirmar }: { aberta: boolean; aoFechar: () => void; titulo: string; aviso?: string; sugestoes: string[]; rotuloBotao: string; aoConfirmar: (motivo: string) => Promise<string | null> }) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);
  async function confirmar() {
    setOcupado(true);
    const falha = await aoConfirmar(motivo);
    setOcupado(false);
    if (falha) return setErro(falha);
    setErro(undefined);
    setMotivo('');
    aoFechar();
  }
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={titulo}>
      <div className="flex flex-col gap-4">
        {aviso ? <p className="rounded-xl bg-combina-warning-bg px-4 py-3 text-sm font-semibold text-combina-warning-text">{aviso}</p> : null}
        <Alerta erro={erro} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Motivos rápidos">
          {sugestoes.map((s) => (
            <button key={s} type="button" aria-pressed={motivo === s} onClick={() => setMotivo(s)} className={`min-h-11 rounded-full border-[1.5px] px-4 text-sm font-semibold ${motivo === s ? 'border-combina-primary bg-combina-primary-light text-combina-primary-dark' : 'border-combina-border-focus bg-combina-surface text-combina-dark'}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="agora-motivo" className="text-sm font-semibold">Motivo (o cliente vê)</label>
          <textarea id="agora-motivo" rows={3} maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} className="w-full resize-none rounded-[12px] border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={ocupado} onClick={confirmar} className={botaoPerigo}>{ocupado ? 'Aguarde...' : rotuloBotao}</button>
          <button type="button" onClick={aoFechar} className={botaoContorno}>Voltar</button>
        </div>
      </div>
    </Folha>
  );
}

function CartaoPedido({ pedido, agora, executar }: { pedido: PedidoAgora; agora: number | null; executar: Executar }) {
  const [ocupado, setOcupado] = useState(false);
  const [recusando, setRecusando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const aguardando = pedido.status === 'AGUARDANDO';
  const prox = proximoStatus(pedido);
  const prazo = restante(pedido.expiraEm, agora);
  const pctPrazo = prazo.segundos < 0 ? 100 : Math.min(100, (prazo.segundos / PRAZO_TOTAL_SEG) * 100);
  const urgente = prazo.segundos >= 0 && prazo.segundos <= 120;

  async function rodar(acao: () => Promise<ResultadoAgora>) {
    setOcupado(true);
    await executar(acao, RECARREGAR);
    setOcupado(false);
  }

  /** Para as folhas de motivo: devolve a mensagem de erro (ou null se deu certo). */
  const comMotivo = (acao: () => Promise<ResultadoAgora>) => executar(acao, RECARREGAR, true);

  const nomeCliente = pedido.clienteNome ?? pedido.cliente?.nome ?? 'Cliente';
  const nomeBairro = typeof pedido.bairro === 'string' ? pedido.bairro : pedido.bairro?.nome ?? null;

  return (
    <li
      className="ingresso"
      style={aguardando ? ({ ['--ingresso-borda' as string]: 'var(--cor-acao)' } as React.CSSProperties) : undefined}
    >
      {/* Canhoto do ingresso: a hora do pedido em destaque (o Agora é sempre para hoje). */}
      <div className="ingresso-canhoto flex items-center justify-between gap-3 px-4 py-3 sm:w-[7.25rem] sm:shrink-0 sm:flex-col sm:justify-center sm:gap-2 sm:px-3 sm:text-center">
        <span className="flex items-baseline gap-1.5 sm:flex-col sm:items-center sm:gap-0.5">
          <span className="font-display text-[28px] font-bold leading-none tracking-[-0.02em] tabular-nums text-combina-primary-dark">{horaCurta(pedido.horario ?? pedido.criadoEm)}</span>
          <span className="text-sm font-semibold text-combina-text-muted">{pedido.horario ? 'para hoje' : 'pedido hoje'}</span>
        </span>
        <Selo cor={COR_STATUS[pedido.status]}>{STATUS_PEDIDO_AGORA[pedido.status]}</Selo>
      </div>
      <div className="ingresso-corpo flex min-w-0 flex-1 flex-col gap-3 p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-base font-bold">{nomeCliente}</span>
            {pedido.clienteReputacao ? (
              <SeloNota
                media={pedido.clienteReputacao.notaMedia}
                total={pedido.clienteReputacao.totalAvaliacoes}
                novoNoCombina={pedido.clienteReputacao.novoNoCombina}
                modo="compacto"
                testId="selo-nota-cliente-agora"
              />
            ) : null}
          </span>
          <span className="text-sm text-combina-text-muted">
            {MODO_PEDIDO_AGORA[pedido.modo]}
            {nomeBairro ? ` · ${nomeBairro}` : ''}
            {pedido.horario ? ` · ${horaCurta(pedido.horario)}` : ''}
            {pedido.pessoas ? ` · ${pedido.pessoas} ${pedido.pessoas === 1 ? 'pessoa' : 'pessoas'}` : ''}
          </span>
        </div>
      </div>

      <ul className="flex flex-col gap-1 text-[15px]" aria-label="Itens do pedido">
        {pedido.itens.map((i) => (
          <li key={i.id} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0"><b className="tabular-nums">{i.quantidade}×</b> {i.nome}{i.observacao ? <em className="block text-xs not-italic text-combina-text-muted">Obs.: {i.observacao}</em> : null}</span>
            <span className="shrink-0 tabular-nums text-combina-text-subtle">{formatarBRL(i.precoUnitario)}</span>
          </li>
        ))}
      </ul>
      {pedido.endereco && pedido.modo === 'ENTREGA' ? <p className="text-sm text-combina-text-subtle">Entregar em: {pedido.endereco}</p> : null}
      {pedido.observacao ? <p className="rounded-[12px] bg-combina-background px-3 py-2 text-sm">“{pedido.observacao}”</p> : null}
      <p className="flex items-baseline justify-between border-t border-combina-border-light pt-2 text-sm">
        <span className="text-combina-text-muted">Total{pedido.taxaEntrega && Number(pedido.taxaEntrega) > 0 ? ` (com entrega ${formatarBRL(pedido.taxaEntrega)})` : ''}</span>
        <span className="font-display text-lg font-semibold tabular-nums">{formatarBRL(pedido.total)}</span>
      </p>

      {aguardando ? (
        <>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-sm font-bold">
              <span className={urgente ? 'text-combina-danger-text' : 'text-combina-warning-text'}>
                <Icone nome="alerta" tamanho={14} className="mr-1 inline" />
                Responda em <span role="timer" aria-label={`Faltam ${prazo.texto} para o pedido expirar`} className="tabular-nums">{prazo.texto}</span>
              </span>
            </div>
            <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-combina-border-base">
              <div className={`h-full transition-[width] duration-1000 ease-linear ${urgente ? 'bg-combina-danger-text' : 'bg-combina-primary'}`} style={{ width: `${pctPrazo}%` }} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={ocupado} onClick={() => rodar(() => aceitarPedido(pedido.id))} className={`${botaoPrimario} min-h-12`}>
              <Icone nome="check" tamanho={18} /> {ocupado ? 'Aguarde...' : 'Aceitar'}
            </button>
            <button type="button" disabled={ocupado} onClick={() => setRecusando(true)} className={`${botaoPerigo} min-h-12`}>
              <Icone nome="fechar" tamanho={18} /> Recusar
            </button>
          </div>
          <FolhaMotivo aberta={recusando} aoFechar={() => setRecusando(false)} titulo="Recusar pedido" sugestoes={MOTIVOS_RECUSA} rotuloBotao="Recusar pedido" aoConfirmar={(m) => comMotivo(() => recusarPedido(pedido.id, m))} />
        </>
      ) : EM_ANDAMENTO.has(pedido.status) ? (
        <>
          <div className="flex flex-wrap gap-2">
            {prox ? (
              <button type="button" disabled={ocupado} onClick={() => rodar(() => avancarPedido(pedido.id))} className={`${botaoPrimario} min-h-12 flex-1`}>
                <Icone nome="seta" tamanho={18} /> {ocupado ? 'Aguarde...' : prox.rotulo}
              </button>
            ) : null}
            <button type="button" onClick={() => setCancelando(true)} className={botaoPerigo}>Cancelar pedido</button>
          </div>
          <FolhaMotivo
            aberta={cancelando}
            aoFechar={() => setCancelando(false)}
            titulo="Cancelar pedido"
            aviso="Cancelar depois de aceitar conta como cancelamento em cima da hora e aparece na sua reputação por 90 dias."
            sugestoes={MOTIVOS_CANCELAMENTO}
            rotuloBotao="Cancelar mesmo assim"
            aoConfirmar={(m) => comMotivo(() => cancelarPedido(pedido.id, m))}
          />
        </>
      ) : null}
      </div>
    </li>
  );
}

function ItemEncerrado({ pedido, executar }: { pedido: PedidoAgora; executar: Executar }) {
  const [detalheAberto, setDetalheAberto] = useState(false);
  const [avaliouLocal, setAvaliouLocal] = useState(Boolean(pedido.avaliadoPeloFornecedor));
  const nomeCliente = pedido.clienteNome ?? pedido.cliente?.nome ?? 'Cliente';
  const qtdItens = pedido.itens.reduce((s, i) => s + i.quantidade, 0);
  const podeAvaliar = pedido.status === 'CONCLUIDO' && !avaliouLocal && !pedido.avaliadoPeloFornecedor;

  async function enviarAvaliacao(nota: number, etiquetas: string[], comentario: string) {
    const r = await avaliarPedidoCliente(pedido.id, nota, etiquetas, comentario);
    if (r.ok) {
      setAvaliouLocal(true);
      await executar(async () => ({ ok: true }), RECARREGAR);
    }
    return r;
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-combina-surface p-4 text-sm shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-extrabold text-combina-dark">{nomeCliente}</span>
          {pedido.clienteReputacao ? (
            <SeloNota
              media={pedido.clienteReputacao.notaMedia}
              total={pedido.clienteReputacao.totalAvaliacoes}
              novoNoCombina={pedido.clienteReputacao.novoNoCombina}
              modo="compacto"
              testId="selo-nota-cliente-agora-encerrado"
            />
          ) : null}
          <span className="text-combina-text-muted">
            · {qtdItens} {qtdItens === 1 ? 'item' : 'itens'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold tabular-nums">{formatarBRL(pedido.total)}</span>
          <Selo cor={COR_STATUS[pedido.status]}>{STATUS_PEDIDO_AGORA[pedido.status]}</Selo>
          <button
            type="button"
            onClick={() => setDetalheAberto(true)}
            className="min-h-9 rounded-full border border-combina-border-focus px-3 text-xs font-bold text-combina-dark hover:bg-combina-background"
          >
            Detalhes
          </button>
        </div>
      </div>

      {podeAvaliar ? (
        <CartaoAvaliarRapido
          nomeAlvo={nomeCliente}
          subtitulo="Pedido concluído — dê sua nota em 1 toque."
          etiquetasDisponiveis={ETIQUETAS_AGORA_PARA_CLIENTE}
          aviso="A avaliação fica oculta até o cliente também avaliar ou após 72 h."
          aoEnviar={enviarAvaliacao}
        />
      ) : pedido.status === 'CONCLUIDO' ? (
        <p className="text-xs font-semibold text-combina-success-text">
          ✓ Você já avaliou {nomeCliente}
          {pedido.minhaAvaliacao ? ` (★ ${pedido.minhaAvaliacao.nota})` : ''}.
          {pedido.avaliacaoDoCliente ? ` Nota recebida: ★ ${pedido.avaliacaoDoCliente.nota}.` : ''}
        </p>
      ) : null}

      <Folha aberta={detalheAberto} aoFechar={() => setDetalheAberto(false)} titulo={`Pedido de ${nomeCliente}`}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-extrabold">{nomeCliente}</span>
              {pedido.clienteReputacao ? (
                <SeloNota
                  media={pedido.clienteReputacao.notaMedia}
                  total={pedido.clienteReputacao.totalAvaliacoes}
                  novoNoCombina={pedido.clienteReputacao.novoNoCombina}
                  modo="padrao"
                />
              ) : null}
            </div>
            <Selo cor={COR_STATUS[pedido.status]}>{STATUS_PEDIDO_AGORA[pedido.status]}</Selo>
          </div>

          <p className="text-sm text-combina-text-muted">
            {MODO_PEDIDO_AGORA[pedido.modo]}
            {typeof pedido.bairro === 'string' ? ` · ${pedido.bairro}` : pedido.bairro?.nome ? ` · ${pedido.bairro.nome}` : ''}
            {pedido.endereco ? ` · ${pedido.endereco}` : ''}
          </p>

          <ul className="flex flex-col gap-1.5 rounded-2xl bg-combina-background p-3 text-sm">
            {pedido.itens.map((i) => (
              <li key={i.id} className="flex items-baseline justify-between gap-2">
                <span>
                  <strong className="tabular-nums">{i.quantidade}×</strong> {i.nome}
                </span>
                <span className="tabular-nums text-combina-text-subtle">{formatarBRL(i.precoUnitario)}</span>
              </li>
            ))}
            <li className="mt-1 flex items-baseline justify-between border-t border-combina-border-base pt-2 font-extrabold">
              <span>Total</span>
              <span className="tabular-nums">{formatarBRL(pedido.total)}</span>
            </li>
          </ul>

          {pedido.minhaAvaliacao ? (
            <div className="rounded-2xl border border-combina-border-light p-3 text-sm">
              <p className="font-bold">Sua avaliação: ★ {pedido.minhaAvaliacao.nota}</p>
              {pedido.minhaAvaliacao.etiquetas.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {pedido.minhaAvaliacao.etiquetas.map((et) => (
                    <span key={et} className="rounded-full bg-combina-primary-light px-2.5 py-0.5 text-xs font-bold text-combina-primary-dark">
                      {rotuloEtiqueta(et)}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {podeAvaliar ? (
            <CartaoAvaliarRapido
              nomeAlvo={nomeCliente}
              subtitulo="Avalie este cliente em 10 segundos."
              etiquetasDisponiveis={ETIQUETAS_AGORA_PARA_CLIENTE}
              aviso="A avaliação fica oculta até o cliente também avaliar ou após 72 h."
              aoEnviar={enviarAvaliacao}
            />
          ) : null}
        </div>
      </Folha>
    </li>
  );
}

export function Fila({ pedidos, executar, silenciado, aoAlternarSom }: { pedidos: PedidoAgora[]; executar: Executar; silenciado: boolean; aoAlternarSom: () => void }) {
  const aguardando = pedidos.filter((p) => p.status === 'AGUARDANDO').sort((a, b) => (a.expiraEm ?? '').localeCompare(b.expiraEm ?? ''));
  const andamento = pedidos.filter((p) => EM_ANDAMENTO.has(p.status));
  const encerrados = pedidos.filter((p) => !EM_ANDAMENTO.has(p.status) && p.status !== 'AGUARDANDO');
  const agora = useRelogio(aguardando.length > 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-combina-text-muted">Novos pedidos chegam sozinhos, com som. Você tem 10 minutos para responder cada um.</p>
        <button type="button" onClick={aoAlternarSom} aria-pressed={!silenciado} className={botaoContorno}>
          <Icone nome="sino" tamanho={16} /> {silenciado ? 'Som silenciado' : 'Som ligado'}
        </button>
      </div>

      {pedidos.length === 0 ? <Vazio icone="inbox">Nenhum pedido por enquanto. Abra a loja e deixe esta tela aberta: o pedido aparece aqui na hora.</Vazio> : null}

      {aguardando.length > 0 ? (
        <section aria-label="Aguardando você" className="flex flex-col gap-3">
          <h3 className="font-display text-lg font-bold tracking-[-0.01em]">Aguardando você ({aguardando.length})</h3>
          <ul className="grid gap-3 md:grid-cols-2">{aguardando.map((p) => <CartaoPedido key={p.id} pedido={p} agora={agora} executar={executar} />)}</ul>
        </section>
      ) : null}

      {andamento.length > 0 ? (
        <section aria-label="Em andamento" className="flex flex-col gap-3">
          <h3 className="font-display text-lg font-bold tracking-[-0.01em]">Em andamento ({andamento.length})</h3>
          <ul className="grid gap-3 md:grid-cols-2">{andamento.map((p) => <CartaoPedido key={p.id} pedido={p} agora={agora} executar={executar} />)}</ul>
        </section>
      ) : null}

      {encerrados.length > 0 ? (
        <section aria-label="Encerrados" className="flex flex-col gap-3">
          <h3 className="font-display text-lg font-bold">Encerrados hoje ({encerrados.length})</h3>
          <ul className="flex flex-col gap-3">
            {encerrados.map((p) => (
              <ItemEncerrado key={p.id} pedido={p} executar={executar} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
