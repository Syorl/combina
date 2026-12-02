import Link from 'next/link';

/** Abas do catálogo do fornecedor: os serviços (categorias, que o põem na busca) e os pacotes (o que ele vende). */
export function AbasCatalogo({ atual }: { atual: 'servicos' | 'pacotes' }) {
  const abas: Array<['servicos' | 'pacotes', string, string]> = [['servicos', 'Serviços', '/fornecedor/servicos'], ['pacotes', 'Pacotes', '/fornecedor/pacotes']];
  return (
    <nav aria-label="Catálogo" className="flex w-fit gap-1 rounded-full border border-combina-border-base bg-combina-surface p-1">
      {abas.map(([chave, rotulo, href]) => (
        <Link key={chave} href={href} aria-current={chave === atual ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold transition-colors ${chave === atual ? 'bg-combina-primary text-combina-on-primary' : 'text-combina-text-subtle hover:bg-combina-background'}`}>
          {rotulo}
        </Link>
      ))}
    </nav>
  );
}
