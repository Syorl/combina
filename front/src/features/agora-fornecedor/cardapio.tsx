'use client';
/* eslint-disable @next/next/no-img-element -- as fotos vêm da rota própria /arquivos/agora, já otimizadas pela API */

import { useEffect, useState } from 'react';
import { Alerta, Botao, Campo } from '@/components/ui/campos';
import { CampoMoeda } from '@/components/ui/campos-mascarados';
import { CampoHora } from '@/components/ui/campo-hora';
import { CampoNumero } from '@/components/ui/campo-numero';
import { BotaoArquivo } from '@/components/ui/campo-arquivo';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { Selecao } from '@/components/ui/selecao';
import { Selo, Vazio } from '@/components/ui/blocos';
import { toast } from '@/components/ui/toasts';
import { formatarBRL } from '@/lib/formatar';
import { CATEGORIAS_AGORA, type CategoriaAgora, type ItemAgora, type TipoItemAgora } from '@/types/agora';
import { atualizarItem, criarItem, pausarItem, removerItem, type EntradaItem } from './actions';
import { botaoContorno, botaoPerigo, botaoPrimario, fotoSrc, type Executar } from './util';

const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
const OPCOES_CATEGORIA = Object.entries(CATEGORIAS_AGORA) as Array<[CategoriaAgora, string]>;

/** Envia a foto pelo BFF (mesma origem, sem token no navegador). Devolve a mensagem de erro, se houver. */
async function enviarFoto(itemId: string, arquivo: File): Promise<string | null> {
  const corpo = new FormData();
  corpo.set('arquivo', arquivo);
  try {
    const r = await fetch(`/bff/agora/itens/${itemId}/foto`, { method: 'POST', body: corpo });
    if (r.ok) return null;
    return ((await r.json()) as { erro?: string }).erro ?? 'Não foi possível enviar a foto.';
  } catch {
    return 'Falha de conexão ao enviar a foto.';
  }
}

