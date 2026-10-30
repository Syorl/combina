import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Paginacao, Secao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Contratacao, Pagina as PaginaApi } from '@/types/dominio';

type Visao = 'organizador' | 'fornecedor';

export async function ListaContratacoes({ visao, pagina: paginaParam }: { visao: Visao; pagina?: string }) {
  const pagina = lerPagina(paginaParam);
  const resposta = await buscar<PaginaApi<Contratacao>>('/contratacoes', { query: { pagina, porPagina: 10 } });
  return (
    <Pagina titulo="Contratações">
      {resposta.dados.length === 0 ? (
        <Vazio>
          {visao === 'organizador'
            ? 'Nenhuma contratação ainda. Quando você aceitar uma proposta, ela aparece aqui.'
            : 'Nenhuma contratação ainda. Quando um organizador aceitar sua proposta, ela aparece aqui.'}
        </Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white p-4">
              <div>
                <Link href={`/${visao}/contratacoes/${c.id}`} className={`${classeLink} font-medium`}>
                  {c.evento.nome} · {visao === 'organizador' ? c.perfilFornecedor.nomeComercial : c.evento.organizador.nome}
                </Link>
                <p className="text-sm text-slate-700">{formatarData(c.evento.data, false)} · {formatarBRL(c.valor)}</p>
              </div>
              <Selo cor={c.status === 'ATIVA' ? 'verde' : 'cinza'}>{c.status === 'ATIVA' ? 'Ativa' : 'Cancelada'}</Selo>
            </li>
          ))}
        </ul>
      )}
      <Paginacao base={`/${visao}/contratacoes`} pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} />
    </Pagina>
  );
}

export async function DetalheContratacao({ id: idBruto, visao }: { id: string; visao: Visao }) {
  const id = exigirUuid(idBruto);
  const c = await buscar<Contratacao>(`/contratacoes/${id}`);
  return (
    <Pagina titulo={`Contratação: ${c.evento.nome}`}>
      <Secao titulo="Resumo">
        <Dados
          itens={[
            ['Situação', <Selo key="s" cor={c.status === 'ATIVA' ? 'verde' : 'cinza'}>{c.status === 'ATIVA' ? 'Ativa' : 'Cancelada'}</Selo>],
            ['Valor', formatarBRL(c.valor)],
            ['Evento', `${c.evento.nome} · ${formatarData(c.evento.data)}`],
            ['Local', `${c.evento.endereco ? `${c.evento.endereco} · ` : ''}${c.evento.cidade}/${c.evento.uf}`],
            ['Organizador', c.evento.organizador.nome],
            ['Fornecedor', `${c.perfilFornecedor.nomeComercial} · ${c.perfilFornecedor.cidade}/${c.perfilFornecedor.uf}`],
            ['Telefone do fornecedor', c.perfilFornecedor.telefone ?? '—'],
            ['Proposta aceita', c.proposta.descricao],
          ]}
        />
      </Secao>
      <Secao titulo="Pagamento">
        <p className="text-sm text-slate-700">Pagamento simulado: nenhum valor real é cobrado nesta versão.</p>
        {c.pagamentos.length === 0 ? (
          <Vazio>Nenhum pagamento registrado.</Vazio>
        ) : (
          <ul className="flex flex-col gap-2">
            {c.pagamentos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{p.tipo === 'PAGAMENTO' ? 'Pagamento' : 'Reembolso'} · {formatarData(p.criadoEm)}</span>
                <span>
                  {formatarBRL(p.valor)} <Selo cor="verde">{p.status === 'PAGO' ? 'Pago' : p.status}</Selo>{' '}
                  <Selo>{p.modo === 'SIMULADO' ? 'Simulado' : p.modo}</Selo>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <Link href={`/${visao}/contratacoes`} className={classeLink}>← Voltar às contratações</Link>
    </Pagina>
  );
}
