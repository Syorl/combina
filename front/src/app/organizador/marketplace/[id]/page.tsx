import Link from 'next/link';
import { Avatar } from '@/components/ui/avatar';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Secao, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { FolhaNoCelular } from '@/components/ui/folha-celular';
import { ConcluirAcao } from '@/features/favoritos/concluir-acao';
import { RegistrarVisualizacao } from '@/features/verificacao/registrar-visualizacao';
import { CapaLoja } from '@/features/marketplace/capa-loja';
import { BotaoDenunciar } from '@/features/denuncias/botao-denunciar';
import { MapaCarregavel } from '@/features/localizacao/mapa-carregavel';
import { GaleriaPortfolio } from '@/features/portfolio/galeria';
import { FormSolicitacao } from '@/features/solicitacoes/form-solicitacao';
import { CATEGORIAS, formatarBRL, formatarData } from '@/lib/formatar';
import { chamarApi } from '@/lib/api';
import { buscar, exigirUuid } from '@/lib/servidor';
import { Indicadores } from '@/features/avaliacoes/indicadores';
import { ROTULO_CRITERIO, formatarNota } from '@/features/avaliacoes/rotulos';
import { CRITERIOS, type Evento, type FornecedorPublico, type Pagina as PaginaApi, type RespostaAvaliacoes } from '@/types/dominio';

