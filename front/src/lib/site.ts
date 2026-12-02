/**
 * Endereço público do site, usado em links canônicos, Open Graph, sitemap e robots.
 * Em produção defina `SITE_URL` (ex.: https://combina.vercel.app); na Vercel faz fallback
 * para o domínio automático se `SITE_URL` não estiver preenchida.
 */
const urlVercel =
  process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;

export const SITE_URL = (
  process.env.SITE_URL?.trim() ||
  (urlVercel ? `https://${urlVercel.trim()}` : '') ||
  'http://localhost:3000'
).replace(/\/+$/, '');
