import 'server-only';

export const API_URL = process.env.API_URL_INTERNA ?? 'http://api:4000';
/** Nome do cookie de sessão do BFF. No Plano B (Firebase Hosting clássico com rewrite), use `__session`. */
export const COOKIE_SESSAO = process.env.COOKIE_SESSAO_NOME?.trim() || 'sessao';
/** Segredo compartilhado só na rede interna: a API dá ao servidor do front um limite maior (renderização de todos sai do mesmo IP). */
export const INTERNO_SEGREDO = process.env.INTERNO_SEGREDO ?? '';
