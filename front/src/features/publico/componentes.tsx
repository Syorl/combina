import Link from 'next/link';
import { Selo, classeBotao, classeBotaoSecundario } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { CATEGORIAS, formatarBRL } from '@/lib/formatar';
import { SITE_URL } from '@/lib/site';
import type { Categoria, FornecedorPublico } from '@/types/dominio';
import { caminhoLoja } from './dados';

/**
 * JSON-LD para o Google. Nomes e descrições vêm dos fornecedores (texto livre): `<` vira `<`
 * para que nenhum conteúdo feche a tag `<script>` e injete HTML.
 */
export function JsonLd({ dados }: { dados: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dados).replace(/</g, '\\u003c') }} />;
}

export const urlAbsoluta = (caminho: string) => `${SITE_URL}${caminho}`;

export const textoNota = (n: number) => n.toFixed(1).replace('.', ',');

/** Faixa de preço a partir do menor preço-base dos serviços ("A partir de R$ 1.200,00"). */
export function precoMinimo(f: FornecedorPublico): string | null {
  const precos = f.servicos.map((s) => (s.precoBase ? Number(s.precoBase) : NaN)).filter((n) => Number.isFinite(n));
  return precos.length ? formatarBRL(Math.min(...precos).toFixed(2)) : null;
}

export function categoriasDe(f: FornecedorPublico): Categoria[] {
  return [...new Set(f.servicos.map((s) => s.categoria))];
}

/** `LocalBusiness` do schema.org; a nota só entra com avaliações (o Google rejeita `ratingCount` 0). */
export function negocioLocal(f: FornecedorPublico) {
  const imagem = f.capaUrl ?? f.logoUrl ?? f.fotos?.[0]?.url;
  const precos = f.servicos.map((s) => (s.precoBase ? Number(s.precoBase) : NaN)).filter((n) => Number.isFinite(n));
  return {
    '@type': 'LocalBusiness',
    '@id': urlAbsoluta(caminhoLoja(f.id)),
    name: f.nomeComercial,
    description: f.descricao,
    url: urlAbsoluta(caminhoLoja(f.id)),
    ...(imagem ? { image: imagem.startsWith('http') ? imagem : urlAbsoluta(imagem) } : {}),
    ...(f.logoUrl ? { logo: urlAbsoluta(f.logoUrl) } : {}),
    address: { '@type': 'PostalAddress', addressLocality: f.cidade, addressRegion: f.uf, addressCountry: 'BR' },
    areaServed: {
      '@type': 'GeoCircle',
      geoMidpoint: { '@type': 'GeoCoordinates', latitude: f.latitude, longitude: f.longitude },
      geoRadius: f.raioAtendimentoKm * 1000,
    },
    ...(precos.length ? { priceRange: `A partir de R$ ${Math.min(...precos).toFixed(0)}` } : {}),
    ...(f.notaMedia !== null && f.totalAvaliacoes > 0
      ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(f.notaMedia.toFixed(1)), ratingCount: f.totalAvaliacoes, bestRating: 5, worstRating: 1 } }
      : {}),
  };
}

export function trilhaJsonLd(itens: Array<[string, string]>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: itens.map(([nome, caminho], i) => ({ '@type': 'ListItem', position: i + 1, name: nome, item: urlAbsoluta(caminho) })),
  };
}

