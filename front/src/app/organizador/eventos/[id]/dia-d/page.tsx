import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icone } from '@/components/ui/icones';
import { PainelDiaD } from '@/features/dia-d/painel-dia-d';
import { chamarApi } from '@/lib/api';
import { formatarData } from '@/lib/formatar';
import { exigirUuid } from '@/lib/servidor';
import type { PainelDiaDDados } from '@/types/dominio';

export const dynamic = 'force-dynamic';

export default async function PaginaDiaD({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = exigirUuid((await params).id);
  const resp = await chamarApi<PainelDiaDDados>(`/eventos/${id}/dia-d`);

  if (!resp.ok || !resp.dados) {
    if (resp.status === 404) notFound();

    return (
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center p-6 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-combina-warning-bg text-combina-warning-text">
          <Icone nome="alerta" tamanho={28} />
        </div>
        <h1 className="font-display mt-4 text-xl font-bold text-combina-text">Acesso ao Modo Dia D</h1>
        <p className="mt-2 text-sm text-combina-text-muted">
          {resp.erro || 'Não foi possível carregar as informações do evento no momento.'}
        </p>
        <Link
          href={`/organizador/eventos/${id}`}
          className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-combina-primary px-5 text-sm font-bold text-combina-on-primary hover:bg-combina-primary-hover"
        >
          ← Voltar para o evento
        </Link>
      </main>
    );
  }

  const dados = resp.dados;

  // Se o evento não estiver na janela do Dia D, avisa amigavelmente
  if (!dados.estaNoDiaD) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center p-6 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-combina-serpentina text-[#22163A]">
          <Icone nome="relogio" tamanho={32} />
        </div>
        <h1 className="font-display mt-5 text-2xl font-bold text-combina-text">Modo Dia D Bloqueado</h1>
        <p className="mt-2 text-sm text-combina-text-muted">
          A central de controle em tempo real é liberada a partir das 18h da véspera do evento.
        </p>
        {dados.evento.data ? (
          <div className="mt-4 rounded-xl border border-combina-border-base bg-combina-surface p-3 text-xs font-bold text-combina-text">
            Data do evento: {formatarData(dados.evento.data)}
            {dados.janelaInicio ? (
              <span className="block mt-1 text-combina-text-muted">
                Liberação: {formatarData(dados.janelaInicio)}
              </span>
            ) : null}
          </div>
        ) : null}
        <Link
          href={`/organizador/eventos/${id}`}
          className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-combina-primary px-6 text-sm font-bold text-combina-on-primary hover:bg-combina-primary-hover"
        >
          ← Voltar para a página do evento
        </Link>
      </main>
    );
  }

  return <PainelDiaD dadosIniciais={dados} />;
}
