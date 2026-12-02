import { PrimeiroEvento } from '@/features/onboarding/primeiro-evento';
import { exigirUsuario } from '@/lib/servidor';

export const metadata = { title: 'Seu primeiro evento' };

/** Onboarding do organizador recém-cadastrado: 3 passos visuais que já criam o evento. */
export default async function Comecar() {
  const usuario = await exigirUsuario('ORGANIZADOR');
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  return (
    <main className="mx-auto flex w-full max-w-[880px] flex-col gap-6 px-4 pb-28 pt-6 md:px-8 md:pb-16 md:pt-12">
      <div className="flex flex-col gap-2">
        <p className="text-[15px] font-semibold text-combina-text-subtle">Olá, {usuario.nome.split(' ')[0]}!</p>
        <h1 className="font-display text-[32px] font-bold leading-[38px] tracking-[-0.8px] md:text-[44px] md:leading-[50px] md:tracking-[-1px]">Seu evento começa aqui.</h1>
        <p className="max-w-[52ch] text-base leading-6 text-combina-text-subtle">Três perguntas rápidas e o painel do seu evento fica pronto, com a jornada do que fazer até o grande dia.</p>
      </div>
      <PrimeiroEvento hoje={hoje} />
    </main>
  );
}
