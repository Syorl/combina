import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { DesenhoSelo } from '@/components/ui/selos-confianca';

/**
 * As quatro telas do celular do herói, feitas com o próprio sistema visual do app (tokens, tipografia, selos):
 * acompanham o tema claro/escuro sozinhas. Tudo em `em`, a partir do tamanho de fonte do celular (que segue a
 * largura dele por container query), então a tela escala inteira sem imagem.
 */

const cartao = 'rounded-[1em] bg-combina-surface shadow-card';

function BarraStatus() {
  return (
    <div className="flex items-center justify-between px-[1.1em] pb-[0.4em] pt-[0.7em] text-[0.62em] font-bold text-combina-dark">
      <span className="tabular-nums">9:41</span>
      <span className="flex items-center gap-[0.35em]">
        <span className="flex items-end gap-[0.12em]">
          {[0.35, 0.55, 0.75, 0.95].map((a) => <span key={a} className="block w-[0.22em] rounded-sm bg-combina-dark" style={{ height: `${a}em` }} />)}
        </span>
        <span className="relative block h-[0.75em] w-[1.5em] rounded-[0.25em] border-[0.1em] border-combina-dark"><span className="absolute inset-[0.12em] right-[0.4em] rounded-[0.1em] bg-combina-dark" /></span>
      </span>
    </div>
  );
}

/** 1. Busca com mapa: buffets perto do bairro, pinos no mapa e o cartão do primeiro resultado. */
function TelaBusca() {
  return (
    <div className="flex h-full flex-col">
      <BarraStatus />
      <div className="px-[0.9em]">
        <div className="flex items-center gap-[0.5em] rounded-full bg-combina-surface px-[0.9em] py-[0.55em] text-[0.72em] shadow-card">
          <svg width="1.1em" height="1.1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span className="font-bold">Buffet</span>
          <span className="text-combina-text-muted">em Pinheiros, 14 mar</span>
        </div>
      </div>
      {/* Mapa desenhado em CSS: quarteirões, um parque e os pinos. */}
      <div className="relative mx-[0.9em] mt-[0.7em] flex-1 overflow-hidden rounded-[1em] bg-[light-dark(#eef0ea,#1d2420)]">
        <div className="absolute inset-0 opacity-90 [background:repeating-linear-gradient(90deg,transparent_0_2.6em,light-dark(#ffffff,#2b332e)_2.6em_3em),repeating-linear-gradient(0deg,transparent_0_2.2em,light-dark(#ffffff,#2b332e)_2.2em_2.55em)]" />
        <div className="absolute -left-[0.6em] top-[1.4em] h-[4em] w-[5.5em] rotate-[-8deg] rounded-[1.4em] bg-[light-dark(#cfe5c9,#244331)]" />
        <div className="absolute right-[-1em] top-[45%] h-[0.7em] w-[140%] origin-right rotate-[-24deg] bg-[light-dark(#ffffff,#36403a)]" />
        {[['22%', '58%', '★ 4,8'], ['62%', '24%', '★ 4,6'], ['74%', '66%', '★ 4,9']].map(([l, t, n], i) => (
          <span key={l} className={`absolute flex -translate-x-1/2 -translate-y-full flex-col items-center ${i === 0 ? 'z-10' : ''}`} style={{ left: l, top: t }}>
            <span className={`rounded-full px-[0.5em] py-[0.2em] text-[0.58em] font-extrabold shadow-card ${i === 0 ? 'bg-combina-primary text-white' : 'bg-combina-surface text-combina-dark'}`}>{n}</span>
            <span className={`mt-[-0.1em] block size-[0.45em] rotate-45 ${i === 0 ? 'bg-combina-primary' : 'bg-combina-surface'}`} />
          </span>
        ))}
        <span className="absolute left-[44%] top-[44%] block size-[0.8em] rounded-full border-[0.2em] border-white bg-combina-info-text shadow-card" />
      </div>
      <div className={`${cartao} mx-[0.9em] mb-[1em] mt-[-2.2em] relative flex items-center gap-[0.7em] p-[0.7em]`}>
        <span className="flex size-[2.6em] shrink-0 items-center justify-center rounded-[0.8em] bg-combina-primary-light p-[0.3em]"><IlustracaoCategoria categoria="BUFFET" className="size-full" /></span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-[0.82em] leading-[1.2]">Mesa Farta Buffet</strong>
          <span className="mt-[0.2em] flex items-center gap-[0.35em] text-[0.6em] font-bold">
            <span className="inline-flex items-center gap-[0.25em] rounded-full bg-combina-info-bg px-[0.5em] py-[0.15em] text-combina-info-text [--selo-vazado:var(--color-combina-info-bg)]"><DesenhoSelo tipo="verificado" tamanho={9} />Verificado</span>
            <span className="inline-flex items-center gap-[0.25em] rounded-full bg-combina-success-bg px-[0.5em] py-[0.15em] text-combina-success-text"><DesenhoSelo tipo="rapido" tamanho={9} />Rápido</span>
          </span>
          <span className="mt-[0.25em] block truncate whitespace-nowrap text-[0.66em] text-combina-text-muted">a partir de <strong className="text-combina-dark">R$ 89</strong> por pessoa</span>
        </span>
      </div>
    </div>
  );
}

