import { Pagina } from '@/components/layout/pagina';
import { AbasCatalogo } from '@/features/pacotes/abas';
import { ListaPacotes } from '@/features/pacotes/lista-pacotes';
import { buscar } from '@/lib/servidor';
import type { Pacote } from '@/types/dominio';

export const metadata = { title: 'Pacotes' };

export default async function Pacotes() {
  const pacotes = await buscar<Pacote[]>('/fornecedores/me/pacotes');
  return (
    <Pagina titulo="Pacotes">
      <AbasCatalogo atual="pacotes" />
      <ListaPacotes pacotes={[...pacotes].sort((a, b) => a.ordem - b.ordem)} />
    </Pagina>
  );
}
