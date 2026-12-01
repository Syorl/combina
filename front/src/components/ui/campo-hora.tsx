'use client';

import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { CampoData } from './campo-data';
import { Folha } from './folha';
import { Icone } from './icones';

const HORAS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTOS = ['00', '15', '30', '45'];
const ATALHOS_HORA = [
  { rotulo: '09:00', valor: '09:00' },
  { rotulo: '12:00', valor: '12:00' },
  { rotulo: '15:00', valor: '15:00' },
  { rotulo: '19:00', valor: '19:00' },
  { rotulo: '21:00', valor: '21:00' },
];

export function formatarMascaraHora(bruto: string): string {
  const limpo = bruto.trim();
  if (/^\d{2}:\d{2}$/.test(limpo)) {
    const h = Number(limpo.slice(0, 2));
    const min = Number(limpo.slice(3, 5));
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) return limpo;
  }
  const digitos = limpo.replace(/\D/g, '').slice(0, 4);
  if (digitos.length <= 2) return digitos;
  return `${digitos.slice(0, 2)}:${digitos.slice(2)}`;
}

export function validarHora(texto: string): string | null {
  const match = /^(\d{2}):(\d{2})$/.exec(texto.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const min = Number(match[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function IconeRelogio({ tamanho = 18 }: { tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}

export interface PropsCampoHora {
  id?: string;
  name?: string;
  rotulo?: string;
  ajuda?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (valor: string) => void;
  required?: boolean;
  disabled?: boolean;
  erro?: boolean;
  placeholder?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  limpavel?: boolean;
}

export function CampoHora({
  id,
  name,
  rotulo,
  ajuda,
  value,
  defaultValue = '',
  onChange,
  required,
  disabled,
  erro,
  placeholder = 'hh:mm',
  className = '',
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  limpavel = false,
}: PropsCampoHora) {
  const idGerado = useId();
  const idInput = id ?? `campo-hora-${idGerado}`;
  const nomeCampo = name ?? (rotulo ? id : undefined);
  const idDialogo = `relogio-${idGerado}`;
  const reduz = useReducedMotion();

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputOcultoRef = useRef<HTMLInputElement>(null);
  const painelRef = useRef<HTMLDivElement>(null);

  const controlado = value !== undefined;
  const [valorInterno, setValorInterno] = useState<string>(defaultValue);
  const valorAtual = controlado ? (value ?? '') : valorInterno;

  const [focado, setFocado] = useState(false);
  const [textoInput, setTextoInput] = useState<string>(() => valorAtual);
  const [ultimoValor, setUltimoValor] = useState<string>(valorAtual);
  if (valorAtual !== ultimoValor) {
    setUltimoValor(valorAtual);
    if (!focado) {
      setTextoInput(valorAtual);
    }
  }

  const [aberto, setAberto] = useState(false);
  const [ehMobile, setEhMobile] = useState(false);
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
      const novo = el.value;
      if (!novo) return;
      setValorInterno(novo);
      setTextoInput(novo);
      onChange?.(novo);
    };
    el.addEventListener('input', aoRestaurar);
    return () => el.removeEventListener('input', aoRestaurar);
  }, [onChange]);

  const emitirMudanca = useCallback(
    (novoValor: string, atualizarTexto = true) => {
      if (!controlado) setValorInterno(novoValor);
      if (atualizarTexto) setTextoInput(novoValor);
      if (inputOcultoRef.current) {
        inputOcultoRef.current.value = novoValor;
        inputOcultoRef.current.dispatchEvent(new Event('input', { bubbles: true }));
        inputOcultoRef.current.dispatchEvent(new Event('change', { bubbles: true }));
      }
      onChange?.(novoValor);
    },
    [controlado, onChange],
  );

  const usarFolhaMobile = ehMobile && !emDialogo;

  const alternarPainel = useCallback(
    (proximo?: boolean) => {
      if (disabled) return;
      const vaiAbrir = proximo ?? !aberto;
      if (vaiAbrir) {
        const el = containerRef.current;
        if (el && typeof window !== 'undefined') {
          const dentroDialogo = Boolean(el.closest('dialog'));
          setEmDialogo(dentroDialogo);
          const rect = el.getBoundingClientRect();
          const espacoAbaixo = window.innerHeight - rect.bottom;
          setAbrirAcima(!dentroDialogo && espacoAbaixo < 200 && rect.top > 340);
        }
      }
      setAberto(vaiAbrir);
    },
    [aberto, disabled],
  );

  useEffect(() => {
    if (!aberto || usarFolhaMobile) return;
    function aoClicarFora(e: MouseEvent) {
      const alvo = e.target as Node;
      if (
        containerRef.current?.contains(alvo) ||
        painelRef.current?.contains(alvo)
      ) {
        return;
      }
      setAberto(false);
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [aberto, usarFolhaMobile]);

  const partesAtuais = validarHora(valorAtual)?.split(':') ?? ['19', '00'];
  const horaSelecionada = partesAtuais[0];
  const minutoSelecionado = partesAtuais[1];

  function aoDigitar(e: React.ChangeEvent<HTMLInputElement>) {
    const mascarado = formatarMascaraHora(e.target.value);
    setTextoInput(mascarado);
    if (mascarado === '') {
      emitirMudanca('', false);
      return;
    }
    const valido = validarHora(mascarado);
    if (valido) {
      emitirMudanca(valido, false);
    }
  }

  function aoSairDoInput() {
    if (!textoInput.trim()) {
      setTextoInput('');
      return;
    }
    const valido = validarHora(textoInput);
    if (valido) {
      emitirMudanca(valido);
    } else {
      setTextoInput(valorAtual);
    }
  }

  function selecionarHora(h: string) {
    emitirMudanca(`${h}:${minutoSelecionado}`);
  }

  function selecionarMinuto(min: string) {
    emitirMudanca(`${horaSelecionada}:${min}`);
    setAberto(false);
  }

  const conteudoPainel = (
    <div className="select-none">
      <div className="mb-2.5 flex flex-wrap gap-1.5">
        {ATALHOS_HORA.map((a) => {
          const ativo = valorAtual === a.valor;
          return (
            <button
              key={a.valor}
              type="button"
              onClick={() => {
                emitirMudanca(a.valor);
                setAberto(false);
              }}
              className={`sem-pilula inline-flex min-h-10 items-center justify-center rounded-full px-3 py-1.5 text-xs font-bold transition-colors sm:min-h-0 sm:px-2.5 sm:py-1 ${
                ativo
                  ? 'bg-combina-primary text-white shadow-card'
                  : 'border border-combina-border-base bg-combina-background text-combina-text-subtle hover:border-combina-primary/40 hover:text-combina-dark'
              }`}
            >
              {a.rotulo}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5 border-t border-combina-border-light pt-2.5">
        <div>
          <p className="mb-1.5 text-[11px] font-bold tracking-wider text-combina-text-muted uppercase">
            Hora
          </p>
          <div
            role="listbox"
            aria-label="Selecionar hora"
            className="grid max-h-44 grid-cols-3 gap-1 overflow-y-auto pr-1"
          >
            {HORAS.map((h) => {
              const ativo = Boolean(valorAtual) && horaSelecionada === h;
              return (
                <button
                  key={h}
                  type="button"
                  role="option"
                  aria-selected={ativo}
                  onClick={() => selecionarHora(h)}
                  className={`sem-pilula min-h-0 rounded-xl py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                    ativo
                      ? 'bg-combina-primary font-bold text-white shadow-card'
                      : 'text-combina-dark hover:bg-combina-background'
                  }`}
                >
                  {h}h
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-bold tracking-wider text-combina-text-muted uppercase">
            Minutos
          </p>
          <div
            role="listbox"
            aria-label="Selecionar minutos"
            className="grid grid-cols-1 gap-1.5"
          >
            {MINUTOS.map((min) => {
              const ativo = Boolean(valorAtual) && minutoSelecionado === min;
              return (
                <button
                  key={min}
                  type="button"
                  role="option"
                  aria-selected={ativo}
                  onClick={() => selecionarMinuto(min)}
                  className={`sem-pilula min-h-0 rounded-xl py-2 text-xs font-semibold tabular-nums transition-colors ${
                    ativo
                      ? 'bg-combina-primary font-bold text-white shadow-card'
                      : 'border border-combina-border-light bg-combina-background/60 text-combina-dark hover:border-combina-primary/40 hover:bg-combina-background'
                  }`}
                >
                  :{min}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-combina-border-light pt-2.5">
        <span className="text-xs font-semibold text-combina-text-muted tabular-nums">
          {valorAtual ? `Horário: ${valorAtual}` : 'Passo de 15 min'}
        </span>
        {valorAtual && (
          <button
            type="button"
            onClick={() => {
              emitirMudanca('');
              setAberto(false);
            }}
            className="sem-pilula inline-flex min-h-11 min-w-[44px] items-center justify-center rounded-xl px-3.5 py-2 text-xs font-semibold text-combina-text-muted transition-colors hover:bg-combina-background hover:text-combina-dark sm:min-h-8 sm:px-2.5 sm:py-1"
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
          value={valorAtual}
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
          onChange={aoDigitar}
          onFocus={() => setFocado(true)}
          onBlur={() => {
            setFocado(false);
            aoSairDoInput();
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && !aberto) {
              e.preventDefault();
              alternarPainel(true);
            } else if (e.key === 'Escape' && aberto) {
              e.preventDefault();
              setAberto(false);
            }
          }}
          className="min-h-0 w-full min-w-0 bg-transparent text-base font-medium text-combina-dark tabular-nums placeholder:font-normal placeholder:text-combina-text-muted focus:outline-none disabled:cursor-not-allowed"
        />

        {limpavel && valorAtual && !disabled && (
          <button
            type="button"
            onClick={() => {
              emitirMudanca('');
              inputRef.current?.focus();
            }}
            aria-label="Limpar horário"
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
          onClick={() => alternarPainel()}
          aria-label="Abrir seletor de horário"
          className="sem-pilula flex size-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-combina-text-muted transition-colors hover:bg-combina-background hover:text-combina-primary disabled:pointer-events-none sm:size-9 sm:min-h-9 sm:min-w-9"
        >
          <IconeRelogio tamanho={18} />
        </button>
      </div>

      {!usarFolhaMobile && (
        <AnimatePresence>
          {aberto && (
            <m.div
              ref={painelRef}
              id={idDialogo}
              role="dialog"
              aria-modal="false"
              aria-label="Escolher horário"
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
              className={`vidro-espesso vidro-pop absolute right-0 z-40 w-[min(17.5rem,calc(100vw-2rem))] rounded-2xl border border-combina-border-base p-4 shadow-dropdown ${
                abrirAcima ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
              }`}
            >
              {conteudoPainel}
            </m.div>
          )}
        </AnimatePresence>
      )}

      {usarFolhaMobile && (
        <Folha
          aberta={aberto}
          aoFechar={() => setAberto(false)}
          titulo={rotulo ? `Escolher ${rotulo.toLowerCase()}` : 'Escolher horário'}
        >
          {conteudoPainel}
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

function separarDataHora(isoOuLocal?: string): { data: string; hora: string } {
  if (!isoOuLocal) return { data: '', hora: '' };
  const limpo = isoOuLocal.trim();
  const match = /^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/.exec(limpo);
  if (match) return { data: match[1], hora: match[2] };
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpo)) return { data: limpo, hora: '19:00' };
  const dt = new Date(limpo);
  if (!Number.isNaN(dt.getTime())) {
    const a = dt.getFullYear();
    const mes = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const h = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    return { data: `${a}-${mes}-${d}`, hora: `${h}:${min}` };
  }
  return { data: '', hora: '' };
}

export interface PropsCampoDataHora {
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
  onChange?: (valorDataHora: string) => void;
  className?: string;
  horaPadrao?: string;
}

export function CampoDataHora({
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
  onChange,
  className = '',
  horaPadrao = '19:00',
}: PropsCampoDataHora) {
  const idGerado = useId();
  const idData = id ?? `data-hora-${idGerado}`;
  const idHora = `${idData}-hora`;
  const nomeCampo = name ?? (rotulo ? id : undefined);

  const controlado = value !== undefined;
  const inicial = separarDataHora(controlado ? value : defaultValue);
  const [data, setData] = useState<string>(inicial.data);
  const [hora, setHora] = useState<string>(inicial.hora || horaPadrao);
  const [ultimoValue, setUltimoValue] = useState<string | undefined>(value);
  const inputOcultoRef = useRef<HTMLInputElement>(null);

  if (controlado && value !== ultimoValue) {
    setUltimoValue(value);
    const sep = separarDataHora(value);
    setData(sep.data);
    if (sep.hora) setHora(sep.hora);
  }

  // Suporte à restauração de rascunho (`src/lib/rascunho.ts`).
  useEffect(() => {
    const el = inputOcultoRef.current;
    if (!el) return;
    const aoRestaurar = () => {
      const sep = separarDataHora(el.value);
      setData(sep.data);
      if (sep.hora) setHora(sep.hora);
      onChange?.(el.value);
    };
    el.addEventListener('input', aoRestaurar);
    return () => el.removeEventListener('input', aoRestaurar);
  }, [onChange]);

  const minData = min
    ? separarDataHora(min).data || min.slice(0, 10)
    : undefined;
  const maxData = max
    ? separarDataHora(max).data || max.slice(0, 10)
    : undefined;

  const valorCombinado = data ? `${data}T${hora || horaPadrao}` : '';

  function notificarOculto(combinado: string) {
    if (inputOcultoRef.current) {
      inputOcultoRef.current.value = combinado;
      inputOcultoRef.current.dispatchEvent(new Event('input', { bubbles: true }));
      inputOcultoRef.current.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function aoMudarData(novaData: string) {
    setData(novaData);
    const h = hora || horaPadrao;
    const combinado = novaData ? `${novaData}T${h}` : '';
    notificarOculto(combinado);
    onChange?.(combinado);
  }

  function aoMudarHora(novaHora: string) {
    setHora(novaHora);
    const combinado = data ? `${data}T${novaHora || horaPadrao}` : '';
    notificarOculto(combinado);
    if (data) {
      onChange?.(combinado);
    }
  }

  const grade = (
    <div
      className={`grid grid-cols-1 gap-2 sm:grid-cols-[1fr_9.5rem] ${className}`}
    >
      {nomeCampo && (
        <input
          ref={inputOcultoRef}
          type="hidden"
          name={nomeCampo}
          value={valorCombinado}
          data-rascunho="1"
        />
      )}
      <CampoData
        id={idData}
        value={data}
        min={minData}
        max={maxData}
        required={required}
        disabled={disabled}
        erro={erro}
        onChange={aoMudarData}
        limpavel={!required}
      />
      <CampoHora
        id={idHora}
        value={hora}
        disabled={disabled}
        erro={erro}
        aria-label="Horário"
        onChange={aoMudarHora}
      />
    </div>
  );

  if (!rotulo && !ajuda) {
    return grade;
  }

  return (
    <div className="flex flex-col gap-1.5">
      {rotulo && (
        <label
          htmlFor={idData}
          className="text-sm font-semibold text-combina-dark"
        >
          {rotulo}
        </label>
      )}
      {grade}
      {ajuda && (
        <p
          id={`${idData}-ajuda`}
          className="text-[13px] leading-[18px] text-combina-text-muted"
        >
          {ajuda}
        </p>
      )}
    </div>
  );
}
