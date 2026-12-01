'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LEGENDAS, TELAS } from './telas-celular';

/**
 * Pessoa (vista pela mão) que segura o celular na palma. A tela do celular é o app de verdade, em HTML/CSS,
 * trocando sozinha em loop: busca com mapa → proposta → conversa → "Combinou.". A cada tela muda a pessoa (tom de pele).
 *
 * Anatomia (caixa 480×600): o aparelho apoia na palma; os quatro dedos envolvem a lateral direita por trás e só
 * aparecem além da borda; o polegar fica apoiado na lateral esquerda, sem cobrir a tela; o pulso sai pela borda do
 * disco do logo (recorte "pop-out"), sem degradê.
 *
 * Camadas: disco e anel do logo → mão (atrás do aparelho, recortada pelo disco) → celular (HTML) → polegar.
 * Movimento: flutuação leve, inclinação com o ponteiro (só ponteiro fino) e com a rolagem.
 * `prefers-reduced-motion`: uma tela parada, sem loop nem inclinação.
 *
 * Para trocar a ilustração por uma foto no futuro, passe `foto` (ex.: `<Image src=… fill priority alt="" />`):
 * ela ocupa o lugar da mão e dos círculos, e `tela` ajusta onde o celular de HTML fica sobre a foto
 * (em % da caixa 480×600).
 */

const PELES = [
  { pele: '#E8B994', sombra: '#C48D66' },
  { pele: '#9A5F3A', sombra: '#744324' },
  { pele: '#F3D1B5', sombra: '#D4A684' },
  { pele: '#5E3A22', sombra: '#3F2514' },
];

const INTERVALO_MS = 3800;
/** Largura em que as telas são desenhadas; o celular escala o conjunto (o texto nunca é montado em tamanho minúsculo). */
const LARGURA_TELA = 240;

type Posicao = { left: string; top: string; width: string; height: string };
const TELA_PADRAO: Posicao = { left: '27.5%', top: '6.5%', width: '45%', height: '75%' };

/** Contorno da mão: pulso → lateral do polegar → (atrás do aparelho) → dedos além da borda direita → lateral da palma → pulso. */
const MAO =
  'M176 640 L184 560 C170 530 132 506 120 470 L120 420 L330 236 L348 244 ' +
  'C370 240 386 254 383 272 C381 283 372 288 362 289 ' +
  'C380 292 391 306 387 321 C384 331 374 335 364 335 ' +
  'C381 340 388 354 382 366 C378 374 369 377 360 377 ' +
  'C374 383 377 396 370 405 C366 411 360 414 358 420 ' +
  'C362 468 338 518 304 552 L312 640 Z';

/** Vincos entre os dedos (de fora para a borda do aparelho). */
const VINCOS = ['M362 289 C356 290 352 291 348 290', 'M364 335 C357 336 352 337 348 336', 'M360 377 C355 378 351 379 348 378'];

