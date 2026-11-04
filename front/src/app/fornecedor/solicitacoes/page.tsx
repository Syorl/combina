import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { STATUS_SOLICITACAO, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Pagina as PaginaApi, Solicitacao } from '@/types/dominio';

export default async function SolicitacoesRecebidas({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const pagina = lerPagina((await searchParams).pagina);
  const resposta = await buscar<PaginaApi<Solicitacao>>('/solicitacoes/recebidas', { query: { pagina, porPagina: 10 } });
  return (
    <Pagina titulo="Solicitações recebidas">
      {resposta.dados.length === 0 ? (
        <Vazio icone="documento">Nenhuma solicitação recebida ainda. Perfis aprovados e com serviços cadastrados aparecem no marketplace.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-combina-border-base bg-white p-4">
              <div>
                <Link href={`/fornecedor/solicitacoes/${s.id}`} className={`${classeLink} font-medium`}>{s.evento.nome}</Link>
                <p className="text-sm text-combina-text-muted">
                  {s.evento.organizador?.nome} · {formatarData(s.evento.data, false)} · {s.evento.cidade}/{s.evento.uf}
                </p>
              </div>
              <Selo cor={s.status === 'PENDENTE' ? 'amarelo' : 'azul'}>{STATUS_SOLICITACAO[s.status]}</Selo>
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/fornecedor/solicitacoes" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} />
    </Pagina>
  );
}
