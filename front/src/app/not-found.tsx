import Link from 'next/link';
import { Icone, Logo } from '@/components/ui/icones';

export default function NaoEncontrado() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center gap-5 px-4 py-10 text-center">
      <Logo />
      <span className="flex size-14 items-center justify-center rounded-full bg-combina-background text-combina-text-muted">
        <Icone nome="busca" tamanho={26} />
      </span>
      <h1 className="text-2xl font-extrabold tracking-[-0.4px]">Página não encontrada</h1>
      <p className="text-combina-text-subtle">O endereço não existe ou você não tem acesso a ele.</p>
      <Link
        href="/painel"
        className="inline-flex min-h-12 items-center justify-center rounded-xl bg-combina-primary px-6 font-bold text-white hover:bg-combina-primary-hover"
      >
        Voltar ao início
      </Link>
    </main>
  );
}
