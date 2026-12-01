'use client';

import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Folha } from './folha';
import { Icone } from './icones';

const NOMES_MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const DIAS_SEMANA_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIAS_SEMANA_LONGOS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

interface DataPartes {
  ano: number;
  mes: number; // 1..12
  dia: number; // 1..31
}

function diasNoMes(ano: number, mes: number): number {
  return new Date(ano, mes, 0).getDate();
}

function dataValida(ano: number, mes: number, dia: number): boolean {
  if (ano < 1900 || ano > 2100) return false;
  if (mes < 1 || mes > 12) return false;
  const maxDia = diasNoMes(ano, mes);
  return dia >= 1 && dia <= maxDia;
}

export function isoParaPartes(iso?: string | null): DataPartes | null {
  if (!iso) return null;
  const limpo = iso.trim().slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpo);
  if (!m) return null;
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  if (!dataValida(ano, mes, dia)) return null;
  return { ano, mes, dia };
}

export function partesParaIso(p: DataPartes): string {
  const a = String(p.ano).padStart(4, '0');
  const m = String(p.mes).padStart(2, '0');
  const d = String(p.dia).padStart(2, '0');
  return `${a}-${m}-${d}`;
}

export function partesParaBr(p: DataPartes): string {
  const d = String(p.dia).padStart(2, '0');
  const m = String(p.mes).padStart(2, '0');
  const a = String(p.ano).padStart(4, '0');
  return `${d}/${m}/${a}`;
}

export function isoParaBr(iso?: string | null): string {
  const p = isoParaPartes(iso);
  return p ? partesParaBr(p) : '';
}

export function brParaIso(texto: string): string | null {
  const limpo = texto.trim();
  const isoDireto = isoParaPartes(limpo);
  if (isoDireto) return partesParaIso(isoDireto);

  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(limpo);
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const ano = Number(m[3]);
  if (!dataValida(ano, mes, dia)) return null;
  return partesParaIso({ ano, mes, dia });
}

export function formatarMascaraData(bruto: string): string {
  const limpo = bruto.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpo)) {
    const p = isoParaPartes(limpo);
    if (p) return partesParaBr(p);
  }
  const digitos = limpo.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

function hojePartes(): DataPartes {
  const agora = new Date();
  return {
    ano: agora.getFullYear(),
    mes: agora.getMonth() + 1,
    dia: agora.getDate(),
  };
}

function somarDias(p: DataPartes, delta: number): DataPartes {
  const dt = new Date(p.ano, p.mes - 1, p.dia + delta);
  return {
    ano: dt.getFullYear(),
    mes: dt.getMonth() + 1,
    dia: dt.getDate(),
  };
}

function somarMeses(p: DataPartes, deltaMeses: number): DataPartes {
  const primeiro = new Date(p.ano, p.mes - 1 + deltaMeses, 1);
  const ano = primeiro.getFullYear();
  const mes = primeiro.getMonth() + 1;
  const dia = Math.min(p.dia, diasNoMes(ano, mes));
  return { ano, mes, dia };
}

function foraDoLimite(iso: string, min?: string, max?: string): boolean {
  const minLimpo = min?.slice(0, 10);
  const maxLimpo = max?.slice(0, 10);
  if (minLimpo && iso < minLimpo) return true;
  if (maxLimpo && iso > maxLimpo) return true;
  return false;
}

export interface PropsCampoData {
  id?: string;
  name?: string;
  rotulo?: string;
  ajuda?: string;
  value?: string;
  defaultValue?: string;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  erro?: boolean;
  placeholder?: string;
  onChange?: (valorIso: string) => void;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  limpavel?: boolean;
}

