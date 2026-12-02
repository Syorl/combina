'use client';

import { m } from 'motion/react';
import { useState, useTransition } from 'react';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { AcaoDesfazivel } from '@/components/ui/desfazer';
import { Selo, classeBotao, classeBotaoSecundario } from '@/components/ui/blocos';
import { CampoNumero } from '@/components/ui/campo-numero';
import { Campo } from '@/components/ui/campos';
import { CaixaMarcar } from '@/components/ui/controles';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { MOLA } from '@/components/ui/movimento';
import { toast } from '@/components/ui/toasts';
import { formatarBRL, paraCampoBRL } from '@/lib/formatar';
import type { EstadoForm } from '@/types/auth';
import type { Pacote } from '@/types/dominio';
import { alternarPacote, atualizarPacote, criarPacote, excluirPacote, reordenarPacotes } from './actions';

export const MAX_PACOTES = 10;

export const faixaConvidados = (p: Pick<Pacote, 'convidadosMin' | 'convidadosMax'>) =>
  p.convidadosMin && p.convidadosMax ? `${p.convidadosMin} a ${p.convidadosMax} convidados` : p.convidadosMax ? `até ${p.convidadosMax} convidados` : p.convidadosMin ? `a partir de ${p.convidadosMin} convidados` : null;

function FormPacote({ acao, pacote, enviar }: { acao: (e: EstadoForm, d: FormData) => Promise<EstadoForm>; pacote?: Pacote; enviar: string }) {
  return (
    <FormAcao acao={acao} enviar={enviar} rascunho={pacote ? `pacote-${pacote.id}` : 'pacote-novo'}>
      {(estado) => {
        const v = (k: string, padrao: string) => estado.campos?.[k] ?? padrao;
        return (
          <>
            <Campo rotulo="Nome do pacote" id="nome" required maxLength={100} defaultValue={v('nome', pacote?.nome ?? '')} placeholder="Ex.: Festa completa" />
            <AreaTexto rotulo="O que é este pacote" id="descricao" required rows={3} defaultValue={v('descricao', pacote?.descricao ?? '')} />
            <Campo rotulo="Preço a partir de (R$)" id="precoAPartirDe" required inputMode="decimal" defaultValue={v('precoAPartirDe', paraCampoBRL(pacote?.precoAPartirDe))} placeholder="2.500,00" ajuda="O valor mínimo; a proposta final sai depois do pedido." />
            <div className="grid grid-cols-2 gap-3">
              <CampoNumero rotulo="Mínimo de convidados" id="convidadosMin" min={0} step={10} defaultValue={v('convidadosMin', pacote?.convidadosMin?.toString() ?? '')} />
              <CampoNumero rotulo="Máximo de convidados" id="convidadosMax" min={1} step={10} defaultValue={v('convidadosMax', pacote?.convidadosMax?.toString() ?? '')} />
            </div>
            <AreaTexto rotulo="O que está incluso (um item por linha)" id="itensInclusos" rows={4} defaultValue={v('itensInclusos', pacote?.itensInclusos.join('\n') ?? '')} placeholder={'Montagem e desmontagem\nEquipe de 4 garçons'} />
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
              <CaixaMarcar name="ativo" defaultChecked={estado.campos ? estado.campos.ativo === 'on' : (pacote?.ativo ?? true)} />
              Mostrar na minha loja
            </label>
          </>
        );
      }}
    </FormAcao>
  );
}

/**
 * Pacotes do fornecedor em ordem de exibição. Reordenar: arrastar o cartão (computador) ou os botões ↑/↓ (teclado,
 * toque e leitores de tela; WCAG 2.5.7). A troca é otimista, anima por `layout` e desfaz com aviso se a API recusar.
 */
