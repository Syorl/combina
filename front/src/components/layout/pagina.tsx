import Link from 'next/link';
import { Icone, Logo } from '@/components/ui/icones';
import { sair } from '@/features/auth/actions';
import { chamarApi } from '@/lib/api';
import type { Usuario } from '@/types/auth';
import { lerLocal } from '@/lib/local';
import { lerTema } from '@/lib/tema';
import { cookies } from 'next/headers';
import { SeletorLocal } from './seletor-local';
import { MenuConta } from './menu-conta';
import { BuscaGlobal } from '@/features/busca/busca-global';
import { Trilha } from './trilha';
import { PuxarParaAtualizar } from './puxar-atualizar';
import { ConversasAoVivo } from './conversas-ao-vivo';
import { BarraInferior, NavegacaoDesktop, type ItemNavegacao } from './navegacao';

const MENUS: Record<Usuario['perfil'], ItemNavegacao[]> = {
  ORGANIZADOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa' },
    { href: '/agora', rotulo: 'Pra agora', icone: 'raio' },
    { href: '/organizador/eventos', rotulo: 'Meus eventos', icone: 'calendario' },
    { href: '/organizador/marketplace', rotulo: 'Fornecedores', icone: 'busca' },
    { href: '/organizador/favoritos', rotulo: 'Favoritos', icone: 'estrela' },
    { href: '/conversas', rotulo: 'Conversas', icone: 'mensagem' },
    { href: '/organizador/contratacoes', rotulo: 'Contratações', icone: 'documento' },
  ],
  FORNECEDOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa' },
    { href: '/fornecedor/perfil', rotulo: 'Minha loja', icone: 'loja' },
    { href: '/fornecedor/agora', rotulo: 'Agora', icone: 'raio' },
    { href: '/fornecedor/servicos', rotulo: 'Serviços', icone: 'caixa' },
    { href: '/fornecedor/solicitacoes', rotulo: 'Pedidos', icone: 'documento' },
    { href: '/conversas', rotulo: 'Conversas', icone: 'mensagem' },
    { href: '/fornecedor/agenda', rotulo: 'Agenda', icone: 'calendario' },
    { href: '/fornecedor/contratacoes', rotulo: 'Contratações', icone: 'carteira' },
  ],
  // O admin tem barra lateral própria (features/admin/navegacao-admin.tsx); o cabeçalho fica só com a marca.
  ADMIN: [],
};

const botaoIcone =
  'relative flex size-11 items-center justify-center rounded-full text-combina-dark transition-colors hover:bg-combina-background';

/**
 * Cabeçalho (logo, navegação, notificações, conta e sair) e, no celular, barra inferior.
 * Para o organizador inclui o seletor de local (cidade escolhida, em cookie).
 */
export async function Cabecalho({ usuario }: { usuario: Usuario }) {
  // Falha no contador não deve derrubar a página: cai para 0.
  const contagem = await chamarApi<{ naoLidas: number }>('/notificacoes/contagem');
  const naoLidas = contagem.ok ? (contagem.dados?.naoLidas ?? 0) : 0;
  const itens = MENUS[usuario.perfil];
  const itensCelular = MENUS_CELULAR[usuario.perfil];
  const conversas = usuario.perfil === 'ADMIN' ? null : await chamarApi<{ total: number }>('/conversas/nao-lidas');
  const conversasNaoLidas = conversas?.ok ? (conversas.dados?.total ?? 0) : 0;
  const conta = await chamarApi<{ fotoUrl: string | null }>('/conta');
  const fotoUrl = conta.ok ? (conta.dados?.fotoUrl ?? null) : null;
  // O organizador escolhe a cidade para a busca; o fornecedor tem a cidade-base no perfil da loja.
  const local = usuario.perfil === 'ORGANIZADOR' ? await lerLocal() : null;
  return (
    <>
      <header className="vidro-regular vidro-barra sticky top-0 z-20 border-b border-combina-border-base">
        <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 py-2 sm:gap-3 md:gap-5 md:px-8">
          <Link href="/painel" aria-label="Combina, ir para o início" className="inline-flex min-h-11 items-center">
            <Logo textoSoDesktop />
          </Link>
          <NavegacaoDesktop itens={itens} conversasNaoLidas={conversasNaoLidas} />
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            {usuario.perfil === 'ORGANIZADOR' ? <SeletorLocal rotulo={local?.rotulo ?? null} /> : null}
            <BuscaGlobal perfil={usuario.perfil} />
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
            <MenuConta atalhos={ATALHOS_CONTA[usuario.perfil]} nome={usuario.nome} email={usuario.email} fotoUrl={fotoUrl} tema={lerTema((await cookies()).get('tema')?.value)} sair={sair} />
          </div>
        </div>
      </header>
      {usuario.perfil !== 'ADMIN' ? <ConversasAoVivo inicial={conversasNaoLidas} /> : null}
      <BarraInferior itens={itensCelular} conversasNaoLidas={conversasNaoLidas} />
      <PuxarParaAtualizar />
    </>
  );
}

