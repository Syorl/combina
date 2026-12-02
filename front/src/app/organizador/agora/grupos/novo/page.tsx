import type { Metadata } from 'next';
import { Pagina } from '@/components/layout/pagina';
import { exigirUsuario } from '@/lib/servidor';
import { chamarApi } from '@/lib/api';
import { lerLocal } from '@/lib/local';
import { FormCriarGrupo } from '@/features/agora/form-criar-grupo';
import { normalizarAbertos } from '@/features/agora/normalizar';

export const metadata: Metadata = {
  title: 'Novo Link da Galera | Combina Agora',
};

interface Props {
  searchParams: Promise<{ pedidoId?: string; chamadoId?: string }>;
}

export default async function PaginaNovoGrupoAgora({ searchParams }: Props) {
  await exigirUsuario('ORGANIZADOR');
  const sp = await searchParams;
  // Opções da votação: os fornecedores abertos agora perto da cidade/bairro escolhidos (mesma consulta do pedido aberto).
  const local = await lerLocal();
  const r = await chamarApi<unknown>('/agora/abertos', { query: { municipioId: local?.codigo, bairroId: local?.bairro?.id } });
  const fornecedoresAbertos = normalizarAbertos(r.dados).map(({ id, nomeComercial, distanciaKm, notaMedia }) => ({ id, nomeComercial, distanciaKm, notaMedia }));

  return (
    <Pagina
      titulo="Criar Link da Galera"
      descricao="Junte os amigos ou colegas de trabalho para votar e confirmar presença rapidinho."
    >
      <div className="mx-auto max-w-xl">
        <FormCriarGrupo pedidoId={sp.pedidoId} chamadoId={sp.chamadoId} fornecedoresAbertos={fornecedoresAbertos} />
      </div>
    </Pagina>
  );
}