export function ListaPacotes({ pacotes }: { pacotes: Pacote[] }) {
  const [lista, setLista] = useState(pacotes);
  const [base, setBase] = useState(pacotes);
  const [editando, setEditando] = useState<Pacote | 'novo' | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  const [anuncio, setAnuncio] = useState('');

  // Quando o servidor manda uma lista nova (criou, excluiu, ativou), ela passa a valer.
  if (pacotes !== base) {
    setBase(pacotes);
    setLista(pacotes);
  }

  function gravar(nova: Pacote[], frase: string) {
    const anterior = lista;
    setLista(nova);
    setAnuncio(frase);
    const ordemAtual = Object.fromEntries(anterior.map((p, i) => [p.id, i]));
    iniciar(async () => {
      const r = await reordenarPacotes(nova.map((p) => p.id), ordemAtual);
      if (!r.ok) {
        setLista(anterior);
        toast(r.erro ?? 'Não foi possível salvar a nova ordem.', { tipo: 'erro' });
      }
    });
  }

  function mover(id: string, delta: number) {
    const i = lista.findIndex((p) => p.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= lista.length) return;
    const nova = [...lista];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    gravar(nova, `${nova[j].nome} agora é o ${j + 1}º de ${nova.length}.`);
  }

  function soltarSobre(alvo: string) {
    if (!arrastando || arrastando === alvo) return;
    const nova = lista.filter((p) => p.id !== arrastando);
    const j = nova.findIndex((p) => p.id === alvo);
    const item = lista.find((p) => p.id === arrastando)!;
    const destino = lista.findIndex((p) => p.id === alvo) > lista.findIndex((p) => p.id === arrastando) ? j + 1 : j;
    nova.splice(destino, 0, item);
    gravar(nova, `${item.nome} agora é o ${destino + 1}º de ${nova.length}.`);
  }

  const cheio = lista.length >= MAX_PACOTES;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-combina-text-muted">
          <strong className="text-combina-dark">{lista.length} de {MAX_PACOTES}</strong> pacotes. A ordem aqui é a ordem na sua loja.
        </p>
        <button type="button" onClick={() => setEditando('novo')} disabled={cheio} title={cheio ? 'Você já tem 10 pacotes, o máximo.' : undefined} className={`${classeBotao} disabled:opacity-50`}>
          <Icone nome="mais" tamanho={18} /> Novo pacote
        </button>
      </div>

      {lista.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-3xl border-[1.5px] border-dashed border-combina-border-focus bg-combina-surface p-6">
          <p className="max-w-prose text-[15px] leading-[22px] text-combina-text-subtle">
            Pacotes mostram ao organizador o que você oferece e a partir de quanto, antes mesmo do pedido. Lojas com 2 a 4 pacotes recebem pedidos mais certeiros.
          </p>
          <button type="button" onClick={() => setEditando('novo')} className={classeBotaoSecundario}>Criar o primeiro pacote</button>
        </div>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Pacotes, na ordem da loja">
          {lista.map((p, i) => {
            const faixa = faixaConvidados(p);
            return (
              <m.li key={p.id} layout="position" transition={MOLA}>
                {/* Arraste nativo do HTML num div comum (no m.li, onDragStart seria o gesto do Motion). */}
                <div
                  draggable
                  onDragStart={(e) => { setArrastando(p.id); e.dataTransfer.effectAllowed = 'move'; }}
                  onDragEnd={() => setArrastando(null)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); soltarSobre(p.id); }}
                  className={`flex gap-3 rounded-[18px] border border-combina-border-base p-4 transition-shadow md:p-5 ${arrastando === p.id ? 'opacity-60 shadow-dropdown' : ''} ${p.ativo ? 'bg-combina-surface' : 'bg-combina-background'}`}
                >
                <span aria-hidden="true" className="hidden cursor-grab select-none flex-col justify-center text-combina-text-muted md:flex" title="Arraste para reordenar">
                  <svg width="14" height="22" viewBox="0 0 14 22" fill="currentColor"><circle cx="4" cy="5" r="1.6" /><circle cx="10" cy="5" r="1.6" /><circle cx="4" cy="11" r="1.6" /><circle cx="10" cy="11" r="1.6" /><circle cx="4" cy="17" r="1.6" /><circle cx="10" cy="17" r="1.6" /></svg>
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-[17px] font-display font-bold leading-[22px]">{p.nome}</h3>
                      <p className="text-sm">a partir de <strong className="text-base">{formatarBRL(p.precoAPartirDe)}</strong>{faixa ? <span className="text-combina-text-muted"> · {faixa}</span> : null}</p>
                    </div>
                    <Selo cor={p.ativo ? 'verde' : 'cinza'}>{p.ativo ? 'Na loja' : 'Pausado'}</Selo>
                  </div>
                  <p className="line-clamp-2 text-sm text-combina-text-subtle">{p.descricao}</p>
                  {p.itensInclusos.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {p.itensInclusos.slice(0, 4).map((it) => <li key={it} className="rounded-full bg-combina-background px-2.5 py-1 text-xs font-semibold">{it}</li>)}
                      {p.itensInclusos.length > 4 ? <li className="px-1 py-1 text-xs text-combina-text-muted">+{p.itensInclusos.length - 4}</li> : null}
                    </ul>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button type="button" onClick={() => setEditando(p)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold hover:bg-combina-background"><Icone nome="lapis" tamanho={16} /> Editar</button>
                    <AcaoDesfazivel acao={alternarPacote.bind(null, p.id, !p.ativo)} inversa={alternarPacote.bind(null, p.id, p.ativo)} rotulo={p.ativo ? 'Pausar' : 'Mostrar na loja'} mensagem={p.ativo ? 'Pacote pausado: saiu da sua loja.' : 'Pacote de volta na sua loja.'} icone={false} />
                    <AcaoConfirmada acao={excluirPacote.bind(null, p.id)} rotulo="Excluir" perigo confirmacao={`Excluir o pacote "${p.nome}"? Pedidos já feitos com ele continuam valendo.`} />
                    <span className="ml-auto flex gap-1">
                      <button type="button" onClick={() => mover(p.id, -1)} disabled={i === 0} aria-label={`Subir ${p.nome}`} className="flex size-11 items-center justify-center rounded-full hover:bg-combina-background disabled:opacity-30"><Icone nome="seta" tamanho={16} className="-rotate-90" /></button>
                      <button type="button" onClick={() => mover(p.id, 1)} disabled={i === lista.length - 1} aria-label={`Descer ${p.nome}`} className="flex size-11 items-center justify-center rounded-full hover:bg-combina-background disabled:opacity-30"><Icone nome="seta" tamanho={16} className="rotate-90" /></button>
                    </span>
                  </div>
                </div>
                </div>
              </m.li>
            );
          })}
        </ol>
      )}
      <p className="sr-only" aria-live="polite">{anuncio}</p>

      <Folha aberta={editando !== null} aoFechar={() => setEditando(null)} titulo={editando === 'novo' ? 'Novo pacote' : editando ? `Editar ${editando.nome}` : ''}>
        {editando === 'novo' ? <FormPacote acao={criarPacote.bind(null, lista.length)} enviar="Criar pacote" /> : editando ? <FormPacote acao={atualizarPacote.bind(null, editando.id)} pacote={editando} enviar="Salvar pacote" /> : null}
      </Folha>
    </div>
  );
}
