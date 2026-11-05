'use client';

import { useEffect, useRef, useState } from 'react';
import { LEGENDAS, TELAS } from './telas-celular';

/**
 * Pessoa (vista pela mão e o antebraço) que segura o celular na palma da mão. A tela do celular é o app de verdade,
 * em HTML/CSS, trocando sozinha em loop: busca com mapa → proposta → conversa → "Combinou.".
 * Cada tela é de uma pessoa diferente: o tom de pele e a manga mudam junto com a tela.
 *
 * Camadas: círculos do logo (fundo) → palma e dedos por trás → celular (HTML) → polegar e pontas dos dedos.
 * Movimento: flutuação leve, inclinação com o ponteiro (só ponteiro fino) e com a rolagem.
 * `prefers-reduced-motion`: uma tela parada, sem loop nem inclinação.
 *
 * Para trocar a ilustração por uma foto no futuro, passe `foto` (ex.: `<Image src=… fill priority alt="" />`):
 * ela ocupa o lugar da mão e dos círculos, e `tela` ajusta onde o celular de HTML fica sobre a foto
 * (em % da caixa 480×600).
 */

const PESSOAS = [
  { pele: '#E8B994', sombra: '#C9946C', manga: 'var(--color-combina-primary)' },
  { pele: '#9A5F3A', sombra: '#7A4626', manga: 'var(--color-combina-dark-surface)' },
  { pele: '#F3D1B5', sombra: '#D9AC8A', manga: '#17663F' },
  { pele: '#5E3A22', sombra: '#432716', manga: '#8A4B00' },
];

const INTERVALO_MS = 3400;

/** [topo, ponta] de cada dedo na caixa 480×600: indicador, médio, anelar, mínimo. */
const DEDOS: Array<[number, number]> = [[262, 396], [298, 404], [334, 398], [370, 384]];

type Posicao = { left: string; top: string; width: string; height: string };
const TELA_PADRAO: Posicao = { left: '27.5%', top: '6.5%', width: '45%', height: '75%' };

