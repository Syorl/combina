import type { Metadata } from 'next';
import { Listagem, metadadosListagem, resolverRecorte } from '@/features/publico/listagem';

type Props = { params: Promise<{ uf: string; cidade: string }>; searchParams: Promise<{ pagina?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  return metadadosListagem(await resolverRecorte(await params), (await searchParams).pagina);
}

/** Vitrine pública da cidade: todos os fornecedores aprovados que a atendem. */
export default async function FornecedoresDaCidade({ params, searchParams }: Props) {
  return <Listagem recorte={await resolverRecorte(await params)} paginaBruta={(await searchParams).pagina} />;
}
