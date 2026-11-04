/**
 * Abertura da página inicial: os dois círculos do logo, em escala de palco. Na carga eles deslizam um até o outro
 * e se sobrepõem como no logo (anel por cima do disco); na base aparece o selo "Combinou.". É o único movimento que não responde a uma ação. Tudo CSS (inicio.css), sem JS.
 */
export function Encontro() {
  return (
    <div className="encontro relative mx-auto w-full max-w-[520px]" aria-hidden="true">
      <svg viewBox="0 0 480 360" className="mt-6 h-auto w-full overflow-visible">
        {/* Confete: só aparece junto com o selo. */}
        <g className="encontro-confete">
          <circle cx="72" cy="58" r="7" fill="none" stroke="var(--color-combina-primary)" strokeWidth="3" />
          <circle cx="430" cy="64" r="5" fill="var(--color-combina-dark)" />
          <path d="M412 300l10 4-4 10" fill="none" stroke="var(--color-combina-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M52 286v14M45 293h14" stroke="var(--color-combina-dark)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="250" cy="22" r="4" fill="var(--color-combina-primary)" />
        </g>
        <g className="encontro-disco">
          <circle cx="190" cy="180" r="120" fill="var(--color-combina-primary)" />
        </g>
        <g className="encontro-anel">
          <circle cx="290" cy="180" r="108" fill="none" stroke="var(--color-combina-dark)" strokeWidth="14" />
        </g>
      </svg>
      {/* Rótulos fora dos círculos, sobre o confete de cima: legíveis em qualquer tema. */}
      <span className="encontro-rotulo absolute left-[22%] top-[3%] text-sm font-extrabold text-combina-primary-dark md:text-base">Você</span>
      <span className="encontro-rotulo absolute right-[12%] top-[3%] text-sm font-extrabold text-combina-dark md:text-base">Fornecedor</span>
      <span className="encontro-selo absolute left-1/2 top-[84%] -translate-x-1/2 whitespace-nowrap rounded-full bg-combina-surface px-4 py-2 text-[15px] font-extrabold text-combina-dark shadow-[var(--shadow-marca)] md:text-base">
        Combinou.
      </span>
    </div>
  );
}
