import { Icone } from '@/components/ui/icones';

/**
 * "Do pedido à festa": quatro passos com uma tela de exemplo cada. No computador, com suporte a scroll-driven
 * animations e sem `prefers-reduced-motion`, um celular fica preso ao lado e troca de tela conforme o passo lido
 * (view timelines --passo-1..4, ver inicio.css). Sem suporte, no celular ou com movimento reduzido, cada passo mostra
 * a própria tela, parada. As telas são ilustrações (aria-hidden): quem lê o passo é o texto.
 */
const PASSOS: Array<[string, string]> = [
  ['Conte sobre o evento', 'Data, cidade, convidados e orçamento. Em poucos minutos o pedido está pronto para os fornecedores.'],
  ['Receba e compare propostas', 'Valor, sinal e o que está incluso lado a lado, com a nota de quem já contratou.'],
  ['Converse antes de decidir', 'Tire dúvidas no chat com o fornecedor, em tempo real, sem trocar de aplicativo.'],
  ['Contrate e acompanhe', 'Pague o sinal, garanta a data e siga orçamento, tarefas e equipe num só painel.'],
];

const cartao = 'rounded-2xl bg-combina-surface p-3 shadow-card';

function Tela({ n }: { n: number }) {
  if (n === 0)
    return (
      <div className="flex flex-col gap-3">
        <div className={cartao}>
          <p className="text-[11px] font-bold text-combina-text-muted">Novo evento</p>
          <p className="text-[17px] font-extrabold leading-[22px]">Casamento Ana e Léo</p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[12px]">
            <span className="rounded-xl bg-combina-background px-2 py-1.5"><strong className="block">14 mar</strong>sábado, 18h</span>
            <span className="rounded-xl bg-combina-background px-2 py-1.5"><strong className="block">120</strong>convidados</span>
          </div>
        </div>
        <div className={cartao}>
          <p className="mb-2 text-[11px] font-bold text-combina-text-muted">O que você precisa</p>
          <div className="flex flex-wrap gap-1.5 text-[12px] font-bold">
            {['Buffet', 'Decoração', 'Fotografia'].map((c) => <span key={c} className="rounded-full bg-combina-primary px-2.5 py-1 text-white">{c}</span>)}
            {['Música', 'Bebidas'].map((c) => <span key={c} className="rounded-full border border-combina-border-focus px-2.5 py-1">{c}</span>)}
          </div>
        </div>
        <span className="rounded-full bg-combina-dark py-2.5 text-center text-[13px] font-bold text-white">Pedir propostas</span>
      </div>
    );
  if (n === 1)
    return (
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-extrabold">3 propostas para Buffet</p>
        {([['Sabor da Casa', 'R$ 8.400', '4,9', 'Melhor nota'], ['Mesa Farta', 'R$ 6.900', '4,6', 'Menor preço'], ['Panela de Barro', 'R$ 9.100', '4,7', null]] as const).map(([nome, valor, nota, selo]) => (
          <div key={nome} className={`${cartao} flex items-center gap-3`}>
            <span className="size-9 shrink-0 rounded-xl bg-combina-primary-light" />
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-[13px]">{nome}</strong>
              <span className="text-[11px] text-combina-text-muted">★ {nota}</span>
            </span>
            <span className="text-right">
              <strong className="block text-[14px]">{valor}</strong>
              {selo ? <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${selo === 'Menor preço' ? 'bg-combina-success-bg text-combina-success-text' : 'bg-combina-primary-light text-combina-primary-dark'}`}>{selo}</span> : null}
            </span>
          </div>
        ))}
        <span className="mt-1 rounded-full border-[1.5px] border-combina-border-focus py-2 text-center text-[13px] font-bold">Comparar lado a lado</span>
      </div>
    );
  if (n === 2)
    return (
      <div className="flex flex-col gap-2 text-[13px] leading-[18px]">
        <p className="mb-1 flex items-center gap-2 font-extrabold"><span className="size-7 rounded-full bg-combina-primary-light" />Mesa Farta</p>
        <span className="max-w-[80%] self-end rounded-2xl rounded-br-md bg-combina-primary px-3 py-2 text-white">Dá para trocar a sobremesa por uma mesa de doces?</span>
        <span className="max-w-[80%] rounded-2xl rounded-bl-md bg-combina-surface px-3 py-2 shadow-card">Dá sim! Ajusto a proposta e mando hoje.</span>
        <span className="max-w-[80%] self-end rounded-2xl rounded-br-md bg-combina-primary px-3 py-2 text-white">Perfeito, obrigada!</span>
        <span className="flex items-center gap-1 text-[11px] text-combina-text-muted"><span className="digitando" />Mesa Farta está digitando</span>
      </div>
    );
  return (
    <div className="relative flex flex-col items-center gap-3 overflow-hidden rounded-2xl bg-combina-surface px-3 py-6 text-center shadow-card">
      <span className="confete-fixo" />
      <span className="flex size-14 items-center justify-center rounded-full bg-combina-success-bg text-combina-success-text"><Icone nome="check" tamanho={28} /></span>
      <strong className="text-[17px] leading-[22px]">Contratado!</strong>
      <span className="text-[12px] text-combina-text-subtle">Sinal pago. A data de 14 de março está garantida com Mesa Farta.</span>
      <span className="mt-1 w-full rounded-xl bg-combina-background p-2 text-left text-[12px]">
        <span className="flex justify-between"><span>Orçamento usado</span><strong>46%</strong></span>
        <span className="mt-1.5 block h-1.5 rounded-full bg-combina-border-base"><span className="block h-full w-[46%] rounded-full bg-combina-primary" /></span>
      </span>
    </div>
  );
}

function Celular({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div aria-hidden="true" className={`relative mx-auto w-full max-w-[300px] rounded-[40px] border-[6px] border-combina-dark-surface bg-combina-background p-4 pt-8 shadow-dropdown ${className}`}>
      <span className="absolute left-1/2 top-2.5 h-1.5 w-16 -translate-x-1/2 rounded-full bg-combina-dark-surface" />
      {children}
    </div>
  );
}

export function Historia() {
  return (
    <div className="historia grid gap-10 lg:grid-cols-[1fr_340px] lg:gap-16">
      <ol className="flex flex-col gap-12 lg:gap-0">
        {PASSOS.map(([titulo, texto], i) => (
          <li key={titulo} className={`historia-passo historia-passo-${i + 1} flex flex-col gap-5 lg:min-h-[72vh] lg:justify-center`}>
            <div className="flex max-w-md flex-col gap-2">
              <span className="historia-marca relative flex size-11 items-center justify-center rounded-full border-2 border-combina-dark text-base font-extrabold">{i + 1}</span>
              <h3 className="text-2xl font-extrabold leading-[30px] tracking-[-0.4px] md:text-[28px] md:leading-9">{titulo}</h3>
              <p className="text-base leading-6 text-combina-text-subtle">{texto}</p>
            </div>
            {/* Tela própria do passo (celular, sem suporte ou movimento reduzido). */}
            <Celular className="historia-tela-solta"><Tela n={i} /></Celular>
          </li>
        ))}
      </ol>
      {/* Celular preso ao lado (só computador com scroll-driven animations). */}
      <div className="historia-palco hidden">
        <div className="sticky top-[14vh]">
          <Celular className="min-h-[520px]">
            {PASSOS.map((p, i) => (
              <div key={p[0]} className={`historia-tela historia-tela-${i + 1} absolute inset-x-4 top-8`}><Tela n={i} /></div>
            ))}
          </Celular>
        </div>
      </div>
    </div>
  );
}