/** 2. Proposta recebida: valor, sinal e o que está incluso. */
function TelaProposta() {
  return (
    <div className="flex h-full flex-col">
      <BarraStatus />
      <div className="flex flex-1 flex-col gap-[0.6em] px-[0.9em] pb-[1em]">
        <p className="text-[0.66em] font-bold text-combina-text-muted">Proposta de Mesa Farta Buffet</p>
        <div className={`${cartao} p-[0.9em]`}>
          <p className="text-[1.6em] font-extrabold leading-none tracking-[-0.03em] tabular-nums">R$ 6.900</p>
          <p className="mt-[0.35em] text-[0.62em] text-combina-text-muted">120 convidados, 5 horas de serviço</p>
          <div className="mt-[0.7em] grid grid-cols-2 gap-[0.4em] text-[0.62em]">
            <span className="rounded-[0.8em] bg-combina-background px-[0.7em] py-[0.5em]"><span className="block text-combina-text-muted">Sinal (30%)</span><strong>R$ 2.070</strong></span>
            <span className="rounded-[0.8em] bg-combina-background px-[0.7em] py-[0.5em]"><span className="block text-combina-text-muted">Saldo</span><strong>R$ 4.830</strong></span>
          </div>
        </div>
        <ul className={`${cartao} flex flex-col gap-[0.45em] p-[0.9em] text-[0.66em]`}>
          {['Entrada, prato principal e sobremesa', 'Mesa de doces', 'Garçons e louça'].map((i) => (
            <li key={i} className="flex items-center gap-[0.5em]">
              <span className="flex size-[1.3em] shrink-0 items-center justify-center rounded-full bg-combina-success-bg text-combina-success-text">
                <svg width="0.8em" height="0.8em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
              </span>
              {i}
            </li>
          ))}
        </ul>
        <div className={`${cartao} flex items-center gap-[0.6em] p-[0.7em] text-[0.62em]`}>
          <span className="text-[1.5em] font-extrabold leading-none">4,8</span>
          <span className="flex-1 leading-[1.3] text-combina-text-muted">nota de 32 organizadores<br />que já contrataram</span>
          <span className="inline-flex items-center gap-[0.3em] rounded-full bg-combina-success-bg px-[0.6em] py-[0.25em] font-bold text-combina-success-text"><DesenhoSelo tipo="rapido" tamanho={9} />Rápido</span>
        </div>
        <span className="mt-auto rounded-full bg-combina-primary py-[0.75em] text-center text-[0.72em] font-bold text-white">Aceitar proposta</span>
        <span className="text-center text-[0.58em] text-combina-text-muted">Válida até 20 de fevereiro</span>
      </div>
    </div>
  );
}

