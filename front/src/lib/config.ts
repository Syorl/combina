import 'server-only';

export const API_URL = process.env.API_URL_INTERNA ?? 'http://api:4000';
export const COOKIE_SESSAO = 'sessao';
/** Segredo compartilhado só na rede interna: a API dá ao servidor do front um limite maior (renderização de todos sai do mesmo IP). */
export const INTERNO_SEGREDO = process.env.INTERNO_SEGREDO ?? '';
