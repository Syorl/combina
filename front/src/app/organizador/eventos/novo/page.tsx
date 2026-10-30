import { Pagina } from '@/components/layout/pagina';
import { criarEvento } from '@/features/eventos/actions';
import { FormEvento } from '@/features/eventos/form-evento';
import { lerLocal } from '@/lib/local';

export default async function NovoEvento() {
  // Sugere a cidade que o organizador já escolheu no seletor de local.
  const local = await lerLocal();
  return (
    <Pagina titulo="Novo evento">
      <FormEvento
        acao={criarEvento}
        enviar="Criar evento"
        inicial={local ? { municipioId: String(local.codigo), cidadeRotulo: local.rotulo } : undefined}
      />
    </Pagina>
  );
}
