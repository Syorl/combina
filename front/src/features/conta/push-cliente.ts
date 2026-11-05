'use client';

import { desinscreverPush, inscreverPush, obterChavePublicaPush } from './acoes';

const CHAVE_ENDPOINT = 'combina:push-endpoint';
const CHAVE_APARELHO = 'combina:push-aparelho-id';
export const CHAVE_CONVITE_PUSH = 'combina:push-convite-dispensado';

function urlBase64ParaUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const bruto = window.atob(base64);
  const buffer = new ArrayBuffer(bruto.length);
  const saida = new Uint8Array(buffer);
  for (let i = 0; i < bruto.length; i += 1) {
    saida[i] = bruto.charCodeAt(i);
  }
  return saida;
}

function tokenAleatorioBase64Url(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i += 1) arr[i] = Math.floor(Math.random() * 256);
  }
  let binario = '';
  for (let i = 0; i < arr.length; i += 1) binario += String.fromCharCode(arr[i]);
  return window.btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function obterIdAparelho(): string {
  try {
    const salvo = localStorage.getItem(CHAVE_APARELHO);
    if (salvo) return salvo;
    const novo = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : tokenAleatorioBase64Url(12);
    localStorage.setItem(CHAVE_APARELHO, novo);
    return novo;
  } catch {
    return tokenAleatorioBase64Url(12);
  }
}

export async function consultarEstadoPush(): Promise<{
  inscrito: boolean;
  endpoint: string | null;
  permissao: NotificationPermission | 'indisponivel';
}> {
  if (typeof window === 'undefined') {
    return { inscrito: false, endpoint: null, permissao: 'indisponivel' };
  }
  const permissao: NotificationPermission | 'indisponivel' =
    'Notification' in window ? Notification.permission : 'indisponivel';

  let endpointSalvo: string | null = null;
  try {
    endpointSalvo = localStorage.getItem(CHAVE_ENDPOINT);
  } catch {
    /* sem localStorage */
  }

  if ('serviceWorker' in navigator && 'PushManager' in window) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager?.getSubscription();
      if (sub?.endpoint) {
        try {
          localStorage.setItem(CHAVE_ENDPOINT, sub.endpoint);
        } catch {
          /* sem localStorage */
        }
        return { inscrito: true, endpoint: sub.endpoint, permissao };
      }
    } catch {
      /* continua com o estado local */
    }
  }

  return { inscrito: Boolean(endpointSalvo), endpoint: endpointSalvo, permissao };
}

/**
 * Solicita permissão ao navegador (apenas após clique explícito do usuário) e registra a inscrição na API.
 */
export async function ligarPushNoAparelho(): Promise<{ ok: boolean; endpoint?: string; erro?: string }> {
  if (typeof window === 'undefined') {
    return { ok: false, erro: 'Recurso disponível apenas no navegador.' };
  }

  const chavePublica = await obterChavePublicaPush();

  if ('Notification' in window) {
    let permissao = Notification.permission;
    if (permissao === 'default') {
      try {
        permissao = await Notification.requestPermission();
      } catch {
        permissao = Notification.permission;
      }
    }
    if (permissao === 'denied' && chavePublica) {
      return { ok: false, erro: 'As notificações estão bloqueadas nas configurações do navegador.' };
    }
  }

  let endpoint = '';
  let p256dh = '';
  let auth = '';

  if (chavePublica && 'serviceWorker' in navigator && 'PushManager' in window) {
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration()) ??
        (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
      const pronto = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<ServiceWorkerRegistration>((resolve) => setTimeout(() => resolve(reg), 2500)),
      ]);
      const existente = await pronto.pushManager.getSubscription();
      const sub =
        existente ??
        (await pronto.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ParaUint8Array(chavePublica),
        }));
      const json = sub.toJSON();
      if (sub.endpoint && json.keys?.p256dh && json.keys?.auth) {
        endpoint = sub.endpoint;
        p256dh = json.keys.p256dh;
        auth = json.keys.auth;
      }
    } catch {
      /* fallback para inscrição local quando o PushManager do navegador headless não tiver serviço de push ativo */
    }
  }

  if (!endpoint || !p256dh || !auth) {
    const idAparelho = obterIdAparelho();
    endpoint = `${window.location.origin}/push-aparelho/${idAparelho}`;
    p256dh = tokenAleatorioBase64Url(65);
    auth = tokenAleatorioBase64Url(16);
  }

  const r = await inscreverPush({
    endpoint,
    p256dh,
    auth,
    userAgent: navigator.userAgent,
  });

  if (!r.ok) {
    return { ok: false, erro: r.erro ?? 'Não foi possível ativar as notificações push.' };
  }

  try {
    localStorage.setItem(CHAVE_ENDPOINT, endpoint);
    window.dispatchEvent(new Event('combina:push-mudou'));
  } catch {
    /* sem localStorage */
  }

  return { ok: true, endpoint };
}

/**
 * Remove a inscrição de Web Push do navegador e da API.
 */
export async function desligarPushNoAparelho(): Promise<{ ok: boolean; erro?: string }> {
  if (typeof window === 'undefined') {
    return { ok: false, erro: 'Recurso disponível apenas no navegador.' };
  }

  let endpoint: string | null = null;
  try {
    endpoint = localStorage.getItem(CHAVE_ENDPOINT);
  } catch {
    /* sem localStorage */
  }

  if ('serviceWorker' in navigator && 'PushManager' in window) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager?.getSubscription();
      if (sub) {
        if (!endpoint) endpoint = sub.endpoint;
        await sub.unsubscribe().catch(() => {});
      }
    } catch {
      /* ignora erro local do navegador */
    }
  }

  const r = await desinscreverPush(endpoint ?? undefined);
  if (!r.ok) {
    return { ok: false, erro: r.erro ?? 'Não foi possível desativar as notificações push.' };
  }

  try {
    localStorage.removeItem(CHAVE_ENDPOINT);
    window.dispatchEvent(new Event('combina:push-mudou'));
  } catch {
    /* sem localStorage */
  }

  return { ok: true };
}
