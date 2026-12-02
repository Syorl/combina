import { Carregando } from '@/components/ui/blocos';

export default function CarregandoAdminAgora() {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 pb-36 pt-5 md:gap-6 md:px-8 md:pb-14 md:pt-8">
      <div className="esqueleto h-10 w-52 rounded-2xl" aria-hidden="true" />
      <div className="flex gap-2" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="esqueleto h-11 w-28 rounded-full" />
        ))}
      </div>
      <Carregando />
    </main>
  );
}
