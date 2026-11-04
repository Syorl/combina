import Link from 'next/link';
import { AbrirFolha } from '@/components/ui/abrir-folha';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Secao, Selo, classeLink } from '@/components/ui/blocos';
import { responderOcorrencia } from '@/features/ocorrencias/actions';
import { FormRespostaOcorrencia } from '@/features/ocorrencias/formularios';
import { DECISOES_OCORRENCIA, STATUS_OCORRENCIA, TIPOS_OCORRENCIA, formatarBRL, formatarData, somarDecimais } from '@/lib/formatar';
import { buscar, exigirUsuario, exigirUuid } from '@/lib/servidor';
import type { Ocorrencia } from '@/types/dominio';

export const metadata = { title: 'Ocorrência' };

const COR = { ABERTA: 'amarelo', EM_ANALISE: 'azul', RESOLVIDA: 'verde' } as const;

/** Acompanhamento da ocorrência (destino do link das notificações): linha do tempo, valor congelado e resposta da parte contrária. */
export default async function PaginaOcorrencia({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  const id = exigirUuid((await params).id);
  const o = await buscar<Ocorrencia>(`/ocorrencias/${id}`);
  const visao = usuario.perfil === 'ORGANIZADOR' ? 'organizador' : 'fornecedor';
  const ehAutor = o.autorId === usuario.id;
  const congelado = (o as Ocorrencia & { valorCongelado?: string }).valorCongelado ?? somarDecimais(...(o.contratacao.pagamentos ?? []).filter((p) => p.status === 'EM_CUSTODIA').map((p) => p.valor));
  const podeResponder = !ehAutor && o.status === 'ABERTA' && !o.resposta;

  return (
    <Pagina titulo={`Ocorrência ${o.protocolo}`}>
      <Secao titulo="Resumo">
        <Dados
          itens={[
            ['Situação', <Selo key="s" cor={COR[o.status]}>{STATUS_OCORRENCIA[o.status]}</Selo>],
            ['Tipo', TIPOS_OCORRENCIA[o.tipo]],
            ['Aberta por', `${o.papelAutor === 'ORGANIZADOR' ? 'Organizador' : 'Fornecedor'}${ehAutor ? ' (você)' : ''} em ${formatarData(o.criadoEm)}`],
            ['Descrição', o.descricao],
            ...(o.evidenciasTexto ? ([['Evidências', o.evidenciasTexto]] as Array<[string, string]>) : []),
            ['Valor congelado', Number(congelado) > 0 ? `${formatarBRL(congelado)} em custódia, sem repasse até a decisão` : 'Nada em custódia agora'],
          ]}
        />
      </Secao>

      {o.resposta ? (
        <Secao titulo="Resposta da outra parte">
          <p className="text-sm">{o.resposta}</p>
          {o.respostaEm ? <p className="text-xs text-combina-text-muted">{formatarData(o.respostaEm)}</p> : null}
        </Secao>
      ) : null}

      {podeResponder ? (
        <Secao titulo="Responder">
          <p className="text-sm text-combina-text-muted">Conte a sua versão. A equipe do Combina lê as duas e decide.</p>
          <div>
            <AbrirFolha rotulo="Responder ocorrência" icone="mensagem" variante="primario">
              <FormRespostaOcorrencia acao={responderOcorrencia.bind(null, o.id)} />
            </AbrirFolha>
          </div>
        </Secao>
      ) : null}

      {o.decisao ? (
        <section aria-label="Decisão" className="flex flex-col gap-2 rounded-2xl border-2 border-combina-success-text/40 bg-combina-success-bg p-5">
          <h2 className="text-xl font-extrabold text-combina-success-text">Decisão da equipe</h2>
          <Dados
            itens={[
              ['Decisão', DECISOES_OCORRENCIA[o.decisao]],
              ...(o.percentualReembolso ? ([['Reembolso', `${o.percentualReembolso}%`]] as Array<[string, string]>) : []),
              ...(o.valorReembolso ? ([['Devolvido ao organizador', formatarBRL(o.valorReembolso)]] as Array<[string, string]>) : []),
              ...(o.valorLiberado ? ([['Liberado ao fornecedor', formatarBRL(o.valorLiberado)]] as Array<[string, string]>) : []),
              ['Justificativa', o.decisaoJustificativa ?? '—'],
              ['Em', o.decididoEm ? formatarData(o.decididoEm) : '—'],
            ]}
          />
        </section>
      ) : null}

      <Secao titulo="Linha do tempo">
        <ol className="relative flex flex-col gap-4 border-l-2 border-combina-border-base pl-5">
          {(o.historico ?? []).map((h, i) => (
            <li key={h.id} className="anim-entrar relative" style={{ ['--i' as string]: i }}>
              <span aria-hidden="true" className="absolute -left-[27px] top-1 size-3 rounded-full border-2 border-white bg-combina-dark" />
              <p className="text-xs font-bold text-combina-text-muted">{formatarData(h.criadoEm)}</p>
              <p className="text-sm font-extrabold">{h.titulo}</p>
              <p className="text-sm text-combina-text-subtle">{h.descricao}</p>
            </li>
          ))}
        </ol>
      </Secao>

      <Link href={`/${visao}/contratacoes/${o.contratacaoId}`} className={`${classeLink} inline-flex min-h-11 items-center`}>← Voltar à contratação</Link>
    </Pagina>
  );
}
