/**
 * Cenas dos tipos de evento, no mesmo idioma do logo: círculos, traço grafite (que vira claro no escuro) e terracota.
 * Decorativas (o texto do cartão diz o que é). Cores só por tokens, para o modo escuro funcionar sozinho.
 */
const T = 'var(--color-combina-primary)';
const G = 'var(--color-combina-dark)';
const F = 'var(--color-combina-primary-light)';

const base = { viewBox: '0 0 320 200', fill: 'none', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

/** Aniversário e festa: balões (círculos) presos por fios que se juntam num laço, e confete. */
export function CenaFesta({ className }: { className?: string }) {
  return (
    <svg {...base} className={className}>
      <circle cx="160" cy="110" r="78" fill={F} stroke="none" />
      <path d="M128 104c4 30 20 52 32 64M190 92c-6 34-20 58-30 76M160 98v70" stroke={G} strokeWidth="2" />
      <circle cx="128" cy="78" r="30" fill={T} />
      <circle cx="192" cy="68" r="28" stroke={G} />
      <circle cx="160" cy="62" r="22" fill={G} />
      <path d="M152 168l8 6 8-6" stroke={G} />
      <path d="M58 44l10 4-4 10M262 36v12M256 42h12M268 150l8 8M276 150l-8 8" stroke={T} />
      <circle cx="70" cy="150" r="5" stroke={G} />
      <circle cx="248" cy="104" r="4" fill={T} stroke="none" />
    </svg>
  );
}

/** Casamento: as alianças são os dois círculos do Combina, entrelaçados. */
export function CenaCasamento({ className }: { className?: string }) {
  return (
    <svg {...base} className={className}>
      <circle cx="160" cy="104" r="80" fill={F} stroke="none" />
      <circle cx="134" cy="104" r="44" stroke={T} strokeWidth="12" />
      <circle cx="186" cy="104" r="44" stroke={G} strokeWidth="12" />
      {/* Cruzamento de cima: a aliança terracota passa por cima. */}
      <path d="M155 65.4A44 44 0 0 1 169.6 78.1" stroke={T} strokeWidth="12" strokeLinecap="butt" />
      <path d="M128 46l6-12 6 12-6 4z" fill={T} stroke="none" />
      <path d="M64 60v12M58 66h12M258 150v10M253 155h10" stroke={G} />
      <circle cx="258" cy="56" r="5" stroke={T} />
      <circle cx="74" cy="152" r="4" fill={G} stroke="none" />
    </svg>
  );
}

/** Corporativo: palco com púlpito e o círculo de luz do refletor. */
export function CenaCorporativo({ className }: { className?: string }) {
  return (
    <svg {...base} className={className}>
      <ellipse cx="160" cy="160" rx="112" ry="20" fill={F} stroke="none" />
      <path d="M232 20l-40 132M248 20l8 132" stroke={G} strokeWidth="2" strokeDasharray="2 8" />
      <circle cx="240" cy="18" r="10" fill={G} stroke="none" />
      <circle cx="160" cy="70" r="20" fill={T} stroke="none" />
      <path d="M126 160v-46a10 10 0 0 1 10-10h48a10 10 0 0 1 10 10v46" stroke={G} />
      <path d="M140 120h40" stroke={T} />
      <path d="M176 98l18-16" stroke={G} />
      <circle cx="196" cy="80" r="5" fill={G} stroke="none" />
      <path d="M48 160h24M248 160h24" stroke={G} />
      <circle cx="60" cy="140" r="12" stroke={G} />
      <circle cx="262" cy="140" r="12" stroke={T} />
    </svg>
  );
}
