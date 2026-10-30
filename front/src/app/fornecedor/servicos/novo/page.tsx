import { Pagina } from '@/components/layout/pagina';
import { criarServico } from '@/features/fornecedores/actions';
import { FormServico } from '@/features/fornecedores/formularios';

export default function NovoServico() {
  return (
    <Pagina titulo="Novo serviço">
      <FormServico acao={criarServico} enviar="Criar serviço" />
    </Pagina>
  );
}
