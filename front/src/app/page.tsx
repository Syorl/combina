import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Icone, Logo, type NomeIcone } from '@/components/ui/icones';
import { classeBotao, classeBotaoEscuro, classeBotaoSecundario } from '@/components/ui/blocos';
import { CATEGORIAS } from '@/lib/formatar';
import { obterUsuario } from '@/lib/sessao';

const PASSOS: Array<[string, string, string]> = [
  ['1', 'Conte sobre o evento', 'Data, cidade, convidados e orçamento. Leva poucos minutos.'],
  ['2', 'Peça propostas', 'Escolha fornecedores aprovados e envie o pedido com a sua mensagem.'],
  ['3', 'Compare e converse', 'Veja o valor e a descrição de cada proposta e tire dúvidas no chat em tempo real.'],
  ['4', 'Contrate e acompanhe', 'Aceite a proposta e siga orçamento, tarefas, cronograma e equipe num só painel.'],
];

const DESTAQUES: Array<[NomeIcone, string]> = [
  ['escudo', 'Fornecedores aprovados pela equipe'],
  ['carteira', 'Reembolso integral se o fornecedor cancelar'],
  ['mensagem', 'Conversa direta com o fornecedor'],
];

export default async function BoasVindas() {
  if (await obterUsuario()) redirect('/painel');
  return (
    <div className="min-h-screen bg-combina-background">
      <header className="border-b border-combina-border-base bg-combina-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3 px-4 py-2 md:px-8">
          <Link href="/" aria-label="Combina, ir para o início" className="inline-flex min-h-11 items-center">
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

      <main>
        <section className="mx-auto grid max-w-[1200px] items-center gap-8 px-4 py-10 md:grid-cols-[1.1fr_0.9fr] md:px-8 md:py-16">
          <div className="flex flex-col gap-5">
            <p className="text-sm font-bold text-combina-primary-dark">Para casamentos, festas e eventos corporativos</p>
            <h1 className="text-[32px] font-extrabold leading-[38px] tracking-[-0.6px] md:text-5xl md:leading-[56px]">
              Seu evento inteiro, combinado em um só lugar.
            </h1>
            <p className="max-w-prose text-base leading-6 text-combina-text-subtle md:text-lg md:leading-7">
              Encontre fornecedores, compare propostas, contrate e acompanhe o orçamento sem planilha nem grupo de WhatsApp.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/auth/cadastro" className={classeBotao}>
                Criar conta e começar
                <Icone nome="seta" tamanho={18} />
              </Link>
              <Link href="/auth/login" className={classeBotaoSecundario}>
                Já tenho conta
              </Link>
            </div>
            <ul className="flex flex-col gap-2 pt-2">
              {DESTAQUES.map(([icone, texto]) => (
                <li key={texto} className="flex items-center gap-2 text-sm font-semibold text-combina-text-subtle">
                  <span className="flex size-8 items-center justify-center rounded-full bg-combina-success-bg text-combina-success-text">
                    <Icone nome={icone} tamanho={16} />
                  </span>
                  {texto}
                </li>
              ))}
            </ul>
          </div>
          <div aria-hidden="true" className="hidden justify-center md:flex">
            <div className="relative h-72 w-72">
              <span className="absolute left-4 top-8 size-52 rounded-full bg-combina-primary" />
              <span className="absolute right-0 top-16 size-48 rounded-full border-[10px] border-combina-dark" />
            </div>
          </div>
        </section>

        <section aria-labelledby="categorias" className="mx-auto max-w-[1200px] px-4 py-8 md:px-8">
          <h2 id="categorias" className="text-2xl font-extrabold tracking-[-0.4px]">Tudo o que o seu evento precisa</h2>
          <p className="mt-1 text-combina-text-muted">Fornecedores de cada área, prontos para receber o seu pedido.</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {Object.values(CATEGORIAS).map((nome) => (
              <li key={nome} className="rounded-full bg-combina-surface px-4 py-2 text-sm font-bold text-combina-dark shadow-card">
                {nome}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="como-funciona" className="mx-auto max-w-[1200px] px-4 py-8 md:px-8">
          <h2 id="como-funciona" className="text-2xl font-extrabold tracking-[-0.4px]">Como funciona</h2>
          <p className="mt-1 text-combina-text-muted">Do primeiro pedido ao evento, em quatro passos.</p>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PASSOS.map(([numero, titulo, texto]) => (
              <li key={numero} className="flex flex-col gap-2 rounded-2xl bg-combina-surface p-5 shadow-card">
                <span className="flex size-9 items-center justify-center rounded-full bg-combina-primary-light text-sm font-extrabold text-combina-primary-dark">{numero}</span>
                <h3 className="text-[17px] font-extrabold leading-[22px]">{titulo}</h3>
                <p className="text-sm leading-5 text-combina-text-subtle">{texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="imprevisto" className="mx-auto max-w-[1200px] px-4 py-8 md:px-8">
          <div className="rounded-3xl bg-combina-dark-surface p-6 text-white md:p-10">
            <h2 id="imprevisto" className="text-2xl font-extrabold tracking-[-0.4px] !text-white">Imprevisto? Você não fica na mão.</h2>
            <p className="mt-2 max-w-prose text-white/80">
              Se o fornecedor cancelar a contratação, você recebe o reembolso integral e é avisado na hora.
            </p>
          </div>
        </section>

        <section aria-labelledby="fornecedor" className="mx-auto max-w-[1200px] px-4 py-8 md:px-8">
          <div className="flex flex-col items-start gap-3 rounded-3xl bg-combina-primary-light p-6 md:flex-row md:items-center md:justify-between md:p-10">
            <div>
              <h2 id="fornecedor" className="text-2xl font-extrabold tracking-[-0.4px]">Tem um negócio de eventos?</h2>
              <p className="mt-1 text-combina-text-subtle">Cadastre a sua loja e receba pedidos de quem está planejando.</p>
            </div>
            <Link href="/auth/cadastro" className={classeBotao}>Quero ser fornecedor</Link>
          </div>
        </section>
      </main>

      <footer className="mt-6 border-t border-combina-border-base bg-combina-surface">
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
