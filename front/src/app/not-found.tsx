import Link from 'next/link';

export default function NaoEncontrado() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Página não encontrada</h1>
      <p>O endereço não existe ou você não tem acesso a ele.</p>
      <Link href="/painel" className="text-indigo-700 underline">Voltar ao painel</Link>
    </main>
  );
}
