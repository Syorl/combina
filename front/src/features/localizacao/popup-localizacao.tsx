'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Folha } from '@/components/ui/folha';

/**
 * Popup de localização. Como rota interceptada (`modo="rota"`) fecha voltando para a tela de onde veio;
 * aberto direto pela URL (`modo="pagina"`) fecha indo para o destino. Folha no celular, diálogo no computador;
 * Esc, X, toque fora e "Agora não" fecham com a saída animada e devolvem o foco.
 */
export function PopupLocalizacao({ destino, modo, children }: { destino: string; modo: 'rota' | 'pagina'; children: React.ReactNode }) {
  const router = useRouter();
  const [aberta, setAberta] = useState(true);
  const fechando = useRef(false);

  function fechar() {
    if (fechando.current) return;
    fechando.current = true;
    setAberta(false);
    // Espera a saída animada da folha (150 ms) antes de trocar de rota.
    setTimeout(() => (modo === 'rota' ? router.back() : router.push(destino)), 170);
  }

  return (
    <Folha aberta={aberta} aoFechar={fechar} titulo="Onde será o seu evento?">
      <p className="text-sm text-combina-text-muted">Mostramos primeiro os fornecedores que atendem a sua cidade, do mais perto para o mais longe.</p>
      {children}
      <button type="button" onClick={fechar} className="sem-pilula inline-flex min-h-11 items-center justify-center self-center rounded-full px-5 text-sm font-bold text-combina-text-muted hover:text-combina-dark">
        Agora não
      </button>
    </Folha>
  );
}
