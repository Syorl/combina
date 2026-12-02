import { Pagina } from '@/components/layout/pagina';
import { Avatar } from '@/components/ui/avatar';
import { AbrirFolha } from '@/components/ui/abrir-folha';
import { Paginacao, Secao, Vazio, lerPagina } from '@/components/ui/blocos';
import { responderAvaliacao } from '@/features/avaliacoes/actions';
import { FormResposta } from '@/features/avaliacoes/form-resposta';
import { Indicadores } from '@/features/avaliacoes/indicadores';
import { ROTULO_CRITERIO } from '@/features/avaliacoes/rotulos';
import { SeloNota } from '@/components/ui/selo-nota';
import { SeloExcelencia } from '@/features/avaliacoes/indicadores';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import { CRITERIOS, type PerfilFornecedor, type RespostaAvaliacoes } from '@/types/dominio';

export const metadata = { title: 'Avaliações recebidas' };

export default async function AvaliacoesRecebidas({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const pagina = lerPagina((await searchParams).pagina);
  const perfil = await buscar<PerfilFornecedor>('/fornecedores/meu-perfil');
  const r = await buscar<RespostaAvaliacoes>(`/fornecedores/${perfil.id}/avaliacoes`, { query: { pagina, porPagina: 10 } });

  return (
    <Pagina titulo="Avaliações recebidas" descricao="O que os organizadores disseram depois dos eventos. Responder com cuidado também conta para quem visita a sua loja." acoes={r.indicadores.seloExcelencia ? <SeloExcelencia /> : undefined}>
      <Secao titulo="Resumo">
        <Indicadores indicadores={r.indicadores} />
        <p className="text-xs text-combina-text-muted">
          Só aparecem avaliações já reveladas (quando as duas partes avaliaram ou passaram 14 dias). O selo de excelência exige média de 4,8 ou mais nos últimos 90 dias e nenhum cancelamento seu.
        </p>
      </Secao>

      <Secao titulo="Avaliações">
        {r.dados.length === 0 ? (
          <Vazio icone="estrela">Nenhuma avaliação revelada ainda. Elas chegam depois que os eventos acontecem; peça ao organizador para avaliar quando a festa acabar.</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {r.dados.map((a) => (
              <li key={a.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <Avatar nome={a.organizador.primeiroNome} fotoUrl={a.organizador.fotoUrl} tamanho="size-8" />
                  <span className="font-semibold text-combina-dark">{a.organizador.primeiroNome}</span>
                  <SeloNota nota={Number(a.nota)} variante="compacto" />
                  <span className="text-combina-text-muted">· {formatarData(a.criadoEm, false)}</span>
                </p>
                <p className="flex flex-wrap gap-x-3 text-xs text-combina-text-muted">
                  {CRITERIOS.filter((c) => a[c] !== null).map((c) => <span key={c}>{ROTULO_CRITERIO[c]} {a[c]}</span>)}
                </p>
                {a.comentario ? <p className="text-sm">{a.comentario}</p> : null}
                {a.resposta ? (
                  <p className="rounded-[12px] border-l-2 border-combina-primary bg-combina-primary-light px-3 py-2 text-sm"><strong>Sua resposta:</strong> {a.resposta}</p>
                ) : (
                  <div>
                    <AbrirFolha rotulo="Responder" titulo="Responder avaliação" icone="mensagem">
                      <FormResposta acao={responderAvaliacao.bind(null, a.id)} chave={a.id} />
                    </AbrirFolha>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <Paginacao base="/fornecedor/avaliacoes" pagina={r.pagina} totalPaginas={r.totalPaginas} />
      </Secao>
    </Pagina>
  );
}
