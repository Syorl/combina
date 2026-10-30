import { redirect } from 'next/navigation';
import { exigirUuid } from '@/lib/servidor';

/** Destino do link das notificações da API (`/eventos/:id/mudanca-data`): leva para a tela do organizador. */
export default async function Atalho({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/organizador/eventos/${exigirUuid((await params).id)}/mudar-data`);
}
