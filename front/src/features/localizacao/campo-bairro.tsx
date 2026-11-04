'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { classeCampo } from '@/components/ui/campos';
import { buscarBairros, type BairroSugerido } from './actions';

interface Props {
  /** Código IBGE da cidade escolhida; sem ele o campo fica desligado (bairro depende da cidade). */
  municipioId: number | null;
  valor: string;
  aoMudar: (texto: string) => void;
  /** Nome do campo no formulário (o texto vai junto; a API acha ou cria o bairro pelo nome). */
  nome?: string;
  rotulo?: string;
  ajuda?: string;
}

/**
 * Bairro com sugestões (lista nativa `datalist`: setas e Enter por teclado, sem armadilha de foco).
 * O texto é livre: se o bairro ainda não existe, a API o cria na primeira vez que alguém o usa.
 */
export function CampoBairro({ municipioId, valor, aoMudar, nome = 'bairro', rotulo = 'Bairro (opcional)', ajuda }: Props) {
  const id = useId();
  const [opcoes, setOpcoes] = useState<BairroSugerido[]>([]);
  const pedido = useRef(0);

  useEffect(() => {
    if (!municipioId) return;
    const numero = ++pedido.current;
    const espera = setTimeout(async () => {
      const r = await buscarBairros(municipioId, valor);
      if (numero === pedido.current) setOpcoes(r);
    }, 250);
    return () => clearTimeout(espera);
  }, [municipioId, valor]);

  const lista = municipioId ? opcoes : [];
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-combina-dark">{rotulo}</label>
      <input
        id={id}
        name={nome}
        type="text"
        list={`${id}-lista`}
        maxLength={80}
        autoComplete="off"
        disabled={!municipioId}
        aria-describedby={`${id}-ajuda`}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        className={`${classeCampo} disabled:opacity-60`}
      />
      <datalist id={`${id}-lista`}>
        {lista.map((b) => (
          <option key={b.id} value={b.nome} />
        ))}
      </datalist>
      <p id={`${id}-ajuda`} className="text-[13px] leading-[18px] text-combina-text-muted">
        {municipioId ? (ajuda ?? 'Comece a digitar e escolha uma sugestão, ou escreva o seu bairro.') : 'Escolha a cidade primeiro.'}
      </p>
    </div>
  );
}
