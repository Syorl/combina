'use client';

import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { Folha } from './folha';
import { Icone, type NomeIcone } from './icones';

export interface OpcaoSelecao {
  valor: string;
  rotulo: string;
  icone?: NomeIcone | false;
}

export type EntradaOpcaoSelecao =
  | OpcaoSelecao
  | readonly [string, string]
  | readonly [string, string, NomeIcone | false | undefined];

const ICONES_PADRAO: Record<string, NomeIcone> = {
  ORGANIZADOR: 'calendario',
  FORNECEDOR: 'loja',
  ADMIN: 'escudo',
  BUFFET: 'loja',
  BEBIDAS: 'caixa',
  DECORACAO: 'estrela',
  FOTOGRAFIA: 'camera',
  VIDEO: 'camera',
  MUSICA: 'sino',
  ESPACO: 'casa',
  CERIMONIAL: 'calendario',
  OUTROS: 'lista',
  PENDENTE: 'calendario',
  EM_ANDAMENTO: 'lapis',
  CONCLUIDA: 'check',
  SPAM: 'inbox',
  CONTEUDO_OFENSIVO: 'alerta',
  FRAUDE: 'escudo',
  INFORMACAO_FALSA: 'olho',
  ATRASO: 'calendario',
  NAO_COMPARECEU: 'alerta',
  SERVICO_INCOMPLETO: 'lista',
  QUALIDADE_DIVERGENTE: 'estrela',
  COBRANCA_INDEVIDA: 'carteira',
  Casamento: 'estrela',
  Aniversário: 'calendario',
  Formatura: 'usuarios',
  Corporativo: 'monitor',
  Batizado: 'casa',
  'Chá de bebê': 'casa',
  Infantil: 'estrela',
};

function normalizarOpcao(entrada: EntradaOpcaoSelecao): OpcaoSelecao {
  if (Array.isArray(entrada)) {
    const [valor, rotulo, icone] = entrada;
    return {
      valor,
      rotulo,
      icone: icone !== undefined ? icone : ICONES_PADRAO[valor],
    };
  }
  const obj = entrada as OpcaoSelecao;
  return {
    valor: obj.valor,
    rotulo: obj.rotulo,
    icone: obj.icone !== undefined ? obj.icone : ICONES_PADRAO[obj.valor],
  };
}

function normalizarTextoBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

export interface PropsSelecao {
  id: string;
  name?: string;
  rotulo: string;
  opcoes: ReadonlyArray<EntradaOpcaoSelecao>;
  /** Texto da opção vazia (quando opcional) ou placeholder inicial (quando `required`). */
  vazio?: string;
  value?: string;
  defaultValue?: string;
  required?: boolean;
  disabled?: boolean;
  /** Usa controle segmentado (pílulas lado a lado) para 2–3 opções curtas. */
  segmentado?: boolean;
  ajuda?: string;
  'aria-describedby'?: string;
  aoMudar?: (valor: string) => void;
  onChange?: (evento: { target: { value: string; name: string } }) => void;
}

/**
 * Caixa de seleção no padrão visual do Combina:
 * - Modo segmentado (`segmentado` ou 2–3 opções curtas sem `vazio`): pílulas lado a lado (`radiogroup`).
 * - Modo lista (`combobox` + `listbox`): botão em pílula com seta, dropdown em vidro com Motion no desktop
 *   e folha inferior (`<Folha>`) no celular (< 768 px), com teclado completo e suporte a Server Actions.
 */
