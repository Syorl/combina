'use client';

import { useState } from 'react';
import { Alerta, Botao } from '@/components/ui/campos';
import { CampoMoeda } from '@/components/ui/campos-mascarados';
import { CampoNumero } from '@/components/ui/campo-numero';
import { Interruptor } from '@/components/ui/controles';
import { Secao } from '@/components/ui/blocos';
import { mascararMoedaDaApi } from '@/lib/mascaras';
import type { DisponibilidadeAgora } from '@/types/agora';
import { salvarLoja, type EntradaLoja } from './actions';
import type { Executar } from './util';

export function entradaDaLoja(d: DisponibilidadeAgora, aberto: boolean, horas: number): EntradaLoja {
  return {
    aberto,
    horas,
    raioKm: d.raioKm,
    capacidadePedidosSimultaneos: d.capacidadePedidosSimultaneos,
    entrega: d.entrega,
    retirada: d.retirada,
    taxaEntrega: mascararMoedaDaApi(d.taxaEntrega ?? ''),
    pedidoMinimo: d.pedidoMinimo ? mascararMoedaDaApi(d.pedidoMinimo) : '',
  };
}

/** Ajustes da loja: raio, capacidade, entrega/retirada, taxa e pedido mínimo. Salvar não muda se está aberta ou fechada. */
export function AjustesLoja({ disp, horas, executar }: { disp: DisponibilidadeAgora; horas: number; executar: Executar }) {
  const [raio, setRaio] = useState(String(disp.raioKm));
  const [capacidade, setCapacidade] = useState(String(disp.capacidadePedidosSimultaneos));
  const [entrega, setEntrega] = useState(disp.entrega);
  const [retirada, setRetirada] = useState(disp.retirada);
  const [taxa, setTaxa] = useState(mascararMoedaDaApi(disp.taxaEntrega ?? ''));
  const [minimo, setMinimo] = useState(disp.pedidoMinimo ? mascararMoedaDaApi(disp.pedidoMinimo) : '');
  const [erro, setErro] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(undefined);
    setOcupado(true);
    const falha = await executar(
      () => salvarLoja({ aberto: disp.aberto, horas, raioKm: Number(raio), capacidadePedidosSimultaneos: Number(capacidade), entrega, retirada, taxaEntrega: entrega ? taxa : '', pedidoMinimo: minimo }),
      ['loja'],
      true,
    );
    setOcupado(false);
    if (falha) setErro(falha);
  }

  return (
    <Secao titulo="Ajustes da loja" descricao="Valem para os próximos pedidos. Dá para mudar a qualquer momento.">
      <form onSubmit={salvar} className="flex flex-col gap-5">
        <Alerta erro={erro} />
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoNumero id="agora-raio" rotulo="Raio de atendimento" sufixo="km" min={1} max={30} value={raio} onChange={setRaio} required />
          <CampoNumero id="agora-capacidade" rotulo="Pedidos ao mesmo tempo" ajuda="Passou disso, a loja some da lista até liberar vaga." min={1} max={20} value={capacidade} onChange={setCapacidade} required />
        </div>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-semibold">Como o cliente recebe</legend>
          <Interruptor rotulo="Entrega" descricao="Você leva até o cliente." checked={entrega} onChange={(e) => setEntrega(e.target.checked)} />
          <Interruptor rotulo="Retirada" descricao="O cliente busca no local." checked={retirada} onChange={(e) => setRetirada(e.target.checked)} />
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          {entrega ? <CampoMoeda id="agora-taxa" rotulo="Taxa de entrega (R$)" ajuda="Deixe vazio para entrega grátis." value={taxa} onChange={(e) => setTaxa(e.target.value)} /> : null}
          <CampoMoeda id="agora-minimo" rotulo="Pedido mínimo (R$)" ajuda="Opcional." value={minimo} onChange={(e) => setMinimo(e.target.value)} />
        </div>
        <div>
          <Botao carregando={ocupado}>Salvar ajustes</Botao>
        </div>
      </form>
    </Secao>
  );
}
