'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Carrossel } from '@/components/ui/carrossel';
import { Icone, type NomeIcone } from '@/components/ui/icones';

const SECOES: Array<[string, string, NomeIcone]> = [
  ['/conta', 'Visão geral', 'usuario'],
  ['/conta/reputacao', 'Minha reputação', 'estrela'],
  ['/conta/seguranca', 'Segurança', 'chave'],
  ['/conta/notificacoes', 'Notificações', 'sino'],
  ['/conta/privacidade', 'Privacidade', 'escudo'],
  ['/conta/pagamentos', 'Pagamentos', 'carteira'],
];

/** Seções da conta em pílulas (rola na horizontal no celular); a ativa é marcada com `aria-current`. */
export function SubnavConta() {
  const atual = usePathname();
  return (
    <nav aria-label="Seções da conta" className="mx-auto w-full max-w-[1200px] px-4 pt-6 md:px-8">
      <Carrossel rotulo="Seções da conta" classeLista="gap-2 pb-1">
        {SECOES.map(([href, rotulo, icone]) => {
          const ativo = href === '/conta' ? atual === '/conta' : atual.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={ativo ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-bold ${ativo ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-white text-combina-dark hover:bg-combina-background'}`}
              >
                <Icone nome={icone} tamanho={16} /> {rotulo}
              </Link>
            </li>
          );
        })}
      </Carrossel>
    </nav>
  );
}