export function CampoData({
  id,
  name,
  rotulo,
  ajuda,
  value,
  defaultValue = '',
  min,
  max,
  required,
  disabled,
  erro,
  placeholder = 'dd/mm/aaaa',
  onChange,
  className = '',
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  limpavel = true,
}: PropsCampoData) {
  const idGerado = useId();
  const idInput = id ?? `campo-data-${idGerado}`;
  const nomeCampo = name ?? (rotulo ? id : undefined);
  const idDialogo = `calendario-${idGerado}`;
  const reduz = useReducedMotion();

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputOcultoRef = useRef<HTMLInputElement>(null);
  const calendarioRef = useRef<HTMLDivElement>(null);
  const gradeRef = useRef<HTMLDivElement>(null);

  const controlado = value !== undefined;
  const [valorInterno, setValorInterno] = useState<string>(() =>
    defaultValue ? defaultValue.slice(0, 10) : '',
  );
  const valorIso = controlado ? (value ? value.slice(0, 10) : '') : valorInterno;

  const chaveDataTexto = `combina:data-txt:${idInput}`;
  const chaveDataFoco = `combina:data-foco:${idInput}`;
  const chaveDataCursor = `combina:data-cursor:${idInput}`;

  const [focado, setFocado] = useState(false);
  const [textoInput, setTextoInput] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const salvo = sessionStorage.getItem(chaveDataTexto);
      if (salvo !== null && salvo !== '') return salvo;
    }
    return isoParaBr(valorIso);
  });
  const [ultimoIso, setUltimoIso] = useState<string>(valorIso);
  if (valorIso !== ultimoIso) {
    setUltimoIso(valorIso);
    if (!focado) {
      setTextoInput(isoParaBr(valorIso));
    }
  }

  // Preserva foco e posição do cursor caso o componente seja remontado por revalidação do servidor
  useEffect(() => {
    try {
      const estavaFocado = sessionStorage.getItem(chaveDataFoco) === '1';
      if (estavaFocado && inputRef.current) {
        inputRef.current.focus();
        const cursor = Number(sessionStorage.getItem(chaveDataCursor) ?? textoInput.length);
        inputRef.current.setSelectionRange(cursor, cursor);
      }
    } catch {
      /* ignora */
    }
  }, [chaveDataFoco, chaveDataCursor, textoInput.length]);

  const [aberto, setAberto] = useState(false);
  const [ehMobile, setEhMobile] = useState(false);

  const hoje = useMemo(() => hojePartes(), []);
  const hojeIso = useMemo(() => partesParaIso(hoje), [hoje]);

  const partesIniciais = isoParaPartes(valorIso) ?? isoParaPartes(min) ?? hoje;
  const [mesVisivel, setMesVisivel] = useState<{ ano: number; mes: number }>({
    ano: partesIniciais.ano,
    mes: partesIniciais.mes,
  });
  const [focoDia, setFocoDia] = useState<DataPartes>(partesIniciais);
  const [abrirAcima, setAbrirAcima] = useState(false);
  const [emDialogo, setEmDialogo] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const atualizar = () => setEhMobile(mq.matches);
    atualizar();
    mq.addEventListener('change', atualizar);
    return () => mq.removeEventListener('change', atualizar);
  }, []);

  // Suporte à restauração de rascunho (`src/lib/rascunho.ts`).
  useEffect(() => {
    const el = inputOcultoRef.current;
    if (!el) return;
    const aoRestaurar = () => {
      if (document.activeElement === inputRef.current) return;
      if (inputRef.current && inputRef.current.value.trim() !== '') return;
      const novo = el.value.slice(0, 10);
      if (!novo) return;
      setValorInterno(novo);
      setTextoInput(isoParaBr(novo));
      onChange?.(novo);
    };
    el.addEventListener('input', aoRestaurar);
    return () => el.removeEventListener('input', aoRestaurar);
  }, [onChange]);

  const emitirMudanca = useCallback(
    (novoIso: string, atualizarTexto = true) => {
      if (!controlado) setValorInterno(novoIso);
      if (atualizarTexto) setTextoInput(isoParaBr(novoIso));
      if (inputOcultoRef.current) {
        inputOcultoRef.current.value = novoIso;
        inputOcultoRef.current.dispatchEvent(new Event('input', { bubbles: true }));
        inputOcultoRef.current.dispatchEvent(new Event('change', { bubbles: true }));
      }
      onChange?.(novoIso);
    },
    [controlado, onChange],
  );

  const usarFolhaMobile = ehMobile && !emDialogo;

  useEffect(() => {
    if (!aberto || usarFolhaMobile) return;
    function aoClicarFora(e: MouseEvent) {
      const alvo = e.target as Node;
      if (
        containerRef.current?.contains(alvo) ||
        calendarioRef.current?.contains(alvo)
      ) {
        return;
      }
      setAberto(false);
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [aberto, usarFolhaMobile]);

  const abrirCalendario = useCallback(() => {
    if (disabled) return;
    const el = containerRef.current;
    if (el && typeof window !== 'undefined') {
      const dentroDialogo = Boolean(el.closest('dialog'));
      setEmDialogo(dentroDialogo);
      const rect = el.getBoundingClientRect();
      const espacoAbaixo = window.innerHeight - rect.bottom;
      setAbrirAcima(!dentroDialogo && espacoAbaixo < 220 && rect.top > 360);
    }
    const base = isoParaPartes(valorIso) ?? isoParaPartes(min) ?? hoje;
    setMesVisivel({ ano: base.ano, mes: base.mes });
    setFocoDia(base);
    setAberto(true);
  }, [disabled, valorIso, min, hoje]);

  const fecharCalendario = useCallback((devolverFoco = false) => {
    setAberto(false);
    if (devolverFoco) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const isoFoco = partesParaIso(focoDia);
    const idBotao = gradeRef.current?.querySelector<HTMLButtonElement>(
      `button[data-iso="${isoFoco}"]`,
    );
    idBotao?.focus({ preventScroll: true });
  }, [aberto, focoDia, mesVisivel]);

  function aoDigitarInput(e: React.ChangeEvent<HTMLInputElement>) {
    const mascarado = formatarMascaraData(e.target.value);
    setTextoInput(mascarado);
    try {
      if (mascarado.trim()) {
        sessionStorage.setItem(chaveDataTexto, mascarado);
      } else {
        sessionStorage.removeItem(chaveDataTexto);
      }
    } catch {
      /* ignora */
    }

    if (mascarado === '') {
      emitirMudanca('', false);
      return;
    }

    const iso = brParaIso(mascarado);
    if (iso && !foraDoLimite(iso, min, max)) {
      emitirMudanca(iso, false);
      const p = isoParaPartes(iso);
      if (p) {
        setMesVisivel({ ano: p.ano, mes: p.mes });
        setFocoDia(p);
      }
    }
  }

  function aoSairDoInput() {
    try {
      sessionStorage.removeItem(chaveDataTexto);
      sessionStorage.removeItem(chaveDataFoco);
      sessionStorage.removeItem(chaveDataCursor);
    } catch {
      /* ignora */
    }
    if (!textoInput.trim()) {
      if (valorIso) emitirMudanca('');
      return;
    }
    const iso = brParaIso(textoInput);
    if (!iso || foraDoLimite(iso, min, max)) {
      setTextoInput(isoParaBr(valorIso));
    } else {
      emitirMudanca(iso);
    }
  }

  function selecionarDia(p: DataPartes) {
    const iso = partesParaIso(p);
    if (foraDoLimite(iso, min, max)) return;
    try {
      sessionStorage.removeItem(chaveDataTexto);
      sessionStorage.removeItem(chaveDataFoco);
      sessionStorage.removeItem(chaveDataCursor);
    } catch {
      /* ignora */
    }
    emitirMudanca(iso);
    fecharCalendario(true);
  }

  function moverFocoPara(novo: DataPartes) {
    setFocoDia(novo);
    setMesVisivel({ ano: novo.ano, mes: novo.mes });
  }

  function aoTeclarNaGrade(e: React.KeyboardEvent<HTMLDivElement>) {
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        moverFocoPara(somarDias(focoDia, -1));
        break;
      case 'ArrowRight':
        e.preventDefault();
        moverFocoPara(somarDias(focoDia, 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        moverFocoPara(somarDias(focoDia, -7));
        break;
      case 'ArrowDown':
        e.preventDefault();
        moverFocoPara(somarDias(focoDia, 7));
        break;
      case 'Home': {
        e.preventDefault();
        const diaSemana = new Date(
          focoDia.ano,
          focoDia.mes - 1,
          focoDia.dia,
        ).getDay();
        moverFocoPara(somarDias(focoDia, -diaSemana));
        break;
      }
      case 'End': {
        e.preventDefault();
        const diaSemana = new Date(
          focoDia.ano,
          focoDia.mes - 1,
          focoDia.dia,
        ).getDay();
        moverFocoPara(somarDias(focoDia, 6 - diaSemana));
        break;
      }
      case 'PageUp':
        e.preventDefault();
        moverFocoPara(somarMeses(focoDia, e.shiftKey ? -12 : -1));
        break;
      case 'PageDown':
        e.preventDefault();
        moverFocoPara(somarMeses(focoDia, e.shiftKey ? 12 : 1));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        selecionarDia(focoDia);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        fecharCalendario(true);
        break;
      default:
        break;
    }
  }

  const celulas = useMemo(() => {
    const { ano, mes } = mesVisivel;
    const primeiroDiaSemana = new Date(ano, mes - 1, 1).getDay();
    const totalDiasAtual = diasNoMes(ano, mes);

    const mesAnt = somarMeses({ ano, mes, dia: 1 }, -1);
    const totalDiasAnt = diasNoMes(mesAnt.ano, mesAnt.mes);

    const lista: Array<{ partes: DataPartes; mesAtual: boolean }> = [];

    for (let i = primeiroDiaSemana - 1; i >= 0; i--) {
      lista.push({
        partes: { ano: mesAnt.ano, mes: mesAnt.mes, dia: totalDiasAnt - i },
        mesAtual: false,
      });
    }

    for (let d = 1; d <= totalDiasAtual; d++) {
      lista.push({
        partes: { ano, mes, dia: d },
        mesAtual: true,
      });
    }

    const mesProx = somarMeses({ ano, mes, dia: 1 }, 1);
    let proxDia = 1;
    while (lista.length < 42) {
      lista.push({
        partes: { ano: mesProx.ano, mes: mesProx.mes, dia: proxDia++ },
        mesAtual: false,
      });
    }

    const semanas: Array<Array<{ partes: DataPartes; mesAtual: boolean }>> = [];
    for (let s = 0; s < 6; s++) {
      semanas.push(lista.slice(s * 7, s * 7 + 7));
    }
    return semanas;
  }, [mesVisivel]);

  const hojePermitido = !foraDoLimite(hojeIso, min, max);

  const conteudoCalendario = (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            const ant = somarMeses(
              { ano: mesVisivel.ano, mes: mesVisivel.mes, dia: 1 },
              -1,
            );
            setMesVisivel({ ano: ant.ano, mes: ant.mes });
            setFocoDia((f) => ({
              ano: ant.ano,
              mes: ant.mes,
              dia: Math.min(f.dia, diasNoMes(ant.ano, ant.mes)),
            }));
          }}
          aria-label="Mês anterior"
          className="sem-pilula flex size-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-combina-border-base bg-combina-surface text-combina-text-muted transition-colors hover:border-combina-primary/40 hover:text-combina-dark sm:size-9 sm:min-h-9 sm:min-w-9"
        >
          <Icone nome="setaEsquerda" tamanho={16} />
        </button>

        <div
          aria-live="polite"
          className="text-sm font-bold tracking-tight text-combina-dark"
        >
          {NOMES_MESES[mesVisivel.mes - 1]} {mesVisivel.ano}
        </div>

        <button
          type="button"
          onClick={() => {
            const prox = somarMeses(
              { ano: mesVisivel.ano, mes: mesVisivel.mes, dia: 1 },
              1,
            );
            setMesVisivel({ ano: prox.ano, mes: prox.mes });
            setFocoDia((f) => ({
              ano: prox.ano,
              mes: prox.mes,
              dia: Math.min(f.dia, diasNoMes(prox.ano, prox.mes)),
            }));
          }}
          aria-label="Próximo mês"
          className="sem-pilula flex size-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-combina-border-base bg-combina-surface text-combina-text-muted transition-colors hover:border-combina-primary/40 hover:text-combina-dark sm:size-9 sm:min-h-9 sm:min-w-9"
        >
          <Icone nome="seta" tamanho={16} />
        </button>
      </div>

      <div
        ref={gradeRef}
        role="grid"
        aria-label={`${NOMES_MESES[mesVisivel.mes - 1]} de ${mesVisivel.ano}`}
        onKeyDown={aoTeclarNaGrade}
        className="space-y-1"
      >
        <div role="row" className="grid grid-cols-7 gap-1 text-center">
          {DIAS_SEMANA_CURTOS.map((d, idx) => (
            <div
              key={d}
              role="columnheader"
              aria-label={DIAS_SEMANA_LONGOS[idx]}
              className="py-1 text-[11px] font-bold tracking-wider text-combina-text-muted uppercase"
            >
              {d}
            </div>
          ))}
        </div>

        {celulas.map((semana, idxSemana) => (
          <div
            key={idxSemana}
            role="row"
            className="grid grid-cols-7 gap-1 text-center"
          >
            {semana.map(({ partes, mesAtual }) => {
              const iso = partesParaIso(partes);
              const selecionado = iso === valorIso;
              const ehHoje = iso === hojeIso;
              const focado = iso === partesParaIso(focoDia);
              const desabilitado = foraDoLimite(iso, min, max);
              const rotuloDia = `${partes.dia} de ${NOMES_MESES[partes.mes - 1]} de ${partes.ano}${ehHoje ? ' (hoje)' : ''}`;

              return (
                <div key={iso} role="gridcell" aria-selected={selecionado}>
                  <button
                    type="button"
                    data-iso={iso}
                    tabIndex={focado ? 0 : -1}
                    disabled={desabilitado}
                    aria-label={rotuloDia}
                    aria-current={ehHoje ? 'date' : undefined}
                    onClick={() => selecionarDia(partes)}
                    className={`sem-pilula relative flex size-9 min-h-0 w-full items-center justify-center rounded-xl text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-combina-primary ${
                      selecionado
                        ? 'bg-combina-primary font-bold text-white shadow-card'
                        : desabilitado
                          ? 'cursor-not-allowed text-combina-text-muted/35 line-through'
                          : ehHoje
                            ? 'border border-combina-primary/60 bg-combina-primary-light font-bold text-combina-primary-dark hover:bg-combina-primary/15'
                            : mesAtual
                              ? 'text-combina-dark hover:bg-combina-background'
                              : 'text-combina-text-muted/60 hover:bg-combina-background/60'
                    }`}
                  >
                    {partes.dia}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-combina-border-light pt-2.5">
        <button
          type="button"
          disabled={!hojePermitido}
          onClick={() => selecionarDia(hoje)}
          className="sem-pilula inline-flex min-h-11 min-w-[44px] items-center justify-center rounded-xl px-3.5 py-2 text-xs font-bold text-combina-primary transition-colors hover:bg-combina-primary-light disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-8 sm:px-3 sm:py-1.5"
        >
          Hoje
        </button>

        {valorIso && (
          <button
            type="button"
            onClick={() => {
              emitirMudanca('');
              fecharCalendario(true);
            }}
            className="sem-pilula inline-flex min-h-11 min-w-[44px] items-center justify-center rounded-xl px-3.5 py-2 text-xs font-semibold text-combina-text-muted transition-colors hover:bg-combina-background hover:text-combina-dark sm:min-h-8 sm:px-3 sm:py-1.5"
          >
            Limpar
          </button>
        )}
      </div>
    </div>
  );

  const descritores =
    [ariaDescribedBy, ajuda ? `${idInput}-ajuda` : undefined]
      .filter(Boolean)
      .join(' ') || undefined;

  const blocoCampo = (
    <div ref={containerRef} className={`relative ${className}`}>
      {nomeCampo && (
        <input
          ref={inputOcultoRef}
          type="hidden"
          name={nomeCampo}
          value={valorIso}
          data-rascunho="1"
        />
      )}

      <div
        className={`flex min-h-12 w-full items-center gap-1.5 rounded-full border-[1.5px] bg-combina-surface px-4 py-2 text-base text-combina-dark transition-colors duration-150 ${
          disabled ? 'cursor-not-allowed opacity-60' : ''
        } ${
          erro
            ? 'border-combina-danger-text focus-within:border-combina-danger-text'
            : aberto
              ? 'border-combina-primary ring-2 ring-combina-primary/15'
              : 'border-combina-border-focus hover:border-combina-primary focus-within:border-combina-primary focus-within:ring-2 focus-within:ring-combina-primary/15'
        }`}
      >
        <input
          ref={inputRef}
          id={idInput}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder}
          value={textoInput}
          disabled={disabled}
          required={required}
          aria-invalid={erro || undefined}
          aria-label={ariaLabel}
          aria-describedby={descritores}
          onChange={aoDigitarInput}
          onFocus={() => {
            setFocado(true);
            try {
              sessionStorage.setItem(chaveDataFoco, '1');
            } catch {
              /* ignora */
            }
          }}
          onBlur={() => {
            setFocado(false);
            try {
              sessionStorage.removeItem(chaveDataFoco);
            } catch {
              /* ignora */
            }
            aoSairDoInput();
          }}
          onSelect={(e) => {
            try {
              sessionStorage.setItem(chaveDataCursor, String(e.currentTarget.selectionStart ?? 0));
            } catch {
              /* ignora */
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && !aberto) {
              e.preventDefault();
              abrirCalendario();
            } else if (e.key === 'Escape' && aberto) {
              e.preventDefault();
              fecharCalendario(false);
            }
          }}
          className="min-h-0 w-full min-w-0 bg-transparent text-base font-medium text-combina-dark tabular-nums placeholder:font-normal placeholder:text-combina-text-muted focus:outline-none disabled:cursor-not-allowed"
        />

        {limpavel && valorIso && !disabled && (
          <button
            type="button"
            onClick={() => {
              emitirMudanca('');
              inputRef.current?.focus();
            }}
            aria-label="Limpar data"
            className="sem-pilula flex size-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-combina-text-muted transition-colors hover:bg-combina-background hover:text-combina-dark sm:size-8 sm:min-h-8 sm:min-w-8"
          >
            <Icone nome="fechar" tamanho={14} />
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          aria-expanded={aberto}
          aria-haspopup="dialog"
          aria-controls={aberto ? idDialogo : undefined}
          onClick={() => (aberto ? fecharCalendario(true) : abrirCalendario())}
          aria-label="Abrir calendário"
          className="sem-pilula flex size-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-combina-text-muted transition-colors hover:bg-combina-background hover:text-combina-primary disabled:pointer-events-none sm:size-9 sm:min-h-9 sm:min-w-9"
        >
          <Icone nome="calendario" tamanho={18} />
        </button>
      </div>

      {!usarFolhaMobile && (
        <AnimatePresence>
          {aberto && (
            <m.div
              ref={calendarioRef}
              id={idDialogo}
              role="dialog"
              aria-modal="false"
              aria-label="Escolher data"
              initial={
                reduz
                  ? { opacity: 0 }
                  : { opacity: 0, y: abrirAcima ? 6 : -6, scale: 0.98 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                reduz
                  ? { opacity: 0 }
                  : { opacity: 0, y: abrirAcima ? 6 : -6, scale: 0.98 }
              }
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className={`vidro-espesso vidro-pop absolute left-0 z-40 w-[min(19.5rem,calc(100vw-2rem))] rounded-2xl border border-combina-border-base p-4 shadow-dropdown ${
                abrirAcima ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
              }`}
            >
              {conteudoCalendario}
            </m.div>
          )}
        </AnimatePresence>
      )}

      {usarFolhaMobile && (
        <Folha
          aberta={aberto}
          aoFechar={() => fecharCalendario(true)}
          titulo={rotulo ? `Escolher ${rotulo.toLowerCase()}` : 'Escolher data'}
        >
          {conteudoCalendario}
        </Folha>
      )}
    </div>
  );

  if (!rotulo && !ajuda) {
    return blocoCampo;
  }

  return (
    <div className="flex flex-col gap-1.5">
      {rotulo && (
        <label
          htmlFor={idInput}
          className="text-sm font-semibold text-combina-dark"
        >
          {rotulo}
        </label>
      )}
      {blocoCampo}
      {ajuda && (
        <p
          id={`${idInput}-ajuda`}
          className="text-[13px] leading-[18px] text-combina-text-muted"
        >
          {ajuda}
        </p>
      )}
    </div>
  );
}
