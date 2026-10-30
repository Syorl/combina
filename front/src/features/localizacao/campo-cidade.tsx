'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { classeCampo } from '@/components/ui/campos';
import { buscarCidades, type Cidade } from './actions';

interface Props {
  /** Nome do campo escondido que leva o código IBGE no formulário (ex.: `municipioId`). */
  nome: string;
  rotulo: string;
  inicial?: { codigo: number; rotulo: string } | null;
  obrigatorio?: boolean;
  ajuda?: string;
  /** Chamado quando uma cidade é escolhida na lista. */
  aoEscolher?: (cidade: Cidade) => void;
}

const rotuloDe = (c: Cidade) => `${c.nome}, ${c.uf}`;

/**
 * Campo de cidade com autocomplete (padrão "combobox com lista" da WAI-ARIA): setas navegam, Enter escolhe,
 * Esc fecha. O valor enviado no formulário é só o código IBGE; o texto digitado não vale sem escolher da lista.
 */
export function CampoCidade({ nome, rotulo, inicial, obrigatorio, ajuda, aoEscolher }: Props) {
  const id = useId();
  const [texto, setTexto] = useState(inicial?.rotulo ?? '');
  const [codigo, setCodigo] = useState<number | null>(inicial?.codigo ?? null);
  const [opcoes, setOpcoes] = useState<Cidade[]>([]);
  const [aberto, setAberto] = useState(false);
  const [ativa, setAtiva] = useState(-1);
  const [buscando, setBuscando] = useState(false);
  const pedido = useRef(0);

  useEffect(() => {
    const termo = texto.trim();
    // Texto igual ao da cidade já escolhida não precisa de nova busca.
    if (codigo !== null && texto === (inicial?.rotulo ?? texto)) return;
    if (termo.length < 3) return; // sem busca; a lista fica vazia (ver `opcoesVisiveis`)
    const numero = ++pedido.current;
    const espera = setTimeout(async () => {
      setBuscando(true);
      const resultado = await buscarCidades(termo);
      if (numero !== pedido.current) return; // chegou uma busca mais nova
      setOpcoes(resultado);
      setAtiva(-1);
      setBuscando(false);
    }, 250);
    return () => clearTimeout(espera);
  }, [texto, codigo, inicial?.rotulo]);

  const escolher = (c: Cidade) => {
    setTexto(rotuloDe(c));
    setCodigo(c.codigoIbge);
    setAberto(false);
    setOpcoes([]);
    aoEscolher?.(c);
  };

  const idLista = `${id}-lista`;
  const mostrar = aberto && texto.trim().length >= 3;
  const opcoesVisiveis = texto.trim().length >= 3 ? opcoes : [];

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-combina-dark">{rotulo}</label>
      <input type="hidden" name={nome} value={codigo ?? ''} />
      {/* O texto escolhido volta no formulário só para reexibir a cidade se houver erro de validação. */}
      <input type="hidden" name={`${nome}Rotulo`} value={codigo ? texto : ''} />
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={mostrar}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={ativa >= 0 ? `${id}-op-${ativa}` : undefined}
        aria-describedby={`${id}-ajuda`}
        aria-required={obrigatorio}
        autoComplete="off"
        placeholder="Digite o nome da cidade"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setCodigo(null); // texto livre não vale: precisa escolher da lista
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setAberto(true);
            setAtiva((i) => Math.min(i + 1, opcoesVisiveis.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setAtiva((i) => Math.max(i - 1, 0));
          } else if (e.key === 'Enter' && mostrar && ativa >= 0 && opcoesVisiveis[ativa]) {
            e.preventDefault();
            escolher(opcoesVisiveis[ativa]);
          } else if (e.key === 'Escape') {
            setAberto(false);
          }
        }}
        className={classeCampo}
      />
      <p id={`${id}-ajuda`} className="text-[13px] leading-[18px] text-combina-text-muted">
        {ajuda ?? 'Digite pelo menos 3 letras e escolha a cidade na lista.'}
      </p>
      <ul
        id={idLista}
        role="listbox"
        aria-label={`Cidades para ${rotulo}`}
        hidden={!mostrar || opcoesVisiveis.length === 0}
        className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-auto rounded-xl border border-combina-border-base bg-white p-1 shadow-dropdown"
      >
        {opcoesVisiveis.map((c, i) => (
          <li
            key={c.codigoIbge}
            id={`${id}-op-${i}`}
            role="option"
            aria-selected={i === ativa}
            onMouseDown={(e) => {
              e.preventDefault();
              escolher(c);
            }}
            className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm ${i === ativa ? 'bg-combina-primary-light font-bold text-combina-primary-dark' : 'text-combina-dark hover:bg-combina-background'}`}
          >
            <span>{rotuloDe(c)}</span>
            {c.capital ? <span className="text-xs text-combina-text-muted">capital</span> : null}
          </li>
        ))}
      </ul>
      <p role="status" aria-live="polite" className="sr-only">
        {buscando ? 'Buscando cidades' : mostrar ? (opcoesVisiveis.length === 0 ? 'Nenhuma cidade encontrada' : `${opcoesVisiveis.length} ${opcoesVisiveis.length === 1 ? 'cidade encontrada' : 'cidades encontradas'}`) : ''}
      </p>
    </div>
  );
}
