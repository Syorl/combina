import Link from 'next/link';
import { Logo } from '@/components/ui/icones';
import { EscolherLocal } from '@/features/localizacao/escolher-local';
import { ehCaminhoRelativoSeguro } from '@/lib/formatar';
import { lerLocal } from '@/lib/local';

export const metadata = { title: 'Localização' };

export default async function Localizacao({ searchParams }: { searchParams: Promise<{ voltar?: string }> }) {
  const { voltar } = await searchParams;
  const destino = voltar && ehCaminhoRelativoSeguro(voltar) ? voltar : '/painel';
  const local = await lerLocal();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Link href={destino} aria-label="Voltar" className="inline-flex min-h-11 items-center self-start">
        <Logo />
      </Link>
      <div className="flex flex-col gap-5 rounded-3xl bg-combina-surface p-6 shadow-card md:p-8">
        <h1 className="text-2xl font-extrabold tracking-[-0.4px]">Onde será o seu evento?</h1>
        <p className="text-sm text-combina-text-muted">Mostramos primeiro os fornecedores que atendem a sua cidade, do mais perto para o mais longe.</p>
        <EscolherLocal voltar={destino} atual={local?.rotulo ?? null} />
        <Link href={destino} className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-combina-text-muted underline">Voltar sem escolher</Link>
      </div>
    </main>
  );
}
