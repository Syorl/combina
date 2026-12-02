import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Secao, classeBotao, classeBotaoSecundario } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { BotaoCompartilhar } from '@/components/ui/botao-compartilhar';
import { CapaLoja } from '@/features/marketplace/capa-loja';
import { GaleriaPortfolio } from '@/features/portfolio/galeria';
import { JsonLd, SemVitrine, TrilhaPublica, categoriasDe, negocioLocal, precoMinimo, trilhaJsonLd } from '@/features/publico/componentes';
import { buscarCombos, buscarDisponibilidade, buscarLoja, buscarPacotes, buscarQuemContratou, caminhoCidade, caminhoLoja, listarAvaliacoes, slugDaCategoria, type FornecedorVitrine } from '@/features/publico/dados';
import { ComentariosPublicos } from '@/features/publico/comentarios';
import { CalendarioDisponibilidade } from '@/features/disponibilidade/calendario-disponibilidade';
import { VitrinePacotes } from '@/features/pacotes/vitrine-pacotes';
import { ListaCombos } from '@/features/combos/cartao-combo';
import { CATEGORIAS, ehUuid, formatarBRL, mesAtual } from '@/lib/formatar';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ mes?: string; avaliacoes?: string; ordem?: string }> };

async function carregar(idBruto: string) {
  if (!ehUuid(idBruto)) notFound();
  const r = await buscarLoja(idBruto);
  if (r.status === 404 || r.status === 400) notFound();
  return r;
}

function descricaoCurta(f: FornecedorVitrine): string {
  const cats = categoriasDe(f).map((c) => CATEGORIAS[c].toLowerCase()).join(', ');
  const nota = f.notaMedia !== null && f.totalAvaliacoes > 0 ? ` Nota ${f.notaMedia.toFixed(1).replace('.', ',')} em ${f.totalAvaliacoes} ${f.totalAvaliacoes === 1 ? 'avaliação' : 'avaliações'}.` : '';
  const texto = `${f.nomeComercial}${cats ? `: ${cats}` : ''} para eventos em ${f.cidade} (${f.uf}) e até ${f.raioAtendimentoKm} km.${nota} ${f.descricao}`;
  return texto.length > 160 ? `${texto.slice(0, 157).trimEnd()}...` : texto;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { loja } = await carregar(id);
  if (!loja) return { title: 'Loja do fornecedor', robots: { index: false, follow: true } };
  const descricao = descricaoCurta(loja);
  return {
    title: `${loja.nomeComercial} em ${loja.cidade} - ${loja.uf}`,
    description: descricao,
    alternates: { canonical: caminhoLoja(loja.id) },
    openGraph: {
      type: 'website',
      locale: 'pt_BR',
      siteName: 'Combina',
      title: loja.nomeComercial,
      description: descricao,
      url: caminhoLoja(loja.id),
      images: [{ url: `/fornecedores/loja/${loja.id}/opengraph-image`, width: 1200, height: 630, alt: `Cartão de ${loja.nomeComercial}` }],
    },
  };
}

