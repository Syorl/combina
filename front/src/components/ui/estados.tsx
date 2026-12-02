'use client';

import { useOnline } from '@/components/pwa/rede';
import { Icone } from './icones';

/**
 * Estado de erro do design: fundo vermelho claro, mensagem e "Tentar de novo" (44 px+).
 * Sem internet, troca a mensagem para a de offline (o que já estava na tela continua visível).
 */
export function ErroComTentar({ mensagem, aoTentar }: { mensagem: string; aoTentar: () => void }) {
  const online = useOnline();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-[18px] border border-combina-danger-text/20 bg-combina-danger-bg p-6 text-center text-combina-danger-text">
      <Icone nome={online ? 'alerta' : 'wifiOff'} tamanho={26} />
      <p className="max-w-prose text-[15px] font-medium leading-[22px]">
        {online ? mensagem : 'Você está sem internet. Mostrando o que foi salvo. Volte a tentar quando a conexão voltar.'}
      </p>
      <button
        type="button"
        onClick={aoTentar}
        className="inline-flex min-h-12 items-center justify-center rounded-[12px] bg-combina-primary px-6 font-semibold text-combina-on-primary hover:bg-combina-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary"
      >
        Tentar de novo
      </button>
    </div>
  );
}