function FormItem({ tipo, item, aoSalvar, aoFechar }: { tipo: TipoItemAgora; item: ItemAgora | null; aoSalvar: () => void; aoFechar: () => void }) {
  const reserva = tipo === 'RESERVA';
  const [nome, setNome] = useState(item?.nome ?? '');
  const [descricao, setDescricao] = useState(item?.descricao ?? '');
  const [preco, setPreco] = useState(item?.preco ?? '');
  const [unidade, setUnidade] = useState(item?.unidade ?? (reserva ? 'pessoa' : 'un'));
  const [categoria, setCategoria] = useState<CategoriaAgora>(item?.categoria ?? (reserva ? 'RESERVA_BAR' : 'COMIDA'));
  const [preparo, setPreparo] = useState(String(item?.tempoPreparoMin ?? (reserva ? 0 : 20)));
  const [estoque, setEstoque] = useState(item?.estoqueDia != null ? String(item.estoqueDia) : '');
  const [horarios, setHorarios] = useState<string[]>(item?.horarios?.length ? item.horarios : reserva ? ['19:00'] : []);
  const [vagas, setVagas] = useState(item?.vagasPorHorario != null ? String(item.vagasPorHorario) : '');
  const [foto, setFoto] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [erro, setErro] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!foto) return;
    const url = URL.createObjectURL(foto);
    const t = setTimeout(() => setPrevia(url), 0);
    return () => {
      clearTimeout(t);
      URL.revokeObjectURL(url);
    };
  }, [foto]);

  function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;
    if (!TIPOS_FOTO.includes(arquivo.type)) return setErro('Formato não aceito. Use JPG, PNG ou WebP.');
    if (arquivo.size > MAX_BYTES) return setErro('A imagem deve ter no máximo 5 MB.');
    setErro(undefined);
    setFoto(arquivo);
  }

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(undefined);
    setOcupado(true);
    const entrada: EntradaItem = { tipo, nome, descricao, preco, unidade, categoria, tempoPreparoMin: Number(preparo || 0), estoqueDia: estoque, horarios, vagasPorHorario: vagas };
    let id = item?.id ?? '';
    if (item) {
      const r = await atualizarItem(item.id, entrada);
      if (!r.ok) {
        setOcupado(false);
        return setErro(r.erro);
      }
    } else {
      const r = await criarItem(entrada);
      if (!r.ok) {
        setOcupado(false);
        return setErro(r.erro);
      }
      id = r.dados.id;
    }
    let avisoFoto: string | null = null;
    if (foto) avisoFoto = await enviarFoto(id, foto);
    setOcupado(false);
    if (avisoFoto) toast(`Item salvo, mas a foto não foi enviada: ${avisoFoto}`, { tipo: 'erro' });
    else toast(item ? 'Item salvo.' : 'Item criado.');
    aoSalvar();
    aoFechar();
  }

  const fotoAtual = previa ?? fotoSrc(item?.fotoUrl);

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Alerta erro={erro} />
      <div className="flex items-center gap-3">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-combina-background text-combina-text-muted">
          {fotoAtual ? <img src={fotoAtual} alt="Foto do item" className="size-full object-cover" /> : <Icone nome="camera" tamanho={28} />}
        </div>
        <BotaoArquivo id="agora-foto" accept="image/jpeg,image/png,image/webp" onChange={escolherFoto} rotulo={fotoAtual ? 'Trocar foto' : 'Adicionar foto'} icone={<Icone nome="camera" tamanho={16} />} />
      </div>
      <Campo id="agora-nome" rotulo={reserva ? 'Nome da reserva (ex.: Mesa para 4)' : 'Nome do item'} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} required />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="agora-descricao" className="text-sm font-semibold">Descrição (opcional)</label>
        <textarea id="agora-descricao" rows={2} maxLength={300} value={descricao} onChange={(e) => setDescricao(e.target.value)} className="w-full resize-none rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoMoeda id="agora-preco" rotulo={reserva ? 'Valor por pessoa (R$)' : 'Preço (R$)'} value={preco} onChange={(e) => setPreco(e.target.value)} required />
        <Campo id="agora-unidade" rotulo="Unidade" ajuda="Ex.: un, pizza grande, fardo 12 latas." value={unidade} onChange={(e) => setUnidade(e.target.value)} maxLength={40} required />
      </div>
      <Selecao id="agora-categoria" rotulo="Categoria" opcoes={OPCOES_CATEGORIA} value={categoria} aoMudar={(v) => setCategoria(v as CategoriaAgora)} />
      <div className="grid gap-4 sm:grid-cols-2">
        {reserva ? null : <CampoNumero id="agora-preparo" rotulo="Tempo de preparo" sufixo="min" min={0} max={480} step={5} value={preparo} onChange={setPreparo} />}
        <CampoNumero id="agora-estoque" rotulo={reserva ? 'Limite de reservas no dia' : 'Estoque do dia'} ajuda="Deixe vazio para não ter limite." min={0} max={100000} value={estoque} onChange={setEstoque} />
      </div>

      {reserva ? (
        <fieldset className="flex flex-col gap-3 rounded-2xl bg-combina-background p-4">
          <legend className="px-1 text-sm font-bold">Horários e vagas</legend>
          <CampoNumero id="agora-vagas" rotulo="Vagas por horário (pessoas)" min={1} max={500} value={vagas} onChange={setVagas} required />
          <ul className="flex flex-col gap-2">
            {horarios.map((h, i) => (
              <li key={i} className="flex items-end gap-2">
                <div className="flex-1"><CampoHora id={`agora-horario-${i}`} rotulo={`Horário ${i + 1}`} value={h} onChange={(v) => setHorarios((atual) => atual.map((x, j) => (j === i ? v : x)))} /></div>
                <button type="button" aria-label={`Remover horário ${i + 1}`} onClick={() => setHorarios((atual) => atual.filter((_, j) => j !== i))} className="flex size-11 items-center justify-center rounded-full text-combina-danger-text hover:bg-combina-danger-bg">
                  <Icone nome="lixeira" tamanho={18} />
                </button>
              </li>
            ))}
          </ul>
          {horarios.length < 24 ? <button type="button" onClick={() => setHorarios((atual) => [...atual, '20:00'])} className={`${botaoContorno} self-start`}><Icone nome="mais" tamanho={16} /> Adicionar horário</button> : null}
        </fieldset>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Botao carregando={ocupado}>{item ? 'Salvar alterações' : reserva ? 'Criar reserva' : 'Criar item'}</Botao>
        <button type="button" onClick={aoFechar} className={botaoContorno}>Cancelar</button>
      </div>
    </form>
  );
}

