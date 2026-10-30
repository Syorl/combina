import { Pagina } from '@/components/layout/pagina';
import { criarEvento } from '@/features/eventos/actions';
import { FormEvento } from '@/features/eventos/form-evento';

export default function NovoEvento() {
  return (
    <Pagina titulo="Novo evento">
      <FormEvento acao={criarEvento} enviar="Criar evento" />
    </Pagina>
  );
}
