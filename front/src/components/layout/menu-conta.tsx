'use client';

import Link from 'next/link';
import { useState } from 'react';
import { limparCacheOffline } from '@/lib/offline-cliente';
import { Avatar } from '@/components/ui/avatar';
import { Folha } from '@/components/ui/folha';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { SeloNota } from '@/components/ui/selo-nota';
import { SeletorTema } from '@/components/ui/seletor-tema';
import type { Tema } from '@/lib/tema';
import type { Usuario } from '@/types/auth';

const ITENS: Array<[string, string, NomeIcone]> = [
  ['/conta', 'Meu perfil', 'usuario'],
  ['/conta/notificacoes', 'Configurações e notificações', 'engrenagem'],
  ['/conta/seguranca', 'Segurança', 'chave'],
  ['/conta/seguranca#dispositivos', 'Dispositivos conectados', 'aparelho'],
  ['/suporte', 'Ajuda', 'ajuda'],
  ['/termos', 'Termos de uso', 'documento'],
  ['/privacidade', 'Política de privacidade', 'escudo'],
];

const linha = 'flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3.5 text-left text-sm font-semibold text-combina-dark hover:bg-combina-background';

/** Menu da conta em popup a partir do avatar: perfil com nota do usuário, tema, atalhos, ajuda e sair. */
export function MenuConta({
  atalhos = [],
  nome,
  email,
  fotoUrl,
  notaMedia,
  totalAvaliacoes,
  perfil,
  tema,
  sair,
}: {
  atalhos?: Array<{ href: string; rotulo: string; icone: NomeIcone }>;
  nome: string;
  email: string;
  fotoUrl?: string | null;
  notaMedia?: number | null;
  totalAvaliacoes?: number | null;
  perfil?: Usuario['perfil'];
  tema: Tema;
  sair: () => Promise<void>;
}) {
  const [aberto, setAberto] = useState(false);
  const mostrarNota = perfil !== 'ADMIN' || (notaMedia !== null && notaMedia !== undefined);

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-haspopup="dialog"
        aria-label={`Menu da conta de ${nome}`}
        className="flex size-11 items-center justify-center rounded-full transition-colors hover:bg-combina-background"
      >
        <Avatar nome={nome} fotoUrl={fotoUrl} />
      </button>
      <Folha aberta={aberto} aoFechar={() => setAberto(false)} titulo="Minha conta">
        <div className="flex items-center gap-3 rounded-[18px] border border-combina-border-base bg-combina-background/60 p-3.5">
          <Avatar nome={nome} fotoUrl={fotoUrl} tamanho="size-12" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate font-display text-base font-bold leading-5 text-combina-dark">{nome}</p>
            <p className="truncate text-sm text-combina-text-muted">{email}</p>
            {mostrarNota ? (
              <div className="mt-1">
                <SeloNota nota={notaMedia} total={totalAvaliacoes} variante="conta" />
              </div>
            ) : null}
          </div>
        </div>
        <SeletorTema inicial={tema} />
        <nav aria-label="Conta" className="flex flex-col gap-0.5">
          {[...atalhos.map((a): [string, string, NomeIcone] => [a.href, a.rotulo, a.icone]), ...ITENS].map(([href, rotulo, icone]) => (
            <Link key={href} href={href} onClick={() => setAberto(false)} className={linha}>
              <Icone nome={icone} tamanho={18} className="text-combina-text-muted" /> {rotulo}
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
            <Icone nome="download" tamanho={18} className="text-combina-text-muted" /> Instalar o app
          </button>
<<<<<<< HEAD
          <form action={sair}>
            <button type="submit" className={`${linha} text-combina-danger-text hover:bg-combina-danger-bg`}>
=======
          <form action={sair} onSubmit={() => void limparCacheOffline()}>
            <button type="submit" className={`${linha} text-combina-danger-text`}>
>>>>>>> origin/main
              <Icone nome="sair" tamanho={18} /> Sair
            </button>
          </form>
        </nav>
      </Folha>
    </>
  );
}
