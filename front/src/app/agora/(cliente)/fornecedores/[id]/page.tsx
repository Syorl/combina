import type { Metadata } from 'next';
import Link from 'next/link';
import { CabecalhoSecundario } from '@/components/layout/cabecalho-secundario';
import { Icone } from '@/components/ui/icones';
import { Cardapio } from '@/features/agora/cardapio';
import { normalizarAbertos, normalizarCardapio } from '@/features/agora/normalizar';
import { ehModo } from '@/features/agora/rotulos';
import { chamarApi } from '@/lib/api';
import { lerLocal } from '@/lib/local';
import { buscar, exigirUuid } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Cardápio de hoje' };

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
      {/* Celular: ← para a lista de abertos; computador: o mesmo caminho como link com alvo de 44 px. */}
      <CabecalhoSecundario titulo={cardapio.fornecedor.nomeComercial} voltar={{ href: '/agora#abertos', rotulo: 'Abertos perto' }} />
      <Link href="/agora#abertos" className="-ml-2 hidden min-h-11 w-fit items-center gap-1.5 rounded-full px-2 text-sm font-bold text-combina-text-muted hover:text-combina-primary-dark focus-visible:outline-2 focus-visible:outline-combina-primary md:inline-flex">
        <Icone nome="setaEsquerda" tamanho={16} /> Abertos perto
      </Link>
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