export function Selecao({
  id,
  name,
  rotulo,
  opcoes,
  vazio,
  value,
  defaultValue,
  required,
  disabled,
  segmentado,
  ajuda,
  'aria-describedby': ariaDescribedBy,
  aoMudar,
  onChange,
}: PropsSelecao) {
  const idUnico = useId();
  const idRotulo = `${id}-rotulo-${idUnico}`;
  const idLista = `${id}-lista-${idUnico}`;
  const nomeCampo = name ?? id;

  const opcoesBase = opcoes.map(normalizarOpcao);
  const usarSegmentado =
    segmentado ?? (vazio === undefined && opcoesBase.length >= 2 && opcoesBase.length <= 3 && opcoesBase.every((o) => o.rotulo.length <= 18));

  // Quando há `vazio` e o campo não é obrigatório, a opção vazia entra no topo da lista para permitir limpar o filtro.
  // Mesmo quando `required` é true, se `vazio` foi passado, mantemos apenas as opções válidas na lista para escolha.
  const opcoesLista: OpcaoSelecao[] =
    vazio !== undefined && !required
      ? [{ valor: '', rotulo: vazio, icone: false }, ...opcoesBase]
      : opcoesBase;

  const calcularInicial = () => {
    if (value !== undefined) return String(value);
    if (defaultValue !== undefined) return String(defaultValue);
    if (vazio !== undefined) return '';
    return opcoesBase[0]?.valor ?? '';
  };

  const [valorInterno, setValorInterno] = useState<string>(calcularInicial);
  const [ultimoDefault, setUltimoDefault] = useState(defaultValue);
  if (defaultValue !== ultimoDefault) {
    setUltimoDefault(defaultValue);
    if (value === undefined && defaultValue !== undefined) {
      setValorInterno(String(defaultValue));
    }
  }

  const valorAtual = value !== undefined ? String(value) : valorInterno;

  const [aberto, setAberto] = useState(false);
  const [indiceAtivo, setIndiceAtivo] = useState<number>(-1);
  const [ehCelular, setEhCelular] = useState(false);

  const conteinerRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const inputOcultoRef = useRef<HTMLInputElement>(null);
  const itensRef = useRef<Array<HTMLLIElement | null>>([]);
  const bufferBuscaRef = useRef<{ texto: string; timer: ReturnType<typeof setTimeout> | null }>({
    texto: '',
    timer: null,
  });

  const movimentoReduzido = useReducedMotion();

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const atualizar = () => setEhCelular(mq.matches);
    atualizar();
    mq.addEventListener('change', atualizar);
    return () => mq.removeEventListener('change', atualizar);
  }, []);

  // Suporte à restauração de rascunho (`src/lib/rascunho.ts`), que dispara evento `input` no elemento do form.
  useEffect(() => {
    const el = inputOcultoRef.current;
    if (!el) return;
    const aoRestaurar = () => {
      const novo = el.value;
      setValorInterno(novo);
      aoMudar?.(novo);
      onChange?.({ target: { value: novo, name: nomeCampo } });
    };
    el.addEventListener('input', aoRestaurar);
    return () => el.removeEventListener('input', aoRestaurar);
  }, [aoMudar, nomeCampo, onChange]);

  // Fecha o dropdown desktop ao clicar fora.
  useEffect(() => {
    if (!aberto || ehCelular) return;
    const aoClicarFora = (e: MouseEvent) => {
      if (conteinerRef.current && !conteinerRef.current.contains(e.target as Node)) {
        setAberto(false);
      }
    };
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [aberto, ehCelular]);

  // Mantém a opção destacada visível na rolagem da lista.
  useEffect(() => {
    if (!aberto || indiceAtivo < 0) return;
    itensRef.current[indiceAtivo]?.scrollIntoView({ block: 'nearest' });
  }, [aberto, indiceAtivo]);

  const selecionarValor = (novoValor: string, fecharLista = true) => {
    if (value === undefined) setValorInterno(novoValor);
    aoMudar?.(novoValor);
    onChange?.({ target: { value: novoValor, name: nomeCampo } });
    if (inputOcultoRef.current) {
      inputOcultoRef.current.value = novoValor;
      inputOcultoRef.current.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (fecharLista) {
      setAberto(false);
      if (!ehCelular) botaoRef.current?.focus();
    }
  };

  const indiceSelecionado = opcoesLista.findIndex((o) => o.valor === valorAtual);
  const opcaoSelecionada = opcoesBase.find((o) => o.valor === valorAtual) ?? (valorAtual === '' && vazio !== undefined ? { valor: '', rotulo: vazio, icone: false as const } : undefined);

  const abrirLista = (indiceInicial?: number) => {
    if (disabled || opcoesLista.length === 0) return;
    const idx = indiceInicial !== undefined ? indiceInicial : (indiceSelecionado >= 0 ? indiceSelecionado : 0);
    setIndiceAtivo(idx);
    setAberto(true);
  };

  const fecharLista = () => {
    setAberto(false);
    if (!ehCelular) botaoRef.current?.focus();
  };

  const buscarPorInicial = (tecla: string) => {
    if (opcoesLista.length === 0) return;
    if (bufferBuscaRef.current.timer) clearTimeout(bufferBuscaRef.current.timer);
    const termo = normalizarTextoBusca(bufferBuscaRef.current.texto + tecla);
    bufferBuscaRef.current.texto = termo;
    bufferBuscaRef.current.timer = setTimeout(() => {
      bufferBuscaRef.current.texto = '';
    }, 500);

    const inicio = (indiceAtivo >= 0 ? indiceAtivo + 1 : 0) % opcoesLista.length;
    const ordenada = [...opcoesLista.slice(inicio), ...opcoesLista.slice(0, inicio)];
    const encontrada = ordenada.find((o) => normalizarTextoBusca(o.rotulo).startsWith(termo));
    if (!encontrada) return;
    const novoIndice = opcoesLista.indexOf(encontrada);
    setIndiceAtivo(novoIndice);
    if (!aberto) {
      selecionarValor(encontrada.valor, false);
    }
  };

  const tratarTecladoCombobox = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!aberto) {
        abrirLista(indiceSelecionado >= 0 ? Math.min(indiceSelecionado + 1, opcoesLista.length - 1) : 0);
      } else {
        setIndiceAtivo((i) => Math.min((i < 0 ? 0 : i) + 1, opcoesLista.length - 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!aberto) {
        abrirLista(indiceSelecionado >= 0 ? Math.max(indiceSelecionado - 1, 0) : opcoesLista.length - 1);
      } else {
        setIndiceAtivo((i) => Math.max((i < 0 ? 0 : i) - 1, 0));
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      if (!aberto) abrirLista(0);
      else setIndiceAtivo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      const ultimo = Math.max(0, opcoesLista.length - 1);
      if (!aberto) abrirLista(ultimo);
      else setIndiceAtivo(ultimo);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!aberto) {
        abrirLista();
      } else if (indiceAtivo >= 0 && opcoesLista[indiceAtivo]) {
        selecionarValor(opcoesLista[indiceAtivo].valor, true);
      }
    } else if (e.key === 'Escape') {
      if (aberto) {
        e.preventDefault();
        e.stopPropagation();
        fecharLista();
      }
    } else if (e.key === 'Tab') {
      if (aberto && !ehCelular) setAberto(false);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      buscarPorInicial(e.key);
    }
  };

  const descritores = [ariaDescribedBy, ajuda ? `${id}-ajuda` : undefined].filter(Boolean).join(' ') || undefined;

  if (usarSegmentado) {
    const colunas =
      opcoesBase.length === 2
        ? 'grid-cols-2'
        : opcoesBase.length === 3
          ? 'grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-3';
    return (
      <div className="flex flex-col gap-1.5">
        <span id={idRotulo} className="text-sm font-semibold text-combina-dark">
          {rotulo}
        </span>
        <input
          ref={inputOcultoRef}
          type="hidden"
          name={nomeCampo}
          value={valorAtual}
          data-rascunho="1"
        />
        <div
          id={id}
          role="radiogroup"
          aria-labelledby={idRotulo}
          aria-describedby={descritores}
          aria-required={required || undefined}
          className={`grid ${colunas} gap-1 rounded-[12px] border-[1.5px] border-combina-border-focus bg-combina-background p-1`}
        >
          {opcoesBase.map((op, i) => {
            const ativo = op.valor === valorAtual;
            return (
              <button
                key={op.valor}
                type="button"
                role="radio"
                aria-checked={ativo}
                disabled={disabled}
                tabIndex={ativo || (valorAtual === '' && i === 0) ? 0 : -1}
                onClick={() => selecionarValor(op.valor, false)}
                onKeyDown={(e) => {
                  const total = opcoesBase.length;
                  let proximo = -1;
                  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') proximo = (i + 1) % total;
                  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') proximo = (i - 1 + total) % total;
                  else if (e.key === 'Home') proximo = 0;
                  else if (e.key === 'End') proximo = total - 1;
                  if (proximo < 0) return;
                  e.preventDefault();
                  const escolhida = opcoesBase[proximo];
                  if (escolhida) {
                    selecionarValor(escolhida.valor, false);
                    (e.currentTarget.parentElement?.children[proximo] as HTMLElement | undefined)?.focus();
                  }
                }}
                className={`sem-pilula inline-flex min-h-11 items-center justify-center gap-2 rounded-[9px] px-4 py-2 text-sm font-semibold transition ${
                  ativo
                    ? 'bg-combina-primary text-combina-on-primary'
                    : 'text-combina-text-subtle hover:text-combina-dark'
                } disabled:opacity-60 ${foco}`}
              >
                {op.icone ? <Icone nome={op.icone} tamanho={16} /> : null}
                <span className="truncate">{op.rotulo}</span>
              </button>
            );
          })}
        </div>
        {ajuda ? (
          <p id={`${id}-ajuda`} className="text-[13px] leading-[18px] text-combina-text-muted">
            {ajuda}
          </p>
        ) : null}
      </div>
    );
  }

  const idOpcaoAtiva = aberto && indiceAtivo >= 0 && opcoesLista[indiceAtivo] ? `${id}-op-${indiceAtivo}` : undefined;
  const ehPlaceholder = valorAtual === '' && Boolean(vazio);

  const renderizarItens = (modoFolha: boolean) =>
    opcoesLista.map((op, i) => {
      const selecionado = op.valor === valorAtual;
      const destacado = i === indiceAtivo;
      return (
        <li
          key={op.valor || '__vazio__'}
          ref={(el) => {
            itensRef.current[i] = el;
          }}
          id={`${id}-op-${i}`}
          role="option"
          aria-selected={selecionado}
          onMouseEnter={() => setIndiceAtivo(i)}
          onMouseDown={(e) => {
            // Evita perder o foco antes do clique no desktop.
            if (!modoFolha) e.preventDefault();
          }}
          onClick={() => selecionarValor(op.valor, true)}
          className={`flex cursor-pointer select-none items-center justify-between gap-3 transition ${
            modoFolha ? 'min-h-12 rounded-2xl px-4 py-3 text-base' : 'min-h-11 rounded-xl px-3.5 py-2.5 text-sm'
          } ${
            selecionado
              ? 'bg-combina-primary-light font-bold text-combina-primary-dark'
              : destacado
                ? 'bg-combina-background font-semibold text-combina-dark ring-1 ring-combina-primary/35'
                : 'text-combina-dark hover:bg-combina-background'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            {op.icone ? (
              <Icone
                nome={op.icone}
                tamanho={18}
                className={selecionado ? 'text-combina-primary' : 'text-combina-text-muted'}
              />
            ) : null}
            <span className="truncate">{op.rotulo}</span>
          </span>
          {selecionado ? <Icone nome="check" tamanho={16} className="text-combina-primary" /> : null}
        </li>
      );
    });

  return (
    <div ref={conteinerRef} className="relative flex flex-col gap-1.5">
      <label id={idRotulo} htmlFor={id} className="text-sm font-semibold text-combina-dark">
        {rotulo}
      </label>
      <input
        ref={inputOcultoRef}
        type="hidden"
        name={nomeCampo}
        value={valorAtual}
        data-rascunho="1"
      />
      <button
        ref={botaoRef}
        id={id}
        type="button"
        role="combobox"
        aria-labelledby={idRotulo}
        aria-expanded={aberto}
        aria-haspopup="listbox"
        aria-controls={aberto ? idLista : undefined}
        aria-activedescendant={idOpcaoAtiva}
        aria-required={required || undefined}
        aria-describedby={descritores}
        disabled={disabled}
        onClick={() => {
          if (aberto) setAberto(false);
          else abrirLista();
        }}
        onKeyDown={tratarTecladoCombobox}
        className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-[12px] border-[1.5px] bg-combina-surface px-3.5 py-2.5 text-left text-base transition ${
          aberto
            ? 'border-combina-primary ring-2 ring-combina-primary/15'
            : 'border-combina-border-focus hover:border-combina-primary'
        } disabled:opacity-60 ${foco}`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          {opcaoSelecionada?.icone ? (
            <Icone nome={opcaoSelecionada.icone} tamanho={18} className="text-combina-primary" />
          ) : null}
          <span className={`truncate ${ehPlaceholder ? 'text-combina-text-muted' : 'font-medium text-combina-dark'}`}>
            {opcaoSelecionada?.rotulo ?? vazio ?? 'Selecionar'}
          </span>
        </span>
        <svg
          width={18}
          height={18}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`shrink-0 text-combina-text-muted transition-transform duration-150 ${aberto ? 'rotate-180 text-combina-primary' : ''}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {ajuda ? (
        <p id={`${id}-ajuda`} className="text-[13px] leading-[18px] text-combina-text-muted">
          {ajuda}
        </p>
      ) : null}

      <AnimatePresence>
        {aberto && !ehCelular ? (
          <m.ul
            id={idLista}
            role="listbox"
            aria-labelledby={idRotulo}
            initial={movimentoReduzido ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            animate={movimentoReduzido ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={movimentoReduzido ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={
              movimentoReduzido
                ? { duration: 0.08 }
                : { duration: 0.15, ease: [0.16, 1, 0.3, 1] }
            }
            className="vidro-espesso vidro-pop absolute left-0 right-0 top-full z-30 mt-1.5 flex max-h-72 flex-col gap-0.5 overflow-auto rounded-[18px] border border-combina-border-base p-1.5 shadow-dropdown"
          >
            {renderizarItens(false)}
          </m.ul>
        ) : null}
      </AnimatePresence>

      {ehCelular ? (
        <Folha aberta={aberto} aoFechar={fecharLista} titulo={rotulo}>
          <ul
            id={idLista}
            role="listbox"
            aria-labelledby={idRotulo}
            tabIndex={0}
            data-foco-inicial
            onKeyDown={tratarTecladoCombobox}
            className="flex max-h-[60dvh] flex-col gap-1 overflow-auto p-1 focus-visible:outline-none"
          >
            {renderizarItens(true)}
          </ul>
        </Folha>
      ) : null}
    </div>
  );
}
