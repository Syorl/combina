import { Pagina } from '@/components/layout/pagina';
import { Secao } from '@/components/ui/blocos';
import { FormCategorias, FormDestaques } from '@/features/admin/form-catalogo';
import type { CategoriaCatalogo, DestaqueHome } from '@/features/admin/tipos-gestao';
import { CATEGORIAS } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Pagina as PaginaApi, PerfilFornecedor } from '@/types/dominio';

export const metadata = { title: 'Catálogo · Admin' };

export default async function Catalogo() {
  const [categorias, destaques, aprovados] = await Promise.all([
    buscar<CategoriaCatalogo[]>('/admin/catalogo/categorias'),
    buscar<DestaqueHome[]>('/admin/catalogo/destaques'),
    buscar<PaginaApi<PerfilFornecedor>>('/admin/fornecedores', { query: { status: 'APROVADO', pagina: 1, porPagina: 50 } }),
  ]);
  const jaDestacados = new Set(destaques.map((d) => d.perfilFornecedorId));
  const candidatos = aprovados.dados.filter((p) => !jaDestacados.has(p.id)).map((p) => ({ id: p.id, nome: `${p.nomeComercial} · ${p.cidade}/${p.uf}` }));
  return (
    <Pagina titulo="Catálogo" descricao="O que aparece na vitrine: quais categorias existem, em que ordem e quais fornecedores ganham destaque na página inicial.">
      <Secao titulo="Categorias" descricao="Ordem, nome de exibição e se a categoria está ativa.">
        <FormCategorias categorias={categorias} nomes={CATEGORIAS} />
      </Secao>
      <Secao titulo="Destaques da página inicial" descricao="Fornecedores aprovados escolhidos à mão, com data de validade opcional.">
        <FormDestaques destaques={destaques} candidatos={candidatos} />
      </Secao>
    </Pagina>
  );
}
