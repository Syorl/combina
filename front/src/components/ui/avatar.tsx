const CORES = [
  'bg-combina-primary-light text-combina-primary-dark',
  'bg-combina-info-bg text-combina-info-text',
  'bg-combina-success-bg text-combina-success-text',
  'bg-combina-warning-bg text-combina-warning-text',
  'bg-combina-dark text-white',
] as const;

export const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

/** Cor estável por nome (a mesma pessoa tem sempre a mesma cor). */
const corDe = (nome: string) => CORES[[...nome].reduce((a, c) => a + c.charCodeAt(0), 0) % CORES.length];

/** Avatar redondo: foto, se houver, ou iniciais coloridas. Decorativo (o nome vem de quem usa). */
export function Avatar({ nome, fotoUrl, tamanho = 'size-9' }: { nome: string; fotoUrl?: string | null; tamanho?: string }) {
  if (fotoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- rota própria já otimizada pela API
    return <img src={fotoUrl} alt="" className={`${tamanho} shrink-0 rounded-full object-cover`} />;
  }
  return (
    <span aria-hidden="true" className={`${tamanho} flex shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${corDe(nome)}`}>
      {iniciais(nome)}
    </span>
  );
}
