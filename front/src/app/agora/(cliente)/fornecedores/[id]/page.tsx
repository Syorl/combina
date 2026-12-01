import type { Metadata } from 'next';
import Link from 'next/link';
import { BotaoCompartilhar } from '@/components/ui/botao-compartilhar';
import { Cardapio } from '@/features/agora/cardapio';
import { normalizarAbertos, normalizarCardapio } from '@/features/agora/normalizar';
import { ehModo } from '@/features/agora/rotulos';
import { chamarApi } from '@/lib/api';
import { ehUuid } from '@/lib/formatar';
import { lerLocal } from '@/lib/local';
import { buscar, exigirUuid } from '@/lib/servidor';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!ehUuid(id)) return { title: 'Cardápio de hoje' };
  return {
    title: 'Cardápio de hoje · Combina Agora',
    openGraph: {
      type: 'website',
      locale: 'pt_BR',
      siteName: 'Combina Agora',
      title: 'Cardápio de hoje · Combina Agora',
      description: 'Peça comida, bebida, gelo e serviços para hoje com entrega ou retirada.',
      images: [{ url: `/api/og/agora/${id}`, width: 1200, height: 630, alt: 'Cardápio Combina Agora' }],
    },
  };
}

type Busca = { pessoas?: string; horario?: string; modo?: string };

export default async function PaginaCardapio({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Busca> }) {
  const id = exigirUuid((await params).id);
  const b = await searchParams;
  const local = await lerLocal();
  const [dados, abertosR] = await Promise.all([
    buscar<unknown>(`/agora/fornecedores/${id}/cardapio`),
    chamarApi<unknown>('/agora/abertos', { query: { municipioId: local?.codigo, bairroId: local?.bairro?.id } }),
  ]);
  // Distância, nota e selos vêm da lista de abertos quando o cardápio não traz o fornecedor completo.
  const doRadar = normalizarAbertos(abertosR.dados).find((f) => f.id === id) ?? null;
  const cardapio = normalizarCardapio(dados, id, doRadar);
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-44 pt-5 md:px-8 md:pb-14 md:pt-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/agora#abertos" className="hidden w-fit items-center gap-1 text-sm font-bold text-combina-text-muted hover:text-combina-primary-dark md:inline-flex">
          ← Abertos perto
        </Link>
        <BotaoCompartilhar
          titulo={`${cardapio.fornecedor.nomeComercial} · Combina Agora`}
          texto={`Confira o cardápio de hoje de ${cardapio.fornecedor.nomeComercial} no Combina Agora!`}
        />
      </div>
      <Cardapio
        dados={cardapio}
        pref={{
          pessoas: b.pessoas && /^\d{1,3}$/.test(b.pessoas) ? Number(b.pessoas) : undefined,
          horario: b.horario && /^\d{2}:\d{2}$/.test(b.horario) ? b.horario : undefined,
          modo: ehModo(b.modo) ? b.modo : undefined,
          bairroId: local?.bairro?.id,
        }}
      />
    </main>
  );
}
