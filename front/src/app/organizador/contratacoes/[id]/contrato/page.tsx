import { TelaContrato } from '@/features/contratacoes/contrato';

export const metadata = { title: 'Contrato' };

export default async function Contrato({ params }: { params: Promise<{ id: string }> }) {
  return <TelaContrato id={(await params).id} visao="organizador" />;
}
