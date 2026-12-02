'use client';

import { useRegistrarAcaoFixa, useRodape } from '@/components/layout/estado-rodape';

/**
 * Ação principal da tela (enviar, aceitar, pagar sinal, salvar) no alcance do polegar:
 * no celular fica fixa embaixo, de largura cheia, logo acima da barra inferior (e desce junto quando ela some);
 * no computador volta ao fluxo da página, alinhada à direita. Ações secundárias ficam no topo ou num menu ⋯.
 *
 * Passe o próprio botão/link como filho (ex.: `<button className={classeBotao + ' w-full'}>`), ou um `<form>` inteiro.
 * `semBarra`: telas sem barra inferior (ex.: dentro de uma folha), cola no fundo da área segura.
 */
export function AcaoPrincipalFixa({ children, semBarra = false }: { children: React.ReactNode; semBarra?: boolean }) {
  const { barraOculta } = useRodape();
  useRegistrarAcaoFixa();
  return (
    <>
      {/* Reserva o espaço da ação no fim do conteúdo, para nada ficar escondido atrás dela no celular. */}
      <div aria-hidden="true" className="h-20 md:hidden" />
      <div
        data-barra-oculta={barraOculta && !semBarra ? '' : undefined}
        className={`acao-fixa fixed inset-x-0 z-[29] px-4 md:static md:z-auto md:flex md:justify-end md:px-0 ${semBarra ? 'bottom-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]' : 'sobre-barra'}`}
      >
        <div className="vidro-fino rounded-[16px] p-1 shadow-dropdown md:p-0 md:shadow-none md:[background:none] md:[backdrop-filter:none] [&>*]:w-full md:[&>*]:w-auto">{children}</div>
      </div>
    </>
  );
}
