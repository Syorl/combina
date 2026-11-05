'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { toast } from '@/components/ui/toasts';
import { alternarFavorito } from './actions';

/**
 * Conclui a ação que o visitante começou antes de entrar (`?acao=favoritar` na loja): favorita, avisa e limpa o
 * parâmetro da URL para não repetir ao recarregar. Roda uma vez só.
 */
export function ConcluirAcao({ fornecedorId, nome, acao, jaFavorito }: { fornecedorId: string; nome: string; acao?: string; jaFavorito: boolean }) {
  const router = useRouter();
  const feito = useRef(false);
  useEffect(() => {
    if (acao !== 'favoritar' || feito.current) return;
    feito.current = true;
    void (async () => {
      if (!jaFavorito) {
        const r = await alternarFavorito(fornecedorId, true);
        toast(r.ok ? `${nome} foi para os seus favoritos.` : (r.erro ?? 'Não foi possível favoritar.'), r.ok ? undefined : { tipo: 'erro' });
      } else toast(`${nome} já está nos seus favoritos.`);
      router.replace(`/organizador/marketplace/${fornecedorId}`);
      router.refresh();
    })();
  }, [acao, fornecedorId, nome, jaFavorito, router]);
  return null;
}
