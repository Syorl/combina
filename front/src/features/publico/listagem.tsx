import 'server-only';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Paginacao, lerPagina } from '@/components/ui/blocos';
import { CATEGORIAS } from '@/lib/formatar';
import type { Categoria } from '@/types/dominio';
import { CartaoPublico, JsonLd, LinkCategoria, SemVitrine, TrilhaPublica, negocioLocal, trilhaJsonLd, urlAbsoluta } from './componentes';
import { TODAS_CATEGORIAS, caminhoLoja, categoriaDoSlug, lerUf, listarFornecedores, paraSlug, resolverBairro, resolverCidade, slugDaCategoria, type Bairro, type Cidade } from './dados';

export interface Recorte {
  cidade: Cidade;
  categoria: Categoria | null;
  bairro: Bairro | null;
  base: string;
}

/**
 * Resolve os segmentos da URL. `segmento` é uma categoria ("buffet") ou, se não for, um bairro ("pinheiros");
 * com `bairro` também presente, `segmento` precisa ser categoria. Qualquer coisa que não exista vira 404.
 */
export async function resolverRecorte(p: { uf: string; cidade: string; segmento?: string; bairro?: string }): Promise<Recorte> {
  const uf = lerUf(p.uf);
  if (!uf) notFound();
  const cidade = await resolverCidade(uf, p.cidade);
  if (!cidade) notFound();
  let categoria: Categoria | null = null;
  let bairro: Bairro | null = null;
  if (p.segmento) {
    categoria = categoriaDoSlug(p.segmento);
    if (!categoria) {
      if (p.bairro) notFound();
      bairro = await resolverBairro(cidade.codigoIbge, p.segmento);
      if (!bairro) notFound();
    }
  }
  if (p.bairro) {
    bairro = await resolverBairro(cidade.codigoIbge, p.bairro);
    if (!bairro) notFound();
  }
  const base = `/fornecedores/${uf.toLowerCase()}/${p.cidade}`;
  return { cidade, categoria, bairro, base };
}

/** Bairro sem categoria: `/sp/sao-paulo/pinheiros`; com categoria: `/sp/sao-paulo/buffet/pinheiros`. */
const caminhoDe = (r: Recorte, categoria: Categoria | null) => {
  const bairro = r.bairro ? `/${paraSlug(r.bairro.nome)}` : '';
  return categoria ? `${r.base}/${slugDaCategoria(categoria)}${bairro}` : `${r.base}${bairro}`;
};

const local = (r: Recorte) => (r.bairro ? `${r.bairro.nome}, ${r.cidade.nome}` : r.cidade.nome);
const titulo = (r: Recorte) => `${r.categoria ? CATEGORIAS[r.categoria] : 'Fornecedores para eventos'} em ${local(r)} - ${r.cidade.uf}`;

export async function metadadosListagem(r: Recorte, paginaBruta?: string): Promise<Metadata> {
  const pagina = lerPagina(paginaBruta);
  const { pagina: dados } = await listarFornecedores({ municipioId: r.cidade.codigoIbge, categoria: r.categoria ?? undefined, bairroId: r.bairro?.id, pagina });
  const total = dados?.total ?? 0;
  const caminho = caminhoDe(r, r.categoria);
  const canonico = pagina > 1 ? `${caminho}?pagina=${pagina}` : caminho;
  const oQue = r.categoria ? CATEGORIAS[r.categoria].toLowerCase() : 'buffet, decoração, fotografia, música e mais';
  const descricao = total > 0
    ? `${total} ${total === 1 ? 'fornecedor aprovado atende' : 'fornecedores aprovados atendem'} ${local(r)} (${r.cidade.uf}): ${oQue}. Compare notas de organizadores e peça propostas pelo Combina.`
    : `Fornecedores de ${oQue} para eventos em ${local(r)} (${r.cidade.uf}). Compare notas e peça propostas pelo Combina.`;
  const t = pagina > 1 ? `${titulo(r)} (página ${pagina})` : titulo(r);
  return {
    title: t,
    description: descricao,
    alternates: { canonical: canonico },
    openGraph: { type: 'website', locale: 'pt_BR', siteName: 'Combina', title: t, description: descricao, url: canonico },
    // Página sem fornecedores é conteúdo raso: fica fora do índice até ter o que mostrar.
    robots: total > 0 ? { index: true, follow: true } : { index: false, follow: true },
  };
}

