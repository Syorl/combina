import { Pagina } from '@/components/layout/pagina';
import type { Cupom, TipoDesconto } from '@/features/cupons/actions';
import { PainelCupons } from '@/features/cupons/painel-fornecedor';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Cupons e fidelidade' };

export default async function Cupons() {
  const [cupons, fid] = await Promise.all([
    buscar<Cupom[]>('/cupons/fornecedor'),
    buscar<{ ativo: boolean; pedidosNecessarios: number; tipo: TipoDesconto; valor: string }>('/fidelidade/fornecedor'),
  ]);
  return (
    <Pagina titulo="Cupons e fidelidade" descricao="Crie cupons para atrair pedidos e premie quem volta.">
      <PainelCupons cupons={cupons} fidelidade={fid} />
    </Pagina>
  );
}
