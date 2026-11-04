import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Selo, Vazio, lerPagina } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { STATUS_SOLICITACAO, formatarData } from '@/lib/formatar';
import { buscar, exigirUsuario } from '@/lib/servidor';
import type { Pagina as PaginaApi, Solicitacao } from '@/types/dominio';

export const metadata = { title: 'Conversas' };

/**
 * Conversas: por ora, as solicitações (cada uma tem o seu chat) pelas rotas que já existem.
 * A lista completa, com última mensagem e não lidas, chega com a f6-27.
 */
export default async function Conversas({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const usuario = await exigirUsuario();
  if (usuario.perfil === 'ADMIN') redirect('/painel');
  const organizador = usuario.perfil === 'ORGANIZADOR';
  const pagina = lerPagina((await searchParams).pagina);
  const resposta = await buscar<PaginaApi<Solicitacao>>(organizador ? '/solicitacoes/enviadas' : '/solicitacoes/recebidas', { query: { pagina, porPagina: 15 } });
  return (
    <Pagina titulo="Conversas">
      <p className="text-sm text-combina-text-muted">Cada pedido tem o seu chat. Abra um para conversar {organizador ? 'com o fornecedor' : 'com o organizador'}.</p>
      {resposta.dados.length === 0 ? (
        <Vazio icone="mensagem">{organizador ? 'Nenhuma conversa ainda. Peça um orçamento a um fornecedor para começar.' : 'Nenhuma conversa ainda. Elas aparecem quando você recebe um pedido.'}</Vazio>
      ) : (
        <ul className="flex flex-col gap-2">
          {resposta.dados.map((s, i) => (
            <li key={s.id} className="anim-entrar" style={{ ['--i' as string]: i }}>
              <Link
                href={`${organizador ? '/organizador' : '/fornecedor'}/solicitacoes/${s.id}`}
                className="comprime flex min-h-16 items-center gap-3 rounded-2xl bg-combina-surface p-4 shadow-card transition-shadow hover:shadow-marca"
              >
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-combina-primary-light text-combina-primary-dark">
                  <Icone nome="mensagem" tamanho={20} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-extrabold">{organizador ? (s.perfilFornecedor?.nomeComercial ?? 'Fornecedor') : (s.evento.organizador?.nome ?? 'Organizador')}</span>
                  <span className="truncate text-sm text-combina-text-muted">{s.evento.nome} · {formatarData(s.evento.data, false)}</span>
                </span>
                <Selo cor={s.status === 'PENDENTE' ? 'amarelo' : 'azul'}>{STATUS_SOLICITACAO[s.status]}</Selo>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/conversas" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} />
    </Pagina>
  );
}