export async function Listagem({ recorte: r, paginaBruta }: { recorte: Recorte; paginaBruta?: string }) {
  const pagina = lerPagina(paginaBruta);
  const { restrito, pagina: dados } = await listarFornecedores({ municipioId: r.cidade.codigoIbge, categoria: r.categoria ?? undefined, bairroId: r.bairro?.id, pagina });
  const fornecedores = dados?.dados ?? [];
  const total = dados?.total ?? 0;
  const caminho = caminhoDe(r, r.categoria);

  const trilha: Array<[string, string]> = [['Combina', '/'], [`${r.cidade.nome} - ${r.cidade.uf}`, r.base]];
  if (r.bairro) trilha.push([r.bairro.nome, caminhoDe({ ...r, categoria: null }, null)]);
  if (r.categoria) trilha.push([CATEGORIAS[r.categoria], caminho]);

  const comNota = fornecedores.filter((f) => f.notaMedia !== null && f.totalAvaliacoes > 0);
  const media = comNota.length ? comNota.reduce((s, f) => s + (f.notaMedia ?? 0), 0) / comNota.length : null;

  return (
    <>
      <JsonLd dados={trilhaJsonLd(trilha)} />
      {fornecedores.length > 0 ? (
        <JsonLd
          dados={{
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: titulo(r),
            numberOfItems: total,
            itemListElement: fornecedores.map((f, i) => ({ '@type': 'ListItem', position: (pagina - 1) * 24 + i + 1, url: urlAbsoluta(caminhoLoja(f.id)), item: negocioLocal(f) })),
          }}
        />
      ) : null}

      <div className="flex flex-col gap-4">
        <TrilhaPublica itens={trilha} />
        <h1 className="max-w-[22ch] text-[30px] font-extrabold leading-9 tracking-[-0.6px] md:text-[44px] md:leading-[50px] md:tracking-[-1px]">
          {r.categoria ? CATEGORIAS[r.categoria] : 'Fornecedores para eventos'} em {local(r)}
        </h1>
        {total > 0 ? (
          <p className="max-w-prose text-base leading-6 text-combina-text-subtle">
            {total} {total === 1 ? 'fornecedor aprovado' : 'fornecedores aprovados'} pela equipe do Combina {total === 1 ? 'atende' : 'atendem'} {local(r)}
            {media !== null ? `, com nota média ${media.toFixed(1).replace('.', ',')} dada por organizadores que contrataram` : ''}.
          </p>
        ) : null}
      </div>

      <nav aria-label="Categorias" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex gap-2 pb-1 md:flex-wrap">
          <li><LinkCategoria href={caminhoDe(r, null)} atual={!r.categoria}>Todas</LinkCategoria></li>
          {TODAS_CATEGORIAS.map((c) => (
            <li key={c}><LinkCategoria href={caminhoDe(r, c)} atual={r.categoria === c}>{CATEGORIAS[c]}</LinkCategoria></li>
          ))}
        </ul>
      </nav>

      {fornecedores.length > 0 ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fornecedores.map((f, i) => <CartaoPublico key={f.id} fornecedor={f} indice={i} />)}
        </ul>
      ) : (
        <SemVitrine restrito={restrito} local={local(r)} />
      )}
      {dados ? <Paginacao base={caminho} pagina={dados.pagina} totalPaginas={dados.totalPaginas} /> : null}

      {r.categoria || r.bairro ? (
        <p className="text-sm">
          <Link href={r.base} className="font-semibold text-combina-primary-dark underline underline-offset-2">Ver todos os fornecedores de {r.cidade.nome}</Link>
        </p>
      ) : null}
    </>
  );
}
