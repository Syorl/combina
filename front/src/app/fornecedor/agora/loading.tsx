import { Carregando } from '@/components/ui/blocos';

export default function CarregandoFornecedorAgora() {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 pb-36 pt-5 md:gap-6 md:px-8 md:pb-14 md:pt-8">
      <div className="esqueleto h-10 w-56 rounded-2xl" aria-hidden="true" />
      <div className="esqueleto h-36 rounded-[28px]" aria-hidden="true" />
      <Carregando />
    </main>
  );
}
