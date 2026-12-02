import type { Categoria } from '@/types/dominio';
import { CAMINHOS, type NomeIcone } from './icones';

const TERRACOTA = 'var(--cor-acao, #D6246E)';
const GRAFITE = 'var(--color-combina-dark)';

/**
 * Ilustrações de traço por categoria, no estilo do logo (duas cores da paleta: terracota e grafite).
 * Servem de atalho de categoria, estado vazio e capa de loja sem foto. Decorativas: `aria-hidden`.
 */
const DESENHOS: Record<Categoria, React.ReactNode> = {
  BUFFET: (
    <>
      <path d="M10 44h44" stroke={GRAFITE} />
      <path d="M14 44a18 18 0 0 1 36 0" stroke={TERRACOTA} />
      <path d="M32 24v-4" stroke={GRAFITE} />
      <circle cx="32" cy="18" r="2.5" stroke={GRAFITE} />
      <path d="M8 50h48" stroke={GRAFITE} />
    </>
  ),
  BEBIDAS: (
    <>
      <path d="M20 12h24l-3 16a9 9 0 0 1-18 0z" stroke={TERRACOTA} />
      <path d="M32 37v15M24 52h16" stroke={GRAFITE} />
      <path d="M24 20h16" stroke={GRAFITE} />
    </>
  ),
  DECORACAO: (
    <>
      <ellipse cx="24" cy="24" rx="10" ry="12" stroke={TERRACOTA} />
      <ellipse cx="42" cy="28" rx="9" ry="11" stroke={GRAFITE} />
      <path d="M24 36c0 8 6 10 8 16M42 39c0 6-6 8-10 13" stroke={GRAFITE} />
    </>
  ),
  FOTOGRAFIA: (
    <>
      <rect x="8" y="20" width="48" height="32" rx="6" stroke={GRAFITE} />
      <circle cx="32" cy="36" r="9" stroke={TERRACOTA} />
      <path d="M22 20l3-6h14l3 6" stroke={GRAFITE} />
      <path d="M48 28h2" stroke={TERRACOTA} />
    </>
  ),
  VIDEO: (
    <>
      <rect x="8" y="20" width="34" height="26" rx="5" stroke={GRAFITE} />
      <path d="M42 29l14-8v22l-14-8z" stroke={TERRACOTA} />
      <circle cx="17" cy="28" r="2" stroke={TERRACOTA} />
    </>
  ),
  MUSICA: (
    <>
      <path d="M26 46V16l24-6v30" stroke={GRAFITE} />
      <circle cx="19" cy="46" r="7" stroke={TERRACOTA} />
      <circle cx="43" cy="40" r="7" stroke={TERRACOTA} />
      <path d="M26 24l24-6" stroke={GRAFITE} />
    </>
  ),
  ESPACO: (
    <>
      <path d="M8 52V30L32 12l24 18v22z" stroke={GRAFITE} />
      <path d="M26 52V38a6 6 0 0 1 12 0v14" stroke={TERRACOTA} />
      <path d="M8 52h48" stroke={GRAFITE} />
    </>
  ),
  CERIMONIAL: (
    <>
      <rect x="14" y="10" width="36" height="46" rx="5" stroke={GRAFITE} />
      <path d="M24 10V6h16v4" stroke={GRAFITE} />
      <path d="M22 28l4 4 8-9" stroke={TERRACOTA} />
      <path d="M22 42h20" stroke={GRAFITE} />
    </>
  ),
  OUTROS: (
    <>
      <path d="M32 8l5 15 15 5-15 5-5 15-5-15-15-5 15-5z" stroke={TERRACOTA} />
      <circle cx="50" cy="12" r="3" stroke={GRAFITE} />
      <circle cx="14" cy="50" r="2.5" stroke={GRAFITE} />
    </>
  ),
};

export function IlustracaoCategoria({ categoria, className = 'size-16' }: { categoria: Categoria; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {DESENHOS[categoria] ?? DESENHOS.OUTROS}
    </svg>
  );
}

/**
 * Ilustração de estado vazio no mesmo estilo (traço grafite e terracota): um cartão inclinado com o desenho
 * do tema, confete e um brilho. Todos os estados vazios usam esta; o tema vem do mesmo nome do ícone.
 */
export function IlustracaoVazio({ nome, className = 'size-24' }: { nome: NomeIcone; className?: string }) {
  return (
    <svg viewBox="0 0 96 96" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <circle cx="48" cy="50" r="34" fill="var(--color-combina-primary-light)" stroke="none" />
      <rect x="22" y="24" width="52" height="52" rx="14" fill="var(--color-combina-surface-2)" stroke={GRAFITE} transform="rotate(-6 48 50)" />
      <g transform="translate(30 32) scale(1.5)" stroke={TERRACOTA} strokeWidth="1.7">
        {CAMINHOS[nome].map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <path d="M78 20v8M74 24h8" stroke={GRAFITE} />
      <circle cx="16" cy="30" r="3" stroke={TERRACOTA} />
      <circle cx="82" cy="72" r="2.5" stroke={GRAFITE} />
      <path d="M14 70l6 2-2 6" stroke={TERRACOTA} />
    </svg>
  );
}
