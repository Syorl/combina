import Link from 'next/link';
import { Icone, Logo } from '@/components/ui/icones';
import { sair } from '@/features/auth/actions';
import { chamarApi } from '@/lib/api';
import type { Usuario } from '@/types/auth';
import { lerLocal } from '@/lib/local';
import { SeletorLocal } from './seletor-local';
import { BarraInferior, NavegacaoDesktop, type ItemNavegacao } from './navegacao';

const MENUS: Record<Usuario['perfil'], ItemNavegacao[]> = {
  ORGANIZADOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa' },
    { href: '/organizador/eventos', rotulo: 'Meus eventos', icone: 'calendario' },
    { href: '/organizador/marketplace', rotulo: 'Fornecedores', icone: 'busca' },
    { href: '/organizador/favoritos', rotulo: 'Favoritos', icone: 'estrela' },
    { href: '/organizador/contratacoes', rotulo: 'Contratações', icone: 'documento' },
  ],
  FORNECEDOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa' },
    { href: '/fornecedor/perfil', rotulo: 'Minha loja', icone: 'loja' },
    { href: '/fornecedor/servicos', rotulo: 'Serviços', icone: 'caixa' },
    { href: '/fornecedor/solicitacoes', rotulo: 'Pedidos', icone: 'documento' },
    { href: '/fornecedor/agenda', rotulo: 'Agenda', icone: 'calendario' },
    { href: '/fornecedor/contratacoes', rotulo: 'Contratações', icone: 'carteira' },
  ],
  ADMIN: [
    { href: '/painel', rotulo: 'Visão geral', icone: 'casa' },
    { href: '/admin/fila', rotulo: 'Fila', icone: 'lista' },
    { href: '/admin/fornecedores', rotulo: 'Fornecedores', icone: 'loja' },
    { href: '/admin/denuncias', rotulo: 'Denúncias', icone: 'alerta' },
    { href: '/admin/ocorrencias', rotulo: 'Ocorrências', icone: 'escudo' },
    { href: '/admin/usuarios', rotulo: 'Usuários', icone: 'usuarios' },
    { href: '/admin/auditoria', rotulo: 'Auditoria', icone: 'olho' },
  ],
};

const botaoIcone =
  'relative flex size-11 items-center justify-center rounded-full text-combina-dark transition-colors hover:bg-combina-background';

const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

/**
 * Cabeçalho (logo, navegação, notificações, conta e sair) e, no celular, barra inferior.
 * Para o organizador inclui o seletor de local (cidade escolhida, em cookie).
 */
export async function Cabecalho({ usuario }: { usuario: Usuario }) {
  // Falha no contador não deve derrubar a página: cai para 0.
  const contagem = await chamarApi<{ naoLidas: number }>('/notificacoes/contagem');
  const naoLidas = contagem.ok ? (contagem.dados?.naoLidas ?? 0) : 0;
  const itens = MENUS[usuario.perfil];
  // O organizador escolhe a cidade para a busca; o fornecedor tem a cidade-base no perfil da loja.
  const local = usuario.perfil === 'ORGANIZADOR' ? await lerLocal() : null;
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-combina-border-base bg-combina-surface">
        <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 py-2 sm:gap-3 md:gap-5 md:px-8">
          <Link href="/painel" aria-label="Combina, ir para o início" className="inline-flex min-h-11 items-center">
            <Logo textoSoDesktop />
          </Link>
          <NavegacaoDesktop itens={itens} />
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            {usuario.perfil === 'ORGANIZADOR' ? <SeletorLocal rotulo={local?.rotulo ?? null} /> : null}
            <Link
              href="/notificacoes"
              aria-label={naoLidas > 0 ? `Notificações, ${naoLidas} ${naoLidas === 1 ? 'nova' : 'novas'}` : 'Notificações'}
              className={botaoIcone}
            >
              <Icone nome="sino" />
              {naoLidas > 0 ? (
                <span
                  key={naoLidas}
                  aria-hidden="true"
                  className="anim-salto absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-combina-primary px-1 text-[10px] font-extrabold leading-4 text-white"
                >
                  {naoLidas > 99 ? '99+' : naoLidas}
                </span>
              ) : null}
            </Link>
            <Link href="/conta/senha" aria-label={`Minha conta, ${usuario.nome}`} className={botaoIcone}>
              <span className="flex size-9 items-center justify-center rounded-full bg-combina-primary-light text-sm font-extrabold text-combina-primary-dark">
                {iniciais(usuario.nome)}
              </span>
            </Link>
            <form action={sair}>
              <button type="submit" aria-label="Sair" className={`${botaoIcone} md:w-auto md:gap-2 md:px-3 md:text-sm md:font-semibold`}>
                <Icone nome="sair" />
                <span className="hidden md:inline">Sair</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      <BarraInferior itens={itens} />
    </>
  );
}

/** Corpo da página: título (h1), ações opcionais e conteúdo, no contêiner de 1200 px do design. */
export function Pagina({ titulo, children, acoes, tituloOculto }: { titulo: string; children: React.ReactNode; acoes?: React.ReactNode; tituloOculto?: boolean }) {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-8">
      <div className={tituloOculto && !acoes ? 'sr-only' : 'flex flex-wrap items-center justify-between gap-3'}>
        <h1 className="text-2xl font-extrabold tracking-[-0.4px] md:text-[30px] md:leading-9 md:tracking-[-0.6px]">{titulo}</h1>
        {acoes}
      </div>
      {children}
    </main>
  );
}

export { MENUS };
