/**
 * Rascunho local de formulário (só neste aparelho, em `localStorage`): guarda o que foi digitado para
 * não se perder ao voltar/recarregar, e é apagado ao enviar. Nunca guarda senha, arquivo, campo oculto
 * nem códigos; expira em 7 dias. Tudo em try/catch: sem armazenamento a tela funciona igual.
 */
const PREFIXO = 'combina:rascunho:';
const VALIDADE_MS = 7 * 24 * 3600 * 1000;
const SENSIVEL = /senha|token|codigo|código|cvv|cartao|cartão/i;

type Valores = Record<string, string>;

function guardavel(el: Element): el is HTMLInputElement | HTMLTextAreaElement {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return false;
  if (!el.name || SENSIVEL.test(el.name) || el.autocomplete === 'one-time-code') return false;
  if (el instanceof HTMLInputElement && el.type === 'hidden') return el.dataset.rascunho === '1';
  if (el instanceof HTMLInputElement && ['password', 'file', 'checkbox', 'submit', 'button', 'search'].includes(el.type)) return false;
  return true;
}

export function salvarRascunho(chave: string, form: HTMLFormElement): void {
  try {
    const valores: Valores = {};
    let temConteudo = false;
    for (const el of Array.from(form.elements)) {
      if (!guardavel(el)) continue;
      if (el instanceof HTMLInputElement && el.type === 'radio') {
        if (el.checked) {
          valores[el.name] = el.value;
          temConteudo = true;
        }
      } else {
        valores[el.name] = el.value;
        if (el.value.trim() !== '') temConteudo = true;
      }
    }
    // Só grava se houve digitação/preenchimento real; formulário vazio não vira rascunho.
    if (!temConteudo) return;
    localStorage.setItem(PREFIXO + chave, JSON.stringify({ em: Date.now(), valores }));
  } catch {
    /* sem armazenamento: segue sem rascunho */
  }
}

export function limparRascunho(chave: string): void {
  try {
    localStorage.removeItem(PREFIXO + chave);
  } catch {
    /* ignora */
  }
}

/** Reaplica o que a pessoa tinha digitado (o rascunho só existe se houve digitação). Devolve `true` se mudou algum campo. */
export function restaurarRascunho(chave: string, form: HTMLFormElement): boolean {
  try {
    const bruto = localStorage.getItem(PREFIXO + chave);
    if (!bruto) return false;
    const { em, valores } = JSON.parse(bruto) as { em: number; valores: Valores };
    if (Date.now() - em > VALIDADE_MS) {
      localStorage.removeItem(PREFIXO + chave);
      return false;
    }
    let restaurou = false;
    for (const el of Array.from(form.elements)) {
      if (!guardavel(el) || !(el.name in valores)) continue;
      // Nunca sobrescreve campo que a pessoa já está digitando ou que já tem conteúdo
      if (typeof document !== 'undefined' && document.activeElement === el) continue;
      if (el instanceof HTMLInputElement && el.type === 'radio') {
        if (el.value === valores[el.name] && !el.checked) {
          el.click();
          restaurou = true;
        }
        continue;
      }
      // Se o campo já tem valor digitado pela pessoa, ou se o rascunho tem valor vazio, não sobrescreve
      if (el.value.trim() !== '') continue;
      if (!valores[el.name] || valores[el.name].trim() === '') continue;
      if (el.value === valores[el.name]) continue;
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, valores[el.name]);
      el.dispatchEvent(new Event('input', { bubbles: true })); // avisa o React (campos controlados e máscaras)
      restaurou = true;
    }
    return restaurou;
  } catch {
    return false;
  }
}