/** 3. Conversa em tempo real com o fornecedor. */
function TelaConversa() {
  return (
    <div className="flex h-full flex-col">
      <BarraStatus />
      <div className="flex items-center gap-[0.6em] border-b border-combina-border-light px-[0.9em] pb-[0.6em]">
        <span className="flex size-[2.2em] items-center justify-center rounded-full bg-combina-primary-light p-[0.3em]"><IlustracaoCategoria categoria="BUFFET" className="size-full" /></span>
        <span>
          <strong className="block text-[0.74em] leading-[1.2]">Mesa Farta Buffet</strong>
          <span className="flex items-center gap-[0.3em] text-[0.56em] text-combina-success-text"><span className="block size-[0.6em] rounded-full bg-combina-success-text" />online</span>
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-end gap-[0.5em] px-[0.9em] pb-[0.8em] text-[0.68em] leading-[1.35]">
        <span className="max-w-[82%] self-end rounded-[1.2em] rounded-br-[0.35em] bg-combina-primary px-[0.9em] py-[0.55em] text-white">Dá para trocar a sobremesa por uma mesa de doces?</span>
        <span className="max-w-[82%] rounded-[1.2em] rounded-bl-[0.35em] bg-combina-surface px-[0.9em] py-[0.55em] shadow-card">Dá sim! Já ajustei a proposta, sem mudar o valor.</span>
        <span className="max-w-[82%] self-end rounded-[1.2em] rounded-br-[0.35em] bg-combina-primary px-[0.9em] py-[0.55em] text-white">Perfeito, vou aceitar agora.</span>
        <span className="flex items-center gap-[0.4em] text-[0.85em] text-combina-text-muted"><span className="digitando" />digitando</span>
      </div>
      <div className="mx-[0.9em] mb-[1em] flex items-center justify-between rounded-full bg-combina-surface px-[0.9em] py-[0.55em] text-[0.64em] text-combina-text-muted shadow-card">
        Escreva uma mensagem
        <span className="flex size-[1.8em] items-center justify-center rounded-full bg-combina-primary text-white">
          <svg width="0.9em" height="0.9em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
        </span>
      </div>
    </div>
  );
}

/** 4. "Combinou.": os dois círculos do logo se encontram e a data fica garantida. */
function TelaCombinou() {
  return (
    <div className="flex h-full flex-col">
      <BarraStatus />
      <div className="flex flex-1 flex-col items-center justify-center gap-[0.8em] px-[1.1em] pb-[1.2em] text-center">
        <svg viewBox="0 0 120 80" className="tela-combinou w-[62%] overflow-visible" aria-hidden="true">
          <circle className="tela-combinou-disco" cx="48" cy="40" r="30" fill="var(--color-combina-primary)" />
          <circle className="tela-combinou-anel" cx="74" cy="40" r="27" fill="none" stroke="var(--color-combina-dark)" strokeWidth="5" />
        </svg>
        <p className="text-[1.7em] font-extrabold leading-none tracking-[-0.03em]">Combinou.</p>
        <p className="text-[0.68em] leading-[1.4] text-combina-text-subtle">Sinal pago. O sábado, 14 de março, está garantido com Mesa Farta Buffet.</p>
        <div className={`${cartao} mt-[0.4em] w-full p-[0.8em] text-left text-[0.62em]`}>
          <span className="flex justify-between"><span>Contrato</span><strong className="text-combina-success-text">Aceito pelos dois</strong></span>
          <span className="mt-[0.5em] flex justify-between"><span>Orçamento usado</span><strong>46%</strong></span>
          <span className="mt-[0.4em] block h-[0.45em] rounded-full bg-combina-border-base"><span className="block h-full w-[46%] rounded-full bg-combina-primary" /></span>
        </div>
      </div>
    </div>
  );
}

export const TELAS = [TelaBusca, TelaProposta, TelaConversa, TelaCombinou];

/** O que cada tela mostra, para o leitor de tela e para a legenda que flutua ao lado do celular. */
export const LEGENDAS = ['12 buffets perto de você', 'Proposta recebida', 'Respondeu em 8 min', 'Data garantida'];
