import type { Categoria } from '@/types/dominio';
import { IlustracaoCategoria } from './ilustracoes';

/** Logo do fornecedor (quadrada, cantos arredondados); sem logo, a ilustração da categoria sobre o fundo da marca. Decorativa. */
export function LogoFornecedor({ logoUrl, categoria = 'OUTROS', tamanho = 'size-12' }: { logoUrl?: string | null; categoria?: Categoria | string | null; tamanho?: string }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada (WebP 512 px) pela API
    return <img src={logoUrl} alt="" loading="lazy" decoding="async" width={72} height={72} className={`${tamanho} shrink-0 rounded-xl border border-combina-border-base bg-combina-surface object-cover`} />;
  }
  return (
    <span aria-hidden="true" className={`${tamanho} flex shrink-0 items-center justify-center rounded-xl bg-combina-primary-light p-1`}>
      <IlustracaoCategoria categoria={(categoria ?? 'OUTROS') as Categoria} className="size-full" />
    </span>
  );
}
