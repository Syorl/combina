'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

export const CHAVE_ULTIMA_ROTA = 'combina:ultima-rota';

/** Lê o último caminho visitado fora das telas de acesso (para o popup de entrar saber para onde voltar). */
export function lerUltimaRota(): string | null {
  try {
    return sessionStorage.getItem(CHAVE_ULTIMA_ROTA);
  } catch {
    return null;
  }
}

/**
 * Guarda no `sessionStorage` a última página que não é de acesso. Como o popup de entrar abre por cima da página
 * atual (rota interceptada), é daqui que ele sabe para onde voltar depois do login. O servidor valida de novo:
 * só caminhos internos valem.
 */
export function RastreadorRota() {
  const caminho = usePathname();
  const busca = useSearchParams().toString();
  useEffect(() => {
    if (caminho.startsWith('/auth') || caminho.startsWith('/localizacao')) return;
    try {
      sessionStorage.setItem(CHAVE_ULTIMA_ROTA, busca ? `${caminho}?${busca}` : caminho);
    } catch {
      /* sem armazenamento: volta ao painel */
    }
  }, [caminho, busca]);
  return null;
}
