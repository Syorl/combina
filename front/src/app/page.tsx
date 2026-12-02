import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Icone, Logo, type NomeIcone } from '@/components/ui/icones';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { classeBotao, classeBotaoEscuro, classeBotaoSecundario } from '@/components/ui/blocos';
import { CenaCasamento, CenaCorporativo, CenaFesta } from '@/features/inicio/cenas';
import { MaoComCelular } from '@/features/inicio/mao-celular';
import { NumerosVivos, type Estatisticas } from '@/features/inicio/numeros-vivos';
import { API_URL } from '@/lib/config';
import { Historia } from '@/features/inicio/historia';
import { CATEGORIAS } from '@/lib/formatar';
import { obterUsuario } from '@/lib/sessao';
import type { Categoria } from '@/types/dominio';
import '@/features/inicio/inicio.css';

const CENAS: Array<[string, string, (p: { className?: string }) => React.ReactNode]> = [
  ['Aniversários e festas', 'Do buffet ao DJ, para a festa de 15 anos ou o churrasco dos 40.', CenaFesta],
  ['Casamentos', 'Espaço, cerimonial, flores e fotografia, combinados com calma.', CenaCasamento],
  ['Eventos corporativos', 'Convenções, lançamentos e confraternizações com nota fiscal e prazo.', CenaCorporativo],
];

const GARANTIAS: Array<[NomeIcone, string, string]> = [
  ['escudo', 'Fornecedores aprovados', 'Cada loja passa pela equipe antes de aparecer na busca.'],
  ['carteira', 'Reembolso integral', 'Se o fornecedor cancelar, o seu dinheiro volta inteiro.'],
  ['mensagem', 'Tudo por escrito', 'Proposta, conversa e combinados ficam guardados no evento.'],
];

const tituloSecao = 'text-[28px] font-extrabold leading-9 tracking-[-0.6px] md:text-[40px] md:leading-[46px] md:tracking-[-1px]';

/** Números da plataforma (rota pública, cache de 10 min). Sem resposta ou com a base vazia, a seção não aparece. */
async function estatisticas(): Promise<Estatisticas | null> {
  try {
    const r = await fetch(`${API_URL}/publico/estatisticas`, { next: { revalidate: 600 } });
    if (!r.ok) return null;
    const e = (await r.json()) as Estatisticas;
    return e.fornecedoresAprovados > 0 ? e : null;
  } catch {
    return null;
  }
}