/** Trilha visível (o último item é a página atual, sem link). */
export function TrilhaPublica({ itens }: { itens: Array<[string, string]> }) {
  return (
    <nav aria-label="Você está em" className="text-sm text-combina-text-muted">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {itens.map(([nome, caminho], i) => (
          <li key={caminho} className="flex items-center gap-1.5">
            {i > 0 ? <span aria-hidden="true">/</span> : null}
            {i === itens.length - 1 ? (
              <span aria-current="page" className="font-semibold text-combina-dark">{nome}</span>
            ) : (
              <Link href={caminho} className="inline-flex min-h-11 items-center hover:text-combina-dark hover:underline">{nome}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Cartão da vitrine pública: sem favorito nem ações de conta, tudo leva à loja pública. */
export function CartaoPublico({ fornecedor: f, indice }: { fornecedor: FornecedorPublico; indice: number }) {
  const categorias = categoriasDe(f);
  const principal = categorias[0] ?? 'OUTROS';
  const preco = precoMinimo(f);
  return (
    <li className="anim-entrar relative flex flex-col overflow-hidden rounded-2xl bg-combina-surface shadow-card transition-shadow focus-within:shadow-marca hover:shadow-marca" style={{ ['--i' as string]: indice }}>
      <div className="relative aspect-[16/9] bg-combina-primary-light">
        {f.capaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada (WebP 1920×640) pela API
          <img src={f.capaUrl} alt="" width={1920} height={640} loading={indice < 3 ? 'eager' : 'lazy'} className="absolute inset-0 size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center">
            <IlustracaoCategoria categoria={principal} className="size-20" />
          </div>
        )}
        {f.verificado ? (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-combina-surface px-2.5 py-1 text-xs font-extrabold text-combina-info-text shadow-card">
            <Icone nome="escudo" tamanho={12} aria-hidden="true" /> Verificado
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-3">
          <LogoFornecedor logoUrl={f.logoUrl} categoria={principal} tamanho="size-11" />
          <div className="min-w-0">
            <h2 className="text-[17px] font-extrabold leading-[22px]">
              {/* O link cobre o cartão inteiro (pseudo-elemento), mas o nome é o texto acessível. */}
              <Link href={caminhoLoja(f.id)} className="after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:outline-none">{f.nomeComercial}</Link>
            </h2>
            <p className="text-[13px] leading-[18px] text-combina-text-muted">{f.bairro ? `${f.bairro}, ` : ''}{f.cidade}/{f.uf}</p>
          </div>
        </div>
        <p className="text-sm">
          {f.notaMedia !== null && f.totalAvaliacoes > 0 ? (
            <><strong>★ {textoNota(f.notaMedia)}</strong> <span className="text-combina-text-muted">({f.totalAvaliacoes} {f.totalAvaliacoes === 1 ? 'avaliação' : 'avaliações'})</span></>
          ) : (
            <span className="text-combina-text-muted">Novo no Combina, ainda sem avaliações</span>
          )}
        </p>
        <p className="line-clamp-2 text-sm text-combina-text-subtle">{f.descricao}</p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          {categorias.map((c) => <Selo key={c} cor="terracota">{CATEGORIAS[c]}</Selo>)}
          {preco ? <span className="text-[13px] text-combina-text-muted">a partir de <strong className="text-combina-dark">{preco}</strong></span> : null}
        </div>
      </div>
    </li>
  );
}

/** Quando a vitrine não tem o que mostrar: convite para entrar (rota ainda restrita) ou para ver outra categoria. */
export function SemVitrine({ restrito, local }: { restrito: boolean; local: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-3xl border-[1.5px] border-dashed border-combina-border-focus bg-combina-surface p-6 md:p-8">
      <p className="max-w-prose text-[15px] leading-[22px] text-combina-text-subtle">
        {restrito
          ? `Entre no Combina para ver os fornecedores que atendem ${local}, comparar notas e pedir propostas.`
          : `Ainda não há fornecedores aprovados aqui. Veja outras categorias de ${local} ou cadastre o seu negócio.`}
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/auth/cadastro" className={classeBotao}>Criar conta</Link>
        <Link href="/auth/login" className={classeBotaoSecundario}>Entrar</Link>
      </div>
    </div>
  );
}

export function LinkCategoria({ href, atual, children }: { href: string; atual: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={atual ? 'page' : undefined}
      className={`inline-flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] px-4 text-sm font-bold transition-colors ${atual ? 'border-combina-dark bg-combina-dark text-combina-surface' : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'}`}
    >
      {children}
    </Link>
  );
}