export default async function PaginaFornecedor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avaliacoes?: string; acao?: string }>;
}) {
  const id = exigirUuid((await params).id);
  const busca = await searchParams;
  const paginaAvaliacoes = lerPagina(busca.avaliacoes);
  const [fornecedor, eventos, avaliacoes] = await Promise.all([
    buscar<FornecedorPublico>(`/fornecedores/${id}`),
    buscar<PaginaApi<Evento>>('/eventos', { query: { porPagina: 50 } }),
    buscar<RespostaAvaliacoes>(`/fornecedores/${id}/avaliacoes`, { query: { pagina: paginaAvaliacoes, porPagina: 5 } }),
  ]);
  const ativos = eventos.dados.filter((e) => e.status === 'ATIVO' && new Date(e.data) > new Date());
  // Aviso antes de pedir proposta: consulta a disponibilidade do fornecedor na data de cada evento (falha da consulta = sem aviso).
  const indisponiveis: Record<string, string> = {};
  await Promise.all(
    ativos.slice(0, 20).map(async (e) => {
      const r = await chamarApi<{ disponivel: boolean; motivo?: string }>(`/fornecedores/${id}/disponibilidade`, { query: { data: e.data } });
      if (r.ok && r.dados && !r.dados.disponivel) indisponiveis[e.id] = r.dados.motivo ?? 'sem vaga nessa data';
    }),
  );

  return (
    <Pagina titulo={fornecedor.nomeComercial} tituloOculto>
      <RegistrarVisualizacao fornecedorId={id} />
      <ConcluirAcao fornecedorId={id} nome={fornecedor.nomeComercial} acao={busca.acao} jaFavorito={fornecedor.favorito ?? false} />
      <CapaLoja fornecedor={fornecedor} selo={avaliacoes.indicadores.seloExcelencia} favorito={fornecedor.favorito ?? false} />
      <Secao titulo="Sobre">
        <Dados
          itens={[
            ['Local', `${fornecedor.bairro ? `${fornecedor.bairro}, ` : ''}${fornecedor.cidade}/${fornecedor.uf}`],
            ['Atendimento', `Atende ${fornecedor.cidade} e região em um raio de até ${fornecedor.raioAtendimentoKm} km`],
            ['Descrição', fornecedor.descricao],
          ]}
        />
        <MapaCarregavel
          pontos={[{ latitude: fornecedor.latitude, longitude: fornecedor.longitude, rotulo: `${fornecedor.bairro ? `${fornecedor.bairro}, ` : ''}${fornecedor.cidade}, ${fornecedor.uf}: atendimento em até ${fornecedor.raioAtendimentoKm} km`, raioKm: fornecedor.raioAtendimentoKm }]}
          descricao={`Mapa da área de atendimento: centro de ${fornecedor.bairro ? `${fornecedor.bairro}, ` : ''}${fornecedor.cidade}, ${fornecedor.uf}, raio de ${fornecedor.raioAtendimentoKm} km`}
        />
        <p className="text-xs text-combina-text-muted">O mapa mostra só o centro da cidade e o raio de atendimento, nunca o endereço do fornecedor.</p>
        <BotaoDenunciar alvo="PERFIL_FORNECEDOR" alvoId={id} rotulo="Denunciar este perfil" />
      </Secao>

      {fornecedor.fotos && fornecedor.fotos.length > 0 ? (
        <Secao titulo="Portfólio">
          <GaleriaPortfolio fotos={fornecedor.fotos} />
        </Secao>
      ) : null}

      <Secao titulo="Serviços">
        {fornecedor.servicos.length === 0 ? (
          <Vazio icone="caixa">Este fornecedor ainda não cadastrou serviços.</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {fornecedor.servicos.map((s) => (
              <li key={s.id} className="flex flex-col gap-1 border-b border-combina-border-light pb-3 last:border-0">
                <p className="font-medium">{s.titulo} <span className="text-sm font-normal text-combina-text-muted">· {CATEGORIAS[s.categoria]}</span></p>
                <p className="text-sm">{s.descricao}</p>
                <p className="text-sm text-combina-text-muted">{s.precoBase ? `A partir de ${formatarBRL(s.precoBase)}` : 'Preço sob consulta'}</p>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Avaliações de organizadores">
        <Indicadores indicadores={avaliacoes.indicadores} />
        {avaliacoes.dados.length > 0 ? (
          <ul className="flex flex-col gap-3 border-t border-combina-border-light pt-4">
            {avaliacoes.dados.map((a) => (
              <li key={a.id} className="flex flex-col gap-1 border-b border-combina-border-light pb-3 last:border-0">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Avatar nome={a.organizador.primeiroNome} fotoUrl={a.organizador.fotoUrl} tamanho="size-7" />
                  <span aria-label={`${formatarNota(a.nota)} de 5`}>★ {formatarNota(a.nota)}</span> · {a.organizador.primeiroNome}
                </p>
                <p className="flex flex-wrap gap-x-3 text-xs text-combina-text-muted">
                  {CRITERIOS.filter((c) => a[c] !== null).map((c) => <span key={c}>{ROTULO_CRITERIO[c]} {a[c]}</span>)}
                </p>
                {a.comentario ? <p className="text-sm">{a.comentario}</p> : null}
                {a.resposta ? <p className="rounded-lg bg-combina-background px-3 py-2 text-sm"><strong>Resposta do fornecedor:</strong> {a.resposta}</p> : null}
                <p className="text-xs text-combina-text-muted">{formatarData(a.criadoEm, false)}</p>
                <BotaoDenunciar alvo="AVALIACAO" alvoId={a.id} rotulo="Denunciar avaliação" />
              </li>
            ))}
          </ul>
        ) : null}
        <AvaliacoesPaginacao id={id} pagina={avaliacoes.pagina} totalPaginas={avaliacoes.totalPaginas} />
      </Secao>

      <Secao titulo="Solicitar orçamento">
        {ativos.length === 0 ? (
          <Vazio icone="calendario">
            Você precisa de um evento ativo e com data futura para solicitar orçamento.{' '}
            <Link href="/organizador/eventos/novo" className={classeLink}>Criar evento</Link>.
          </Vazio>
        ) : (
          <FolhaNoCelular rotulo="Pedir orçamento" titulo="Pedir orçamento">
          <FormSolicitacao
            fornecedorId={id}
            eventos={ativos.map((e) => [e.id, `${e.nome} (${formatarData(e.data, false)})`])}
            servicos={fornecedor.servicos.map((s) => [s.id, s.titulo])}
            indisponiveis={indisponiveis}
          />
          </FolhaNoCelular>
        )}
      </Secao>
    </Pagina>
  );
}

function AvaliacoesPaginacao({ id, pagina, totalPaginas }: { id: string; pagina: number; totalPaginas: number }) {
  if (totalPaginas <= 1) return null;
  const href = (p: number) => `/organizador/marketplace/${id}?avaliacoes=${p}`;
  return (
    <nav aria-label="Paginação das avaliações" className="flex items-center justify-between text-sm">
      {pagina > 1 ? <Link href={href(pagina - 1)} className={classeLink}>← Anteriores</Link> : <span />}
      <span>Página {pagina} de {totalPaginas}</span>
      {pagina < totalPaginas ? <Link href={href(pagina + 1)} className={classeLink}>Próximas →</Link> : <span />}
    </nav>
  );
}
