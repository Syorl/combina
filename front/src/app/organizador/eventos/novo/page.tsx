import { Pagina } from '@/components/layout/pagina';
import { AssistenteEvento } from '@/features/eventos/assistente-evento';
import { lerRascunho } from '@/features/eventos/rascunho-actions';
import { lerLocal } from '@/lib/local';

export const metadata = { title: 'Novo evento' };

/** Criar evento em 5 etapas, com rascunho salvo a cada etapa (retoma de onde parou). */
export default async function NovoEvento() {
  const [rascunho, local] = await Promise.all([lerRascunho(), lerLocal()]);
  return (
    <Pagina titulo="Novo evento">
      <AssistenteEvento rascunho={rascunho} cidadeSugerida={local ? { codigo: local.codigo, rotulo: local.rotulo } : null} />
    </Pagina>
  );
}
