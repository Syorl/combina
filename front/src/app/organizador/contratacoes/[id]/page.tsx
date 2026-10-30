import { DetalheContratacao } from '@/features/contratacoes/telas';

export default async function Detalhe({ params }: { params: Promise<{ id: string }> }) {
  return <DetalheContratacao id={(await params).id} visao="organizador" />;
}