export default async function BoasVindas() {
  if (await obterUsuario()) redirect('/painel');
  const numeros = await estatisticas();
  return (
    <div className="min-h-screen overflow-x-clip bg-combina-surface">
      <header className="vidro-regular sticky top-0 z-30 border-b border-combina-border-base">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-2 md:px-8">
          <Link href="/" aria-label="Combina, ir para o início" className="inline-flex min-h-11 min-w-11 items-center justify-center -ml-1.5 px-1.5 sm:ml-0 sm:px-0">
            <Logo />
          </Link>
          <nav aria-label="Acesso" className="ml-auto flex items-center gap-2">
            <Link href="/auth/login" className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-bold text-combina-dark hover:bg-combina-background">
              Entrar
            </Link>
            <Link href="/auth/cadastro" className={`${classeBotaoEscuro} min-h-11 text-sm`}>
              Criar conta
            </Link>
          </nav>
        </div>
      </header>

      <main className="inicio-quadros">
        {/* Abertura: título forte à esquerda, o encontro dos círculos à direita (no celular, em cima). */}
        <section aria-label="Abertura" className="inicio-quadro">
          <div className="inicio-quadro-conteudo grid items-center gap-6 md:grid-cols-[1.05fr_0.95fr] md:gap-10">
          <div className="order-2 flex flex-col gap-6 md:order-1">
            <h1 className="text-[40px] font-extrabold leading-[44px] tracking-[-1.2px] md:text-[64px] md:leading-[66px] md:tracking-[-2px]">
              Seu evento inteiro, combinado em um só lugar.
            </h1>
            <p className="max-w-[46ch] text-[17px] leading-[26px] text-combina-text-subtle md:text-lg md:leading-7">
              Encontre fornecedores, compare propostas, contrate e acompanhe o orçamento sem planilha nem grupo de mensagens.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/auth/cadastro" className={classeBotao}>
                Criar conta e começar
              </Link>
              <Link href="/auth/login" className={classeBotaoSecundario}>
                Já tenho conta
              </Link>
            </div>
          </div>
          <div className="order-1 md:order-2">
            <MaoComCelular />
          </div>
          </div>
        </section>

        {numeros ? (
          <section aria-label="O Combina em números" className="inicio-quadro quadro-rosa">
            <div className="inicio-quadro-conteudo">
              <NumerosVivos e={numeros} />
              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href="/auth/cadastro" className={classeBotao}>Encontrar fornecedores</Link>
                <p className="text-[15px] leading-[22px] text-combina-text-subtle">Números de hoje, contados direto na plataforma.</p>
              </div>
            </div>
          </section>
        ) : null}

        <section aria-labelledby="tipos" className="inicio-quadro">
          <div className="inicio-quadro-conteudo">
          <h2 id="tipos" className={tituloSecao}>Que festa é a sua?</h2>
          <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {CENAS.map(([titulo, texto, Cena]) => (
              <li key={titulo} className="min-w-0">
                <Link href="/auth/cadastro" className="cena-cartao group flex h-full flex-col overflow-hidden rounded-3xl bg-combina-surface shadow-card outline-offset-4 transition-shadow hover:shadow-marca focus-visible:outline-2 focus-visible:outline-combina-primary">
                  {/* Proporção no próprio SVG: no Safari do iPhone, aspect-ratio no flex pai com SVG em h-full estourava o cartão. */}
                  <span className="block px-6 pt-6">
                    <Cena className="block aspect-[16/10] h-auto w-full" />
                  </span>
                  <span className="flex flex-col gap-1 p-6 pt-2">
                    <span className="text-xl font-extrabold tracking-[-0.3px] group-hover:underline">{titulo}</span>
                    <span className="text-[15px] leading-[22px] text-combina-text-subtle">{texto}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          </div>
        </section>

        <section aria-labelledby="como-funciona" className="inicio-quadro">
          <div className="inicio-quadro-conteudo">
          <h2 id="como-funciona" className={tituloSecao}>Do pedido à festa</h2>
          <p className="mt-2 max-w-[52ch] text-[17px] leading-[26px] text-combina-text-subtle">Quatro passos, um painel. Role para ver como fica no seu celular.</p>
          <div className="mt-10">
            <Historia />
          </div>
          </div>
        </section>

        <section aria-labelledby="garantias" className="inicio-quadro quadro-escuro">
          <div className="inicio-quadro-conteudo text-white">
            <h2 id="garantias" className={`${tituloSecao} max-w-[18ch] !text-white`}>Imprevisto? Você não fica na mão.</h2>
            <ul className="mt-8 grid gap-6 md:grid-cols-3">
              {GARANTIAS.map(([icone, titulo, texto]) => (
                <li key={titulo} className="flex flex-col gap-2">
                  <span className="flex size-11 items-center justify-center rounded-full bg-white/10 text-white">
                    <Icone nome={icone} tamanho={20} />
                  </span>
                  <span className="text-lg font-extrabold">{titulo}</span>
                  <span className="text-[15px] leading-[22px] text-white/80">{texto}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="categorias" className="inicio-quadro">
          <div className="inicio-quadro-conteudo">
          <h2 id="categorias" className={tituloSecao}>Tudo o que o seu evento precisa</h2>
          <ul className="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
            {(Object.entries(CATEGORIAS) as Array<[Categoria, string]>).map(([chave, nome]) => (
              <li key={chave} className="flex flex-col items-center gap-2 rounded-2xl bg-combina-surface px-2 py-4 text-center shadow-card">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-combina-primary-light p-2">
                  <IlustracaoCategoria categoria={chave} className="size-full" />
                </span>
                <span className="text-[13px] font-bold leading-[18px]">{nome}</span>
              </li>
            ))}
          </ul>
          </div>
        </section>

        <section aria-labelledby="fornecedor" className="inicio-quadro quadro-rosa relative overflow-hidden">
          <div className="inicio-quadro-conteudo relative flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between">
            <div className="relative">
              <h2 id="fornecedor" className="text-2xl font-extrabold tracking-[-0.4px] md:text-[30px] md:leading-9">Tem um negócio de eventos?</h2>
              <p className="mt-1 max-w-[46ch] text-[15px] leading-[22px] text-combina-text-subtle">Monte a sua loja, mostre o portfólio e receba pedidos de quem já tem data marcada.</p>
            </div>
            <Link href="/auth/cadastro" className={`${classeBotao} relative`}>Quero ser fornecedor</Link>
            <svg aria-hidden="true" viewBox="0 0 200 120" className="pointer-events-none absolute -bottom-10 -right-8 w-56 opacity-60 md:opacity-100" fill="none">
              <circle cx="80" cy="70" r="46" fill="var(--color-combina-primary)" opacity="0.18" />
              <circle cx="122" cy="70" r="42" stroke="var(--color-combina-dark)" strokeOpacity="0.18" strokeWidth="8" />
            </svg>
          </div>
        </section>
      </main>

      <footer className="border-t border-combina-border-base bg-combina-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-6 md:px-8">
          <Logo />
          <p className="text-sm text-combina-text-muted">Planejamento de eventos, do pedido ao dia da festa. Projeto acadêmico, pagamentos simulados.</p>
          <nav aria-label="Informações legais" className="flex flex-wrap gap-x-4">
            <Link href="/termos" className="inline-flex min-h-11 items-center text-sm font-semibold text-combina-dark underline underline-offset-2">Termos de uso</Link>
            <Link href="/privacidade" className="inline-flex min-h-11 items-center text-sm font-semibold text-combina-dark underline underline-offset-2">Política de privacidade</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
