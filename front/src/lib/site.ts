/**
 * Endereço público do site, usado em links canônicos, Open Graph, sitemap e robots.
 * Em produção defina `SITE_URL` (ex.: https://combina.app); sem ela, vale o endereço local.
 */
export const SITE_URL = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
