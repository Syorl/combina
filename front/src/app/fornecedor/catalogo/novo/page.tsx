import { Pagina } from '@/components/layout/pagina';
import { criarServico } from '@/features/fornecedores/actions';
import { FormServico } from '@/features/fornecedores/formularios';

export default function NovoItemCatalogo() {
  return (
    <Pagina titulo="Novo item do catálogo" descricao="Cadastre serviços e produtos para os organizadores encontrarem você.">
      <FormServico acao={criarServico} enviar="Salvar no catálogo" />
    </Pagina>
  );
}