export function MaoComCelular({ foto, tela = TELA_PADRAO }: { foto?: React.ReactNode; tela?: Posicao }) {
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [reduzido, setReduzido] = useState(false);
  const [visivel, setVisivel] = useState(true);
  const caixa = useRef<HTMLDivElement>(null);
  const moldura = useRef<HTMLDivElement>(null);

  // Movimento reduzido: tela parada (a primeira) e nada de inclinação.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const ler = () => setReduzido(mq.matches);
    ler();
    mq.addEventListener('change', ler);
    return () => mq.removeEventListener('change', ler);
  }, []);

  // Escala das telas: medida real da moldura (o CSS já traz um valor aproximado por largura, sem salto na carga).
  useLayoutEffect(() => {
    const el = moldura.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (!width) return;
      const escala = width / LARGURA_TELA;
      el.style.setProperty('--escala', escala.toFixed(4));
      el.style.setProperty('--altura-tela', `${(height / escala).toFixed(1)}px`);
    });
    ro.observe(el);
    return () => ro.disconnect();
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
      el.style.setProperty('--sy', `${(-rolagem * 24).toFixed(1)}px`);
      el.style.setProperty('--sr', `${(rolagem * 4).toFixed(2)}deg`);
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(aplicar);
    };
    const fino = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
      const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
      ry = Math.max(-1, Math.min(1, dx)) * 5;
      rx = Math.max(-1, Math.min(1, -dy)) * 3;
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
  const p = PELES[mostrando];

  return (
    <figure className="mao-celular relative mx-auto w-full max-w-[300px] sm:max-w-[360px] md:max-w-[460px]">
      <div ref={caixa} className="mao-palco" style={{ ['--pele' as string]: p.pele, ['--pele-sombra' as string]: p.sombra }}>
        <div className="mao-inclina relative aspect-[480/600] w-full" aria-hidden="true">
          {foto ? (
            <div className="absolute inset-0 overflow-hidden rounded-[32px]">{foto}</div>
          ) : (
            <svg viewBox="0 0 480 600" className="absolute inset-0 h-full w-full overflow-visible">
              <defs>
                <clipPath id="mao-recorte">
                  <circle cx="220" cy="330" r="220" />
                </clipPath>
              </defs>
              {/* Os círculos do logo: o disco é o palco (a mão sai dele), o anel passa por trás. */}
              <g className="encontro-disco"><circle cx="220" cy="330" r="220" fill="var(--color-combina-primary)" /></g>
              <g className="encontro-anel"><circle cx="318" cy="318" r="186" fill="none" stroke="var(--color-combina-dark)" strokeWidth="14" /></g>
              <g clipPath="url(#mao-recorte)" className="mao-camada">
                <path d={MAO} fill="var(--pele)" />
                {/* Sombra do aparelho sobre a palma, logo abaixo da base. */}
                <path d="M146 489 C190 506 300 506 344 489 L344 482 L146 482 Z" fill="var(--pele-sombra)" opacity="0.55" />
                {VINCOS.map((d) => <path key={d} d={d} fill="none" stroke="var(--pele-sombra)" strokeWidth="2.5" strokeLinecap="round" />)}
                {/* Prega do pulso. */}
                <path d="M196 540 C226 548 270 548 296 538" fill="none" stroke="var(--pele-sombra)" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
              </g>
            </svg>
          )}

          {/* O celular: corpo escuro (é o aparelho, igual em qualquer tema) e a tela de verdade. */}
          <div className="mao-celular-corpo absolute rounded-[13%/6.4%] bg-[#16181d] p-[3.2%] shadow-[0_24px_48px_-18px_rgba(22,24,29,0.6)] ring-1 ring-white/10" style={tela}>
            <div ref={moldura} className="mao-tela relative h-full w-full overflow-hidden rounded-[10%/4.9%] bg-combina-background">
              <span className="absolute left-1/2 top-[1.6%] z-20 block h-[3.2%] w-[30%] -translate-x-1/2 rounded-full bg-[#16181d]" />
              <div className="mao-tela-palco">
                {TELAS.map((Tela, i) => (
                  <div key={i} className="mao-tela-cena absolute inset-0" data-estado={i === mostrando ? 'ativa' : i === (mostrando + TELAS.length - 1) % TELAS.length ? 'saindo' : 'espera'}>
                    <Tela />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {!foto ? (
            <svg viewBox="0 0 480 600" className="mao-camada pointer-events-none absolute inset-0 h-full w-full overflow-visible">
              {/* Polegar apoiado na lateral esquerda: encosta na borda do aparelho, não na tela. */}
              <path
                d="M120 470 C108 438 104 398 108 364 C110 348 124 340 132 350 C137 358 137 400 137 436 C138 456 144 474 152 486 C140 492 126 486 120 470 Z"
                fill="var(--pele)"
              />
              <path d="M137 372 C137 404 137 432 138 454" fill="none" stroke="var(--pele-sombra)" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M113 360 C115 351 125 348 129 355 L130 370 C125 374 116 373 113 368 Z" fill="#fff" opacity="0.28" />
            </svg>
          ) : null}
        </div>

        {/* Legenda que acompanha a tela, flutuando ao lado do celular. */}
        <p aria-hidden="true" className="mao-legenda absolute left-0 top-[18%] rounded-full bg-combina-surface px-4 py-2 text-sm font-extrabold text-combina-dark shadow-[var(--shadow-marca)] md:-left-6 md:text-[15px]">
          <span key={mostrando} className="mao-legenda-texto inline-block">{LEGENDAS[mostrando]}</span>
        </p>
      </div>

      <figcaption className="sr-only">
        Uma mão segurando o celular com o Combina aberto: a busca de buffets no mapa, uma proposta recebida, a conversa com o fornecedor e a confirmação &quot;Combinou.&quot;.
      </figcaption>

      {reduzido ? null : (
        /* Passos: barra segmentada; o segmento atual se enche no tempo da troca (só transform). */
        <div className="-mt-4 flex items-center justify-center gap-2 md:-mt-8">
          <div className="flex items-center gap-1" role="group" aria-label="Telas do exemplo">
            {TELAS.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setAtual(i);
                  setPausado(true);
                }}
                aria-label={`Mostrar: ${LEGENDAS[i]}`}
                aria-current={i === mostrando ? 'step' : undefined}
                className="mao-passo sem-pilula flex min-h-11 min-w-11 items-center justify-center rounded-full"
              >
                <span className="relative block h-1 w-8 overflow-hidden rounded-full bg-combina-border-focus">
                  <span
                    key={`${i}-${mostrando}-${pausado}`}
                    className="mao-passo-fill absolute inset-0 origin-left rounded-full bg-combina-dark"
                    data-estado={i < mostrando ? 'feito' : i === mostrando ? (pausado ? 'feito' : 'enchendo') : 'depois'}
                    style={{ ['--duracao' as string]: `${INTERVALO_MS}ms` }}
                  />
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPausado((v) => !v)}
            aria-label={pausado ? 'Continuar a troca de telas' : 'Pausar a troca de telas'}
            className="mao-passo flex size-11 min-h-11 min-w-11 items-center justify-center rounded-full text-combina-text-muted hover:bg-combina-surface hover:text-combina-dark sm:size-8 sm:min-h-8 sm:min-w-8"
          >
            {pausado ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
            )}
          </button>
        </div>
      )}
    </figure>
  );
}
