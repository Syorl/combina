/**
 * Utilitário de escape de HTML e sanitização de links para e-mails do Combina.
 */

/**
 * Escapa caracteres sensíveis em strings para evitar injeção de HTML/scripts nos e-mails.
 */
export function escaparHtml(valor: unknown): string {
  if (valor === null || valor === undefined) {
    return '';
  }
  const str = String(valor);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Garante que qualquer link incluído em botões ou textos seja estritamente baseado no SITE_URL.
 * Se uma URL externa for informada, apenas o caminho interno é mantido, prevenindo phishing.
 */
export function montarLinkSeguro(caminhoOuUrl: string, siteUrlPadrao: string): string {
  const base = (siteUrlPadrao || 'http://localhost:3000').replace(/\/+$/, '');
  if (!caminhoOuUrl || typeof caminhoOuUrl !== 'string') {
    return base;
  }

  const linkTrim = caminhoOuUrl.trim();
  if (linkTrim.startsWith('/')) {
    return `${base}${linkTrim}`;
  }

  try {
    const url = new URL(linkTrim);
    // Se pertencer ao mesmo domínio, permite a URL completa
    if (url.origin === new URL(base).origin) {
      return url.toString();
    }
    // Se for URL externa, utiliza apenas o pathname + search + hash com a base do site
    return `${base}${url.pathname}${url.search}${url.hash}`;
  } catch {
    // Não é URL absoluta válida, assume relativo
    const limpo = linkTrim.replace(/^https?:\/\/[^/]+/i, '');
    return `${base}${limpo.startsWith('/') ? limpo : `/${limpo}`}`;
  }
}