function CartaoItem({ item, executar, aoEditar }: { item: ItemAgora; executar: Executar; aoEditar: () => void }) {
  const [removendo, setRemovendo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const src = fotoSrc(item.fotoUrl);
  const reserva = item.tipo === 'RESERVA';
  async function rodar(acao: Parameters<Executar>[0]) {
    setOcupado(true);
    await executar(acao, ['itens']);
    setOcupado(false);
  }
  return (
    <li className={`flex flex-col gap-3 rounded-[18px] border border-combina-border-base bg-combina-surface p-4 ${item.ativo ? '' : 'opacity-80'}`}>
      <div className="flex gap-3">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-combina-background text-combina-text-muted">
          {src ? <img src={src} alt={`Foto de ${item.nome}`} loading="lazy" className="size-full object-cover" /> : <Icone nome={reserva ? 'calendario' : 'caixa'} tamanho={28} />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h4 className="min-w-0 break-words text-base font-display font-bold">{item.nome}</h4>
            {item.ativo ? null : <Selo cor="cinza">Pausado</Selo>}
          </div>
          <p className="text-sm text-combina-text-muted">{CATEGORIAS_AGORA[item.categoria]} · {item.unidade}</p>
          <p className="font-display text-lg font-semibold tabular-nums">{formatarBRL(item.preco)}</p>
        </div>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-combina-text-subtle">
        {reserva ? null : <span>Preparo: {item.tempoPreparoMin} min</span>}
        <span>{item.estoqueDia === null ? 'Sem limite de estoque' : item.estoqueDia === 0 ? 'Esgotado hoje' : `Estoque hoje: ${item.estoqueDia}`}</span>
        {reserva && item.vagasPorHorario ? <span>{item.vagasPorHorario} vagas por horário</span> : null}
      </p>
      {reserva && item.horarios?.length ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Horários">
          {item.horarios.map((h) => <li key={h} className="rounded-full bg-combina-primary-light px-3 py-1 text-sm font-bold tabular-nums text-combina-primary-dark">{h}</li>)}
        </ul>
      ) : null}
      <div className="flex flex-wrap gap-2 border-t border-combina-border-light pt-3">
        <button type="button" onClick={aoEditar} className={botaoContorno}><Icone nome="lapis" tamanho={16} /> Editar</button>
        <button type="button" disabled={ocupado} onClick={() => rodar(() => pausarItem(item.id, !item.ativo))} className={botaoContorno}>{item.ativo ? 'Pausar' : 'Voltar ao cardápio'}</button>
        <button type="button" onClick={() => setRemovendo(true)} className={botaoPerigo}><Icone nome="lixeira" tamanho={16} /> Remover</button>
      </div>
      <Folha aberta={removendo} aoFechar={() => setRemovendo(false)} titulo="Remover item">
        <div className="flex flex-col gap-4">
          <p className="text-[15px]">Remover <b>{item.nome}</b> do cardápio? Pedidos já feitos continuam com o preço de quando foram pedidos.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={botaoPerigo} onClick={async () => { const e = await executar(() => removerItem(item.id), ['itens'], true); if (!e) setRemovendo(false); }}>Remover item</button>
            <button type="button" onClick={() => setRemovendo(false)} className={botaoContorno}>Voltar</button>
          </div>
        </div>
      </Folha>
    </li>
  );
}

export function Cardapio({ itens, executar, aoMudar }: { itens: ItemAgora[]; executar: Executar; aoMudar: () => void }) {
  const [form, setForm] = useState<{ tipo: TipoItemAgora; item: ItemAgora | null } | null>(null);
  const produtos = itens.filter((i) => i.tipo === 'PRODUTO');
  const reservas = itens.filter((i) => i.tipo === 'RESERVA');
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setForm({ tipo: 'PRODUTO', item: null })} className={botaoPrimario}><Icone nome="mais" tamanho={16} /> Novo item</button>
        <button type="button" onClick={() => setForm({ tipo: 'RESERVA', item: null })} className={botaoContorno}><Icone nome="calendario" tamanho={16} /> Nova reserva de mesa</button>
      </div>

      <section aria-label="Itens de pronta entrega" className="flex flex-col gap-3">
        <h3 className="text-lg font-display font-bold">Pronta entrega ({produtos.length})</h3>
        {produtos.length === 0 ? <Vazio icone="caixa">Cadastre o que você consegue entregar ou servir hoje. Com foto e preço, o cliente decide mais rápido.</Vazio> : <ul className="grid gap-3 md:grid-cols-2">{produtos.map((i) => <CartaoItem key={i.id} item={i} executar={executar} aoEditar={() => setForm({ tipo: i.tipo, item: i })} />)}</ul>}
      </section>

      <section aria-label="Reservas de mesa" className="flex flex-col gap-3">
        <h3 className="text-lg font-display font-bold">Reservas de mesa ({reservas.length})</h3>
        {reservas.length === 0 ? <Vazio icone="calendario">Tem bar ou restaurante? Crie reservas com horários e vagas para hoje.</Vazio> : <ul className="grid gap-3 md:grid-cols-2">{reservas.map((i) => <CartaoItem key={i.id} item={i} executar={executar} aoEditar={() => setForm({ tipo: i.tipo, item: i })} />)}</ul>}
      </section>

      <Folha aberta={form !== null} aoFechar={() => setForm(null)} titulo={form?.item ? 'Editar item' : form?.tipo === 'RESERVA' ? 'Nova reserva de mesa' : 'Novo item'}>
        {form ? <FormItem key={form.item?.id ?? form.tipo} tipo={form.tipo} item={form.item} aoSalvar={aoMudar} aoFechar={() => setForm(null)} /> : null}
      </Folha>
    </div>
  );
}
