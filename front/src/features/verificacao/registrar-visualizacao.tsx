'use client';

import { useEffect } from 'react';
import { registrarVisualizacao } from './actions';

/** Registra a visualização da loja uma vez por sessão do navegador (sessionStorage guarda só os ids já contados). */
export function RegistrarVisualizacao({ fornecedorId }: { fornecedorId: string }) {
  useEffect(() => {
    const chave = `combina:visto:${fornecedorId}`;
    try {
      if (sessionStorage.getItem(chave)) return;
      sessionStorage.setItem(chave, '1');
    } catch {
      /* sem armazenamento: conta de novo na próxima visita, sem problema */
    }
    void registrarVisualizacao(fornecedorId).catch(() => undefined);
  }, [fornecedorId]);
  return null;
}
