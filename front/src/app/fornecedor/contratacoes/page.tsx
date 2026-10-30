import { ListaContratacoes } from '@/features/contratacoes/telas';

export default async function Contratacoes({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  return <ListaContratacoes visao="fornecedor" pagina={(await searchParams).pagina} />;
}