/** Corpo da página: título (h1), ações opcionais e conteúdo, no contêiner de 1200 px do design. */
/**
 * Corpo da página: migalhas, título (h1) com descrição de contexto opcional e a ação principal à direita,
 * no contêiner de 1200 px. O título segue a escala da página inicial (forte, com tracking negativo).
 */
export function Pagina({ titulo, descricao, children, acoes, tituloOculto }: { titulo: string; descricao?: React.ReactNode; children: React.ReactNode; acoes?: React.ReactNode; tituloOculto?: boolean }) {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 pb-28 pt-5 md:gap-6 md:px-8 md:pb-14 md:pt-8">
      <Trilha titulo={titulo} />
      <header className={tituloOculto && !acoes ? 'sr-only' : 'flex flex-wrap items-end justify-between gap-x-6 gap-y-3'}>
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="text-[28px] font-extrabold leading-[34px] tracking-[-0.8px] md:text-[38px] md:leading-[44px] md:tracking-[-1.2px]">{titulo}</h1>
          {descricao ? <p className="max-w-[60ch] text-[15px] leading-[23px] text-combina-text-subtle md:text-base md:leading-6">{descricao}</p> : null}
        </div>
        {acoes ? <div className="flex flex-wrap items-center gap-2">{acoes}</div> : null}
      </header>
      {children}
    </main>
  );
}

/** Barra de abas do celular: 5 abas (o organizador tem 6, com o "Agora" no meio). O que não cabe fica dentro de Conta. */
const MENUS_CELULAR: Record<Usuario['perfil'], ItemNavegacao[]> = {
  ORGANIZADOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa' },
    { href: '/organizador/eventos', rotulo: 'Eventos', icone: 'calendario' },
    { href: '/agora', rotulo: 'Agora', icone: 'raio' },
    { href: '/organizador/marketplace', rotulo: 'Buscar', icone: 'busca' },
    { href: '/conversas', rotulo: 'Conversas', icone: 'mensagem' },
    { href: '/conta', rotulo: 'Conta', icone: 'usuario' },
  ],
  FORNECEDOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa' },
    { href: '/fornecedor/solicitacoes', rotulo: 'Pedidos', icone: 'documento' },
    { href: '/fornecedor/agora', rotulo: 'Agora', icone: 'raio' },
    { href: '/conversas', rotulo: 'Conversas', icone: 'mensagem' },
    { href: '/conta', rotulo: 'Conta', icone: 'usuario' },
  ],
  ADMIN: [
    { href: '/admin/atencao', rotulo: 'Atenção', icone: 'alerta' },
    { href: '/admin/financeiro', rotulo: 'Financeiro', icone: 'carteira' },
    { href: '/admin/contratacoes', rotulo: 'Contratações', icone: 'documento' },
    { href: '/admin/agenda', rotulo: 'Agenda', icone: 'calendario' },
    { href: '/conta', rotulo: 'Conta', icone: 'usuario' },
  ],
};

/** O que saiu da barra do celular e mora em Conta (menu da conta e página /conta). */
const ATALHOS_CONTA: Record<Usuario['perfil'], ItemNavegacao[]> = {
  ORGANIZADOR: [
    { href: '/organizador/favoritos', rotulo: 'Favoritos', icone: 'estrela' },
    { href: '/organizador/contratacoes', rotulo: 'Contratações', icone: 'documento' },
  ],
  FORNECEDOR: [
    { href: '/fornecedor/perfil', rotulo: 'Minha loja', icone: 'loja' },
    { href: '/fornecedor/agenda', rotulo: 'Agenda', icone: 'calendario' },
    { href: '/fornecedor/servicos', rotulo: 'Serviços', icone: 'caixa' },
    { href: '/fornecedor/pacotes', rotulo: 'Pacotes', icone: 'lista' },
    { href: '/fornecedor/cupons', rotulo: 'Cupons e fidelidade', icone: 'estrela' },
    { href: '/fornecedor/contratacoes', rotulo: 'Contratações', icone: 'carteira' },
  ],
  ADMIN: [
    { href: '/admin/denuncias', rotulo: 'Denúncias', icone: 'alerta' },
    { href: '/admin/ocorrencias', rotulo: 'Ocorrências', icone: 'escudo' },
    { href: '/admin/auditoria', rotulo: 'Auditoria', icone: 'olho' },
  ],
};

export { MENUS, ATALHOS_CONTA };