export function MaoComCelular({ foto, tela = TELA_PADRAO }: { foto?: React.ReactNode; tela?: Posicao }) {
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [reduzido, setReduzido] = useState(false);
  const [visivel, setVisivel] = useState(true);
  const caixa = useRef<HTMLDivElement>(null);

  // Movimento reduzido: tela parada (a primeira) e nada de inclinação.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const ler = () => setReduzido(mq.matches);
    ler();
    mq.addEventListener('change', ler);
    return () => mq.removeEventListener('change', ler);
  }, []);

  // Só troca de tela enquanto aparece na tela e a aba está aberta.
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisivel(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduzido || pausado || !visivel) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setAtual((n) => (n + 1) % TELAS.length);
    }, INTERVALO_MS);
    return () => window.clearInterval(id);
  }, [reduzido, pausado, visivel]);

  // Inclinação: ponteiro (só ponteiro fino) e rolagem, via variáveis CSS num quadro de animação.
  useEffect(() => {
    const el = caixa.current;
    if (!el || reduzido) return;
    let quadro = 0;
    let rx = 0;
    let ry = 0;
    const aplicar = () => {
      quadro = 0;
      const rolagem = Math.min(1, window.scrollY / 600);
      el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      el.style.setProperty('--sy', `${(-rolagem * 28).toFixed(1)}px`);
      el.style.setProperty('--sr', `${(rolagem * 5).toFixed(2)}deg`);
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(aplicar);
    };
    const fino = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
      const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
      ry = Math.max(-1, Math.min(1, dx)) * 6;
      rx = Math.max(-1, Math.min(1, -dy)) * 4;
      agendar();
    };
    if (fino) window.addEventListener('pointermove', mover, { passive: true });
    window.addEventListener('scroll', agendar, { passive: true });
    aplicar();
    return () => {
      if (fino) window.removeEventListener('pointermove', mover);
      window.removeEventListener('scroll', agendar);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, [reduzido]);

  const mostrando = reduzido ? 0 : atual;
  const p = PESSOAS[mostrando];

  return (
    <figure className="mao-celular relative mx-auto w-full max-w-[300px] sm:max-w-[360px] md:max-w-[460px]">
      <div ref={caixa} className="mao-palco" style={{ ['--pele' as string]: p.pele, ['--pele-sombra' as string]: p.sombra, ['--manga' as string]: p.manga }}>
        <div className="mao-inclina relative aspect-[480/600] w-full" aria-hidden="true">
          {foto ? (
            <div className="absolute inset-0 overflow-hidden rounded-[32px]">{foto}</div>
          ) : (
            <>
              {/* Fundo: os círculos do logo se encontram atrás da mão na carga (mesmo movimento da abertura). */}
              <svg viewBox="0 0 480 600" className="absolute inset-0 h-full w-full overflow-visible">
                <g className="encontro-disco"><circle cx="168" cy="268" r="150" fill="var(--color-combina-primary)" /></g>
                <g className="encontro-anel"><circle cx="318" cy="300" r="134" fill="none" stroke="var(--color-combina-dark)" strokeWidth="16" /></g>
              </svg>
              {/* Atrás do celular: antebraço com manga, palma e dedos que abraçam a borda direita. */}
              <svg viewBox="0 0 480 600" className="mao-camada absolute inset-0 h-full w-full overflow-visible">
                <path d="M196 612 L206 520 C214 500 286 498 300 516 L328 612 Z" fill="var(--pele)" />
                <path d="M188 612 L196 566 C226 552 300 552 318 566 L336 612 Z" fill="var(--manga)" />
                <path d="M196 566 C226 552 300 552 318 566 L320 578 C298 566 222 566 194 580 Z" fill="#000" opacity="0.14" />
                <path d="M150 440 C150 410 340 410 346 440 C352 500 310 540 250 540 C186 540 146 500 150 440 Z" fill="var(--pele)" />
                {/* Dedos: indicador ao mínimo, cada um com a sombra de baixo para separar do vizinho. */}
                <g transform="rotate(-7 340 330)">
                  {DEDOS.map(([y, fim]) => (
                    <g key={y}>
                      <rect x={300} y={y + 3} width={fim - 300} height={32} rx={16} fill="var(--pele-sombra)" />
                      <rect x={300} y={y} width={fim - 300} height={32} rx={16} fill="var(--pele)" />
                      <path d={`M${fim - 24} ${y + 9} q4 7 0 14`} fill="none" stroke="var(--pele-sombra)" strokeWidth="2" strokeLinecap="round" />
                    </g>
                  ))}
                </g>
              </svg>
            </>
          )}

          {/* O celular: corpo escuro (é o aparelho, igual em qualquer tema) e a tela de verdade. */}
          <div className="mao-celular-corpo absolute rounded-[13%/6.4%] bg-[#16181d] p-[3.2%] shadow-[0_30px_60px_-20px_rgba(22,24,29,0.55)] ring-1 ring-white/10" style={tela}>
            <div className="mao-tela relative h-full w-full overflow-hidden rounded-[10%/4.9%] bg-combina-background">
              <span className="absolute left-1/2 top-[1.6%] z-20 block h-[3.2%] w-[30%] -translate-x-1/2 rounded-full bg-[#16181d]" />
              {TELAS.map((Tela, i) => (
                <div key={i} className="mao-tela-cena absolute inset-0" data-estado={i === mostrando ? 'ativa' : i === (mostrando + TELAS.length - 1) % TELAS.length ? 'saindo' : 'espera'}>
                  <Tela />
                </div>
              ))}
            </div>
          </div>

          {!foto ? (
            <svg viewBox="0 0 480 600" className="mao-camada pointer-events-none absolute inset-0 h-full w-full overflow-visible">
              {/* Pontas dos dedos sobre a borda direita do aparelho. */}
              <g transform="rotate(-7 340 330)">
                {DEDOS.map(([y]) => (
                  <rect key={y} x={336} y={y} width={36} height={32} rx={16} fill="var(--pele)" />
                ))}
              </g>
              {/* Polegar subindo pela borda esquerda, com a unha. */}
              <path d="M118 486 C110 446 112 404 124 374 C130 358 156 360 158 378 C162 410 166 446 184 478 Z" fill="var(--pele)" stroke="var(--pele-sombra)" strokeWidth="2" strokeLinejoin="round" />
              <path d="M129 384 C130 371 150 370 152 384 L151 394 C145 398 135 398 130 394 Z" fill="#fff" opacity="0.2" />
              <path d="M150 470 C170 486 230 492 262 488" fill="none" stroke="var(--pele-sombra)" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ) : null}
        </div>

        {/* Legenda que acompanha a tela, flutuando ao lado do celular. */}
        <p aria-hidden="true" className="mao-legenda absolute left-0 top-[58%] rounded-full bg-combina-surface px-4 py-2 text-sm font-extrabold text-combina-dark shadow-[var(--shadow-marca)] md:-left-6 md:text-[15px]">
          <span key={mostrando} className="mao-legenda-texto inline-block">{LEGENDAS[mostrando]}</span>
        </p>
      </div>

      <figcaption className="sr-only">
        Uma mão segurando o celular com o Combina aberto: a busca de buffets no mapa, uma proposta recebida, a conversa com o fornecedor e a confirmação &quot;Combinou.&quot;.
      </figcaption>

      {reduzido ? null : (
        <div className="mt-3 flex items-center justify-center gap-3">
          <div className="flex gap-1.5" role="group" aria-label="Telas do exemplo">
            {TELAS.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setAtual(i);
                  setPausado(true);
                }}
                aria-label={`Mostrar: ${LEGENDAS[i]}`}
                aria-pressed={i === mostrando}
                className="sem-pilula flex size-6 items-center justify-center rounded-full"
              >
                <span className={`mao-ponto block h-1.5 w-5 rounded-full ${i === mostrando ? 'bg-combina-dark' : 'scale-x-[0.3] bg-combina-border-focus'}`} />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPausado((v) => !v)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-combina-text-muted hover:bg-combina-surface hover:text-combina-dark"
          >
            {pausado ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
            )}
            {pausado ? 'Continuar' : 'Pausar'}
          </button>
        </div>
      )}
    </figure>
  );
}
