'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { toast } from '@/components/ui/toasts';
import { desativarCupomAdmin } from './actions';

const botao = 'inline-flex min-h-11 items-center justify-center rounded-full px-4 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary disabled:opacity-60';

/** Desativa um cupom abusivo (com confirmação nomeada). O fornecedor não consegue reativá-lo. */
export function DesativarCupomAdmin({ id, codigo }: { id: string; codigo: string }) {
  const roteador = useRouter();
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  async function confirmar() {
    setOcupado(true);
    const r = await desativarCupomAdmin(id);
    setOcupado(false);
    if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
    toast(`Cupom ${codigo} desativado.`);
    setAberto(false);
    roteador.refresh();
  }
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className={`${botao} border-[1.5px] border-combina-danger-text/40 bg-white text-combina-danger-text hover:bg-combina-danger-bg`}>Desativar</button>
      <Folha aberta={aberto} aoFechar={() => setAberto(false)} titulo={`Desativar ${codigo}?`}>
        <div className="flex flex-col gap-4">
          <p className="text-[15px]">O cupom <b>{codigo}</b> deixa de valer na hora e o fornecedor não consegue reativá-lo. Quem já usou não é afetado.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={ocupado} onClick={confirmar} className={`${botao} bg-combina-danger-text text-white`}>{ocupado ? 'Aguarde...' : 'Desativar cupom'}</button>
            <button type="button" onClick={() => setAberto(false)} className={`${botao} border-[1.5px] border-combina-border-focus bg-white`}>Voltar</button>
          </div>
        </div>
      </Folha>
    </>
  );
}
