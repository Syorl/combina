import type { Metadata } from 'next';
import { Pagina } from '@/components/layout/pagina';
import { NovoChamado } from '@/features/agora/chamado';
import { ehCategoria } from '@/features/agora/rotulos';
import { chamarApi } from '@/lib/api';
import { lerLocal } from '@/lib/local';
import type { FornecedorAberto } from '@/types/agora-cliente';

export const metadata: Metadata = { title: 'Pedido aberto' };

type Busca = { descricao?: string; categorias?: string; pessoas?: string; horario?: string };

export default async function PaginaNovoChamado({ searchParams }: { searchParams: Promise<Busca> }) {
  const b = await searchParams;
  const local = await lerLocal();
  const r = await chamarApi<unknown>('/agora/abertos', { query: { municipioId: local?.codigo, bairroId: local?.bairro?.id } });
  const abertos = (Array.isArray(r.dados) ? r.dados : ((r.dados as { itens?: FornecedorAberto[] } | null)?.itens ?? [])) as FornecedorAberto[];
  return (
    <Pagina titulo="Pedido aberto" descricao="Descreva o que quer e mande para vários fornecedores de uma vez. O primeiro que aceitar leva.">
      <NovoChamado
        abertos={abertos}
        bairroId={local?.bairro?.id}
        inicial={{
          descricao: b.descricao?.slice(0, 300),
          categorias: (b.categorias ?? '').split(',').filter(ehCategoria),
          pessoas: b.pessoas && /^\d{1,3}$/.test(b.pessoas) ? Number(b.pessoas) : undefined,
          horario: b.horario && /^\d{2}:\d{2}$/.test(b.horario) ? b.horario : undefined,
        }}
      />
    </Pagina>
  );
}
