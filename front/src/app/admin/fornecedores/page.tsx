import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Paginacao, Secao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import {
  aprovarFornecedor,
  rejeitarFornecedor,
  suspenderFornecedor,
  verificarFornecedor,
} from '@/features/admin/actions';
import { SecaoVerificacaoFornecedores } from '@/features/admin/painel-verificacao';
import { STATUS_APROVACAO } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Pagina as PaginaApi, PerfilFornecedor, StatusAprovacao } from '@/types/dominio';

export const metadata = { title: 'Fornecedores e Verificação · Admin' };

export default async function FornecedoresAdmin({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; pagina?: string }>;
}) {
  const f = await searchParams;
  const status = (f.status && f.status in STATUS_APROVACAO ? f.status : 'PENDENTE') as StatusAprovacao;
  const pagina = lerPagina(f.pagina);
  const resposta = await buscar<PaginaApi<PerfilFornecedor>>('/admin/fornecedores', {
    query: { status, pagina, porPagina: 10 },
  });

  return (
    <Pagina titulo="Fornecedores">
      <SecaoVerificacaoFornecedores />

      <div className="flex flex-col gap-3 pt-2">
        <h2 className="text-lg font-extrabold tracking-[-0.2px] text-combina-dark">
          Cadastro de fornecedores
        </h2>
        <nav aria-label="Filtrar por status" className="flex flex-wrap gap-2">
          {(Object.keys(STATUS_APROVACAO) as StatusAprovacao[]).map((s) => (
            <Link
              key={s}
              href={`/admin/fornecedores?status=${s}`}
              aria-current={s === status ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold focus-visible:outline-2 focus-visible:outline-combina-primary ${
                s === status
                  ? 'border-combina-primary bg-combina-primary text-combina-on-primary'
                  : 'border-combina-border-focus bg-combina-surface text-combina-dark'
              }`}
            >
              {STATUS_APROVACAO[s]}
            </Link>
          ))}
        </nav>

        {resposta.dados.length === 0 ? (
          <Vazio icone="loja">Nenhum fornecedor com status “{STATUS_APROVACAO[status]}”.</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {resposta.dados.map((p) => (
              <li key={p.id}>
                <Secao
                  titulo={p.nomeComercial}
                  acao={
                    p.verificado ? (
                      <Selo cor="verde">Verificado</Selo>
                    ) : (
                      <Selo cor="cinza">Sem selo</Selo>
                    )
                  }
                >
                  <Dados
                    itens={[
                      [
                        'Status',
                        <Selo
                          key="s"
                          cor={
                            p.statusAprovacao === 'APROVADO'
                              ? 'verde'
                              : p.statusAprovacao === 'PENDENTE'
                                ? 'amarelo'
                                : 'vermelho'
                          }
                        >
                          {STATUS_APROVACAO[p.statusAprovacao]}
                        </Selo>,
                      ],
                      ['Selo Verificado', p.verificado ? 'Ativo na vitrine' : 'Não verificado'],
                      ['Local', `${p.cidade}/${p.uf}`],
                      ['Telefone', p.telefone ?? '—'],
                      ['Descrição', p.descricao],
                      ...(p.motivoStatus ? ([['Motivo', p.motivoStatus]] as Array<[string, string]>) : []),
                    ]}
                  />
                  <Link href={`/admin/fornecedores/${p.id}`} className={`${classeLink} inline-flex min-h-11 items-center text-sm`}>Abrir ficha completa</Link>
                  <div className="flex flex-wrap items-center gap-2">
                    {p.statusAprovacao !== 'APROVADO' ? (
                      <AcaoConfirmada acao={aprovarFornecedor.bind(null, p.id)} rotulo="Aprovar" />
                    ) : null}
                    {!p.verificado ? (
                      <AcaoConfirmada
                        acao={verificarFornecedor.bind(null, p.id)}
                        rotulo="Verificar"
                        icone="escudo"
                        confirmacao={`Confirmar a verificação de ${p.nomeComercial}? O selo Verificado passará a aparecer na loja e nas propostas, e a ação ficará registrada no histórico.`}
                      />
                    ) : null}
                    {p.statusAprovacao === 'PENDENTE' ? (
                      <AcaoConfirmada
                        acao={rejeitarFornecedor.bind(null, p.id)}
                        rotulo="Rejeitar"
                        perigo
                        confirmacao="Rejeitar este fornecedor? O motivo será exibido a ele."
                        campoMotivo={{ nome: 'motivo', rotulo: 'Motivo da rejeição', obrigatorio: true }}
                      />
                    ) : null}
                    {p.statusAprovacao === 'APROVADO' ? (
                      <AcaoConfirmada
                        acao={suspenderFornecedor.bind(null, p.id)}
                        rotulo="Suspender"
                        perigo
                        confirmacao="Suspender este fornecedor? Ele sai do marketplace."
                        campoMotivo={{ nome: 'motivo', rotulo: 'Motivo da suspensão', obrigatorio: true }}
                      />
                    ) : null}
                  </div>
                </Secao>
              </li>
            ))}
          </ul>
        )}
        <Paginacao base="/admin/fornecedores" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} params={{ status }} />
      </div>
      <p className="text-sm"><Link href="/painel" className={classeLink}>← Painel</Link></p>
    </Pagina>
  );
}
