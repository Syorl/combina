import type { Metadata } from 'next';
import { Listagem, metadadosListagem, resolverRecorte } from '@/features/publico/listagem';

type Props = { params: Promise<{ uf: string; cidade: string; segmento: string }>; searchParams: Promise<{ pagina?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  return metadadosListagem(await resolverRecorte(await params), (await searchParams).pagina);
}

/** `segmento` é uma categoria (/sp/sao-paulo/buffet) ou um bairro (/sp/sao-paulo/pinheiros). */
export default async function FornecedoresPorSegmento({ params, searchParams }: Props) {
  return <Listagem recorte={await resolverRecorte(await params)} paginaBruta={(await searchParams).pagina} />;
}