/** Loja pública: o que o fornecedor faz, onde atende, preços-base, portfólio e nota. Para pedir proposta, cria conta. */
export default async function LojaPublica({ params, searchParams }: Props) {
  const { id } = await params;
  const { loja: f } = await carregar(id);
  const hojeMes = mesAtual();
  const busca = await searchParams;
  const pedido = busca.mes;
  const mes = pedido && /^\d{4}-(0[1-9]|1[0-2])$/.test(pedido) && pedido >= hojeMes ? pedido : hojeMes;
  const paginaAvaliacoes = Math.min(50, Math.max(1, Number.parseInt(busca.avaliacoes ?? '1', 10) || 1));
  const ordenarPorAvaliacoes = busca.ordem === 'avaliacoes';
  const [pacotesBrutos, disp, avaliacoes, combos, quemContratou] = f
    ? await Promise.all([
        buscarPacotes(f.id),
        buscarDisponibilidade(f.id, mes),
        f.totalAvaliacoes > 0 ? listarAvaliacoes(f.id, paginaAvaliacoes) : null,
        buscarCombos(f.id),
        buscarQuemContratou(f.id),
      ])
    : [[], null, null, [], []];
  const pacotes = ordenarPorAvaliacoes
    ? [...pacotesBrutos].sort((a, b) => (Number(b.notaMedia ?? 0)) - (Number(a.notaMedia ?? 0)))
    : pacotesBrutos;
  const servicos = f
    ? ordenarPorAvaliacoes
      ? [...f.servicos].sort((a, b) => (Number(b.notaMedia ?? 0)) - (Number(a.notaMedia ?? 0)))
      : f.servicos
    : [];
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

  if (!f) {
    return (
      <>
        <h1 className="text-[30px] font-extrabold leading-9 tracking-[-0.6px]">Loja do fornecedor</h1>
        <SemVitrine falhou local="a sua cidade" />
      </>
    );
  }

  const categorias = categoriasDe(f);
  const cidade = caminhoCidade(f.uf, f.cidade);
  const trilha: Array<[string, string]> = [['Combina', '/'], [`${f.cidade} - ${f.uf}`, cidade]];
  if (categorias[0]) trilha.push([CATEGORIAS[categorias[0]], `${cidade}/${slugDaCategoria(categorias[0])}`]);
  trilha.push([f.nomeComercial, caminhoLoja(f.id)]);
  const preco = precoMinimo(f);

  return (
    <>
      <JsonLd dados={{ '@context': 'https://schema.org', ...negocioLocal(f) }} />
      <JsonLd dados={trilhaJsonLd(trilha)} />
      <TrilhaPublica itens={trilha} />
      <h1 className="sr-only">{f.nomeComercial}</h1>
      <CapaLoja fornecedor={f} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="flex flex-col gap-5">
          <Secao titulo="Sobre">
            <p className="max-w-prose text-[15px] leading-[22px] text-combina-text-subtle">{f.descricao}</p>
            <p className="text-sm text-combina-text-muted">
              Atende {f.cidade} e cidades a até {f.raioAtendimentoKm} km{f.bairro ? `, a partir de ${f.bairro}` : ''}.
            </p>
          </Secao>

          {f.fotos && f.fotos.length > 0 ? (
            <Secao titulo="Portfólio">
              <GaleriaPortfolio fotos={f.fotos} />
            </Secao>
          ) : null}

          {combos.length > 0 ? (
            <Secao titulo="Combos com parceiros">
              <ListaCombos combos={combos} href={() => '/auth/cadastro'} />
            </Secao>
          ) : null}

          {pacotes.length > 0 ? (
            <Secao titulo="Pacotes">
              <VitrinePacotes pacotes={pacotes} hrefPedido={() => '/auth/cadastro'} rotuloPedido="Criar conta e pedir este pacote" />
            </Secao>
          ) : null}

          {avaliacoes && avaliacoes.dados.length > 0 ? (
            <Secao titulo="O que dizem os organizadores" id="avaliacoes">
              <ComentariosPublicos fornecedor={f} pagina={avaliacoes} hrefPagina={(n) => `${caminhoLoja(f.id)}?avaliacoes=${n}#avaliacoes`} />
            </Secao>
          ) : null}

          <Secao titulo="Serviços e preços">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-combina-text-muted">{servicos.length} serviços cadastrados</span>
              <div className="flex gap-2">
                <Link
                  href={`${caminhoLoja(f.id)}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(busca).filter(([k]) => k !== 'ordem')) }).toString()}`}
                  className={`font-bold ${!ordenarPorAvaliacoes ? 'text-combina-primary' : 'text-combina-text-muted hover:underline'}`}
                >
                  Padrão
                </Link>
                <span>•</span>
                <Link
                  href={`${caminhoLoja(f.id)}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(busca)), ordem: 'avaliacoes' }).toString()}`}
                  className={`font-bold ${ordenarPorAvaliacoes ? 'text-combina-primary' : 'text-combina-text-muted hover:underline'}`}
                >
                  Mais bem avaliados
                </Link>
              </div>
            </div>
            {servicos.length === 0 ? (
              <p className="text-sm text-combina-text-muted">Os serviços aparecem aqui assim que o fornecedor cadastrar.</p>
            ) : (
              <ul className="flex flex-col">
                {servicos.map((s) => (
                  <li key={s.id} className="flex flex-col gap-1 border-b border-combina-border-light py-3 first:pt-0 last:border-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-bold">{s.titulo}</h3>
                        {s.favoritoGalera ? (
                          <span className="rounded-full bg-combina-warning-bg px-2 py-0.5 text-[11px] font-extrabold text-combina-warning-text">
                            ★ Favorito da galera
                          </span>
                        ) : s.maisPedido ? (
                          <span className="rounded-full bg-combina-primary-light px-2 py-0.5 text-[11px] font-extrabold text-combina-primary-dark">
                            Mais pedido
                          </span>
                        ) : null}
                      </div>
                      <span className="text-sm font-bold">{s.precoBase ? `a partir de ${formatarBRL(s.precoBase)}` : 'sob consulta'}</span>
                    </div>
                    {s.notaMedia && s.totalAvaliacoes ? (
                      <div className="flex items-center gap-1 text-xs font-bold text-combina-primary">
                        <span>★ {Number(s.notaMedia).toFixed(1)}</span>
                        <span className="text-combina-text-muted">({s.totalAvaliacoes} avaliações)</span>
                      </div>
                    ) : null}
                    <p className="text-xs font-semibold text-combina-text-muted">{CATEGORIAS[s.categoria]}</p>
                    <p className="text-sm text-combina-text-subtle">{s.descricao}</p>
                    {s.comentariosRecentes && s.comentariosRecentes.length > 0 ? (
                      <div className="mt-1 flex flex-col gap-1 rounded-xl bg-combina-background p-2.5 text-xs">
                        <span className="font-bold text-combina-text-subtle">Comentários sobre o serviço:</span>
                        {s.comentariosRecentes.slice(0, 3).map((c) => (
                          <p key={c.id} className="text-combina-text-muted">
                            <strong className="text-combina-dark">{c.autorNome}:</strong> &ldquo;{c.comentario}&rdquo;
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          {quemContratou && quemContratou.length > 0 ? (
            <Secao titulo={`Quem contratou ${f.nomeComercial} também contratou:`} id="recomendacoes">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="secao-quem-contratou">
                {quemContratou.map((rec) => (
                  <Link
                    key={rec.id}
                    href={caminhoLoja(rec.id)}
                    className="comprime flex items-center gap-3 rounded-2xl border border-combina-border-light bg-combina-surface p-3.5 shadow-card transition-shadow hover:shadow-marca"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-combina-primary-light text-base font-extrabold text-combina-primary-dark"
                    >
                      {rec.nomeComercial.slice(0, 1)}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-bold text-combina-dark">
                        {rec.nomeComercial}
                      </span>
                      <span className="truncate text-xs text-combina-text-muted">
                        {rec.categorias.join(', ') || 'Serviços para eventos'}
                      </span>
                      {rec.notaMedia ? (
                        <span className="mt-0.5 text-xs font-bold text-combina-primary">
                          ★ {Number(rec.notaMedia).toFixed(1)} ({rec.totalAvaliacoes})
                        </span>
                      ) : null}
                    </div>
                    <Icone nome="seta" tamanho={16} className="shrink-0 text-combina-text-muted" />
                  </Link>
                ))}
              </div>
            </Secao>
          ) : null}
        </div>

        <aside aria-label="Pedir proposta" className="flex flex-col gap-3 rounded-2xl bg-combina-surface p-5 shadow-card lg:sticky lg:top-6">
          <p className="text-lg font-extrabold tracking-[-0.2px]">Quer uma proposta de {f.nomeComercial}?</p>
          <p className="text-sm text-combina-text-subtle">
            Crie sua conta, cadastre o evento e peça a proposta. Você compara valores, sinal e o que está incluso antes de decidir.
            {preco ? <> Preços a partir de <strong className="text-combina-dark">{preco}</strong>.</> : null}
          </p>
          {/* Abrem o popup de acesso por cima desta página e, depois de entrar, levam à loja dentro da conta (favoritar conclui sozinho). */}
          <Link href={`/auth/cadastro?voltar=${encodeURIComponent(`/organizador/marketplace/${f.id}`)}`} className={classeBotao}>Criar conta e pedir proposta</Link>
          <Link href={`/auth/login?voltar=${encodeURIComponent(`/organizador/marketplace/${f.id}`)}`} className={classeBotaoSecundario}>Já tenho conta</Link>
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/auth/login?voltar=${encodeURIComponent(`/organizador/marketplace/${f.id}?acao=favoritar`)}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-[1.5px] border-combina-border-focus bg-white text-sm font-bold hover:bg-combina-background">
              <Icone nome="estrela" tamanho={16} /> Favoritar
            </Link>
            <BotaoCompartilhar titulo={f.nomeComercial} texto={`Conheça ${f.nomeComercial} no Combina!`} />
          </div>
          {disp ? (
            <div id="datas" className="border-t border-combina-border-light pt-3">
              <p className="mb-1 text-sm font-bold">Datas livres</p>
              <CalendarioDisponibilidade disp={disp} hoje={hoje} mesMinimo={hojeMes} hrefMes={(m) => `${caminhoLoja(f.id)}?mes=${m}#datas`} />
            </div>
          ) : null}
          <p className="border-t border-combina-border-light pt-3 text-sm">
            <Link href={cidade} className="inline-flex min-h-11 items-center font-semibold text-combina-primary-dark underline underline-offset-2">Outros fornecedores em {f.cidade}</Link>
          </p>
        </aside>
      </div>
    </>
  );
}
