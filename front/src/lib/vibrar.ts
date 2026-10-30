/** Feedback tátil leve (10 ms) em ações confirmadas: só se o aparelho suporta e o usuário não pediu menos movimento. */
export function vibrar(ms = 10): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Chrome só vibra depois de um toque do usuário na página; sem isso ele só registra um aviso no console.
  const ativacao = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ativacao && !ativacao.hasBeenActive) return;
  navigator.vibrate(ms);
}
