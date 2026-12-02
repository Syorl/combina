'use client';

import Link from 'next/link';
import { useState } from 'react';
import { limparCacheOffline } from '@/lib/offline-cliente';
import { Avatar } from '@/components/ui/avatar';
import { Folha } from '@/components/ui/folha';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { SeletorTema } from '@/components/ui/seletor-tema';
import type { Tema } from '@/lib/tema';

const ITENS: Array<[string, string, NomeIcone]> = [
  ['/conta', 'Meu perfil', 'usuario'],
  ['/conta/notificacoes', 'Configurações e notificações', 'engrenagem'],
  ['/conta/seguranca', 'Segurança', 'chave'],
  ['/conta/seguranca#dispositivos', 'Dispositivos conectados', 'aparelho'],
  ['/suporte', 'Ajuda', 'ajuda'],
  ['/termos', 'Termos de uso', 'documento'],
  ['/privacidade', 'Política de privacidade', 'escudo'],
];

const linha = 'flex min-h-12 w-full items-center gap-3 rounded-full px-4 text-left text-sm font-bold hover:bg-combina-background';

/** Menu da conta em popup a partir do avatar: perfil, configurações, ajuda, instalar o app e sair. */
export function MenuConta({ atalhos = [], nome, email, fotoUrl, tema, sair }: { atalhos?: Array<{ href: string; rotulo: string; icone: NomeIcone }>; nome: string; email: string; fotoUrl?: string | null; tema: Tema; sair: () => Promise<void> }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} aria-haspopup="dialog" aria-label={`Menu da conta de ${nome}`} className="flex size-11 items-center justify-center rounded-full hover:bg-combina-background">
        <Avatar nome={nome} fotoUrl={fotoUrl} />
      </button>
      <Folha aberta={aberto} aoFechar={() => setAberto(false)} titulo="Minha conta">
        <div className="flex items-center gap-3">
          <Avatar nome={nome} fotoUrl={fotoUrl} tamanho="size-12" />
          <div className="min-w-0">
            <p className="truncate font-extrabold">{nome}</p>
            <p className="truncate text-sm text-combina-text-muted">{email}</p>
          </div>
        </div>
        <SeletorTema inicial={tema} />
        <nav aria-label="Conta" className="flex flex-col gap-1">
          {[...atalhos.map((a): [string, string, NomeIcone] => [a.href, a.rotulo, a.icone]), ...ITENS].map(([href, rotulo, icone]) => (
            <Link key={href} href={href} onClick={() => setAberto(false)} className={linha}>
              <Icone nome={icone} tamanho={18} /> {rotulo}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => {
              setAberto(false);
              window.dispatchEvent(new Event('combina:instalar'));
            }}
            className={linha}
          >
            <Icone nome="download" tamanho={18} /> Instalar o app
          </button>
          <form action={sair} onSubmit={() => void limparCacheOffline()}>
            <button type="submit" className={`${linha} text-combina-danger-text`}>
              <Icone nome="sair" tamanho={18} /> Sair
            </button>
          </form>
        </nav>
      </Folha>
    </>
  );
}
