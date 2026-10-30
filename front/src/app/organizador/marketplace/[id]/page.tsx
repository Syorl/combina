import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Secao, Vazio, classeLink } from '@/components/ui/blocos';
import { FormSolicitacao } from '@/features/solicitacoes/form-solicitacao';
import { CATEGORIAS, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Evento, FornecedorPublico, Pagina as PaginaApi } from '@/types/dominio';

export default async function PaginaFornecedor({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const [fornecedor, eventos] = await Promise.all([
    buscar<FornecedorPublico>(`/fornecedores/${id}`),
    buscar<PaginaApi<Evento>>('/eventos', { query: { porPagina: 50 } }),
  ]);
  const ativos = eventos.dados.filter((e) => e.status === 'ATIVO' && new Date(e.data) > new Date());

  return (
    <Pagina titulo={fornecedor.nomeComercial}>
      <Secao titulo="Sobre">
        <Dados itens={[['Local', `${fornecedor.cidade}/${fornecedor.uf}`], ['Descrição', fornecedor.descricao]]} />
      </Secao>

      <Secao titulo="Serviços">
        {fornecedor.servicos.length === 0 ? (
          <Vazio>Este fornecedor ainda não cadastrou serviços.</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {fornecedor.servicos.map((s) => (
              <li key={s.id} className="flex flex-col gap-1 border-b border-slate-200 pb-3 last:border-0">
                <p className="font-medium">{s.titulo} <span className="text-sm font-normal text-slate-700">· {CATEGORIAS[s.categoria]}</span></p>
                <p className="text-sm">{s.descricao}</p>
                <p className="text-sm text-slate-700">{s.precoBase ? `A partir de ${formatarBRL(s.precoBase)}` : 'Preço sob consulta'}</p>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Solicitar orçamento">
        {ativos.length === 0 ? (
          <Vazio>
            Você precisa de um evento ativo e com data futura para solicitar orçamento.{' '}
            <Link href="/organizador/eventos/novo" className={classeLink}>Criar evento</Link>.
          </Vazio>
        ) : (
          <FormSolicitacao
            fornecedorId={id}
            eventos={ativos.map((e) => [e.id, `${e.nome} (${formatarData(e.data, false)})`])}
            servicos={fornecedor.servicos.map((s) => [s.id, s.titulo])}
          />
        )}
      </Secao>
    </Pagina>
  );
}
