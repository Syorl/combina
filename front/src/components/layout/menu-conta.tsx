'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Folha } from '@/components/ui/folha';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { SeloNota } from '@/components/ui/selo-nota';
import { SeletorTema } from '@/components/ui/seletor-tema';
import type { Tema } from '@/lib/tema';
import type { ReputacaoUsuario } from '@/types/dominio';

const ITENS: Array<[string, string, NomeIcone]> = [
  ['/conta', 'Meu perfil', 'usuario'],
  ['/conta/reputacao', 'Minha reputação', 'estrela'],
  ['/conta/notificacoes', 'Configurações e notificações', 'engrenagem'],
  ['/conta/seguranca', 'Segurança', 'chave'],
  ['/conta/seguranca#dispositivos', 'Dispositivos conectados', 'aparelho'],
  ['/suporte', 'Ajuda', 'ajuda'],
  ['/termos', 'Termos de uso', 'documento'],
  ['/privacidade', 'Política de privacidade', 'escudo'],
];

const linha = 'flex min-h-12 w-full items-center gap-3 rounded-full px-4 text-left text-sm font-bold hover:bg-combina-background';

/** Menu da conta em popup a partir do avatar: própria nota (estilo Uber), perfil, reputação, configurações, ajuda e sair. */
export function MenuConta({
  atalhos = [],
  nome,
  email,
  fotoUrl,
  reputacao,
  tema,
  sair,
}: {
  atalhos?: Array<{ href: string; rotulo: string; icone: NomeIcone }>;
  nome: string;
  email: string;
  fotoUrl?: string | null;
  reputacao?: Pick<ReputacaoUsuario, 'media' | 'total' | 'novoNoCombina'> | null;
  tema: Tema;
  sair: () => Promise<void>;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-haspopup="dialog"
        aria-label={`Menu da conta de ${nome}`}
        data-testid="botao-menu-conta"
        className="flex min-h-11 items-center gap-1.5 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-combina-background"
      >
        <Avatar nome={nome} fotoUrl={fotoUrl} />
        {reputacao ? (
          <SeloNota
            media={reputacao.media}
            total={reputacao.total}
            novoNoCombina={reputacao.novoNoCombina}
            modo="mini"
            variante="inline"
            testId="selo-nota-topo"
          />
        ) : null}
      </button>
      <Folha aberta={aberto} aoFechar={() => setAberto(false)} titulo="Minha conta">
        <div className="flex items-center gap-3">
          <Avatar nome={nome} fotoUrl={fotoUrl} tamanho="size-12" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="truncate font-extrabold">{nome}</p>
            <p className="truncate text-sm text-combina-text-muted">{email}</p>
            {reputacao ? (
              <div>
                <Link
                  href="/conta/reputacao"
                  onClick={() => setAberto(false)}
                  className="inline-flex items-center gap-1 hover:opacity-85"
                >
                  <SeloNota
                    media={reputacao.media}
                    total={reputacao.total}
                    novoNoCombina={reputacao.novoNoCombina}
                    modo="padrao"
                    testId="selo-nota-menu"
                  />
                </Link>
              </div>
            ) : null}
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
          <form action={sair}>
            <button type="submit" className={`${linha} text-combina-danger-text`}>
              <Icone nome="sair" tamanho={18} /> Sair
            </button>
          </form>
        </nav>
      </Folha>
    </>
  );
}
