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
import { BarraInferior, TrilhoLateral, type ItemNavegacao } from './navegacao';
import { CampoBusca } from './campo-busca';
import { BarraSacola, BotaoSacola, PainelSacola } from '@/features/sacola/barra-sacola';

/** Navegação principal no trilho lateral do computador. */
const MENUS: Record<Usuario['perfil'], ItemNavegacao[]> = {
  ORGANIZADOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa' },
    { href: '/agora', rotulo: 'Agora', icone: 'raio', destaque: true },
    { href: '/organizador/eventos', rotulo: 'Eventos', icone: 'calendario' },
    { href: '/organizador/pedidos', rotulo: 'Pedidos', icone: 'documento', tambem: ['/organizador/contratacoes', '/organizador/solicitacoes'] },
    { href: '/conversas', rotulo: 'Conversas', icone: 'mensagem', aoVivo: 'conversas' },
  ],
  FORNECEDOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa' },
<<<<<<< HEAD
    { href: '/fornecedor/agora', rotulo: 'Agora', icone: 'raio', destaque: true, tambem: ['/fornecedor/solicitacoes', '/fornecedor/contratacoes', '/fornecedor/pedidos-mudanca-data'] },
    { href: '/fornecedor/servicos', rotulo: 'Serviços', icone: 'caixa', tambem: ['/fornecedor/pacotes', '/fornecedor/cupons'] },
=======
    { href: '/fornecedor/agora', rotulo: 'Pedidos', icone: 'documento', tambem: ['/fornecedor/solicitacoes', '/fornecedor/contratacoes', '/fornecedor/pedidos-mudanca-data'] },
    { href: '/fornecedor/servicos', rotulo: 'Serviços', icone: 'caixa', tambem: ['/fornecedor/pacotes', '/fornecedor/cupons', '/fornecedor/combos'] },
>>>>>>> origin/main
    { href: '/fornecedor/agenda', rotulo: 'Agenda', icone: 'calendario' },
    { href: '/conversas', rotulo: 'Conversas', icone: 'mensagem', aoVivo: 'conversas' },
    { href: '/fornecedor/perfil', rotulo: 'Minha loja', icone: 'loja' },
  ],
  // O admin tem barra lateral própria (features/admin/navegacao-admin.tsx).
  ADMIN: [],
};

const botaoIcone =
  'relative flex size-11 items-center justify-center rounded-full text-combina-dark transition-colors hover:bg-combina-background';

/** Quantos pedidos do Agora esperam o aceite do fornecedor (falha ou rota ausente: 0). */
async function filaAgora(): Promise<number> {
  const r = await chamarApi<unknown>('/agora/fornecedor/pedidos', { query: { status: 'AGUARDANDO' } });
  if (!r.ok || !r.dados) return 0;
  const d = r.dados as { total?: number; dados?: unknown[] } | unknown[];
  return Array.isArray(d) ? d.length : (d.total ?? d.dados?.length ?? 0);
}

interface DadosContaTopo {
  fotoUrl: string | null;
  notaMedia?: number | null;
  totalAvaliacoes?: number | null;
}

interface NotaFornecedor {
  notaMedia?: number | null;
  totalAvaliacoes?: number | null;
}

/**
 * Casca de navegação:
 * - Computador: trilho lateral esquerdo recolhível + barra superior enxuta com logo, bairro (organizador),
 *   busca Ctrl+K, sino, sacola (organizador) e menu da conta (com nota do usuário).
 * - Celular: topo compacto + barra inferior fixa com 4 destinos e botão central elevado "Agora".
 */
export async function Cabecalho({ usuario, inicio = false, barraInferior }: { usuario: Usuario; inicio?: boolean; barraInferior?: React.ReactNode }) {
  const ehOrganizador = usuario.perfil === 'ORGANIZADOR';
  const ehFornecedor = usuario.perfil === 'FORNECEDOR';
  const [contagem, conversas, conta, perfilFornecedor, fila, local] = await Promise.all([
    chamarApi<{ naoLidas: number }>('/notificacoes/contagem'),
    usuario.perfil === 'ADMIN' ? null : chamarApi<{ total: number }>('/conversas/nao-lidas'),
    chamarApi<DadosContaTopo>('/conta'),
    ehFornecedor ? chamarApi<NotaFornecedor>('/fornecedores/meu-perfil') : null,
    ehFornecedor ? filaAgora() : 0,
    ehOrganizador ? lerLocal() : null,
  ]);
  const naoLidas = contagem.ok ? (contagem.dados?.naoLidas ?? 0) : 0;
  const conversasNaoLidas = conversas?.ok ? (conversas.dados?.total ?? 0) : 0;
  const fotoUrl = conta.ok ? (conta.dados?.fotoUrl ?? null) : null;
  const notaMedia =
    (conta.ok ? conta.dados?.notaMedia : undefined) ??
    (perfilFornecedor?.ok ? perfilFornecedor.dados?.notaMedia : undefined) ??
    null;
  const totalAvaliacoes =
    (conta.ok ? conta.dados?.totalAvaliacoes : undefined) ??
    (perfilFornecedor?.ok ? perfilFornecedor.dados?.totalAvaliacoes : undefined) ??
    null;

  const comContadores = (lista: ItemNavegacao[]) =>
    lista.map((i) => (i.aoVivo === 'conversas' ? { ...i, contador: conversasNaoLidas } : i.href === '/fornecedor/agora' ? { ...i, contador: fila } : i));
  const itens = comContadores(MENUS[usuario.perfil]);
  const itensCelular = comContadores(MENUS_CELULAR[usuario.perfil]);
  const rotuloLocal = local ? (local.bairro ? `${local.bairro.nome}, ${local.rotulo}` : local.rotulo) : null;
  const inicioOrganizador = inicio && ehOrganizador;

  return (
    <>
<<<<<<< HEAD
      <TrilhoLateral itens={itens} perfil={usuario.perfil} />
      <header className="vidro-regular vidro-barra sticky top-0 z-20 border-b border-combina-border-base">
        <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 py-2 sm:gap-3 md:gap-4 md:px-8">
          <Link
            href="/painel"
            aria-label="Combina, ir para o início"
            className={`min-h-11 min-w-11 shrink-0 items-center justify-center -ml-1.5 px-1.5 sm:ml-0 sm:px-0 ${inicioOrganizador ? 'hidden md:inline-flex' : 'inline-flex'}`}
          >
=======
      <header className="cabecalho-global vidro-regular vidro-barra sticky top-0 z-20 border-b border-combina-border-base">
        <div className="mx-auto flex max-w-[1280px] items-center gap-2 px-4 py-2 sm:gap-3 md:gap-4 md:px-8">
          <Link href="/painel" aria-label="Combina, ir para o início" className={`min-h-11 min-w-11 shrink-0 items-center justify-center -ml-1.5 px-1.5 sm:ml-0 sm:px-0 ${inicioOrganizador ? 'hidden md:inline-flex' : 'inline-flex'}`}>
>>>>>>> origin/main
            <Logo textoSoDesktop />
          </Link>
          {ehOrganizador ? <SeletorLocal rotulo={rotuloLocal} variante={inicioOrganizador ? 'endereco' : 'pilula'} /> : null}
          <div className="ml-auto flex min-w-0 items-center md:mx-auto md:max-w-lg md:flex-1">
            <CampoBusca />
            <span className={inicioOrganizador ? '[&>button]:hidden' : 'md:[&>button]:hidden'}>
              <BuscaGlobal perfil={usuario.perfil} />
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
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
                  className="anim-salto absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full border-2 border-combina-surface bg-combina-primary px-1 text-[10px] font-bold leading-4 text-combina-on-primary"
                >
                  {naoLidas > 99 ? '99+' : naoLidas}
                </span>
              ) : null}
            </Link>
            {ehOrganizador ? <BotaoSacola /> : null}
            <MenuConta
              atalhos={ATALHOS_CONTA[usuario.perfil]}
              nome={usuario.nome}
              email={usuario.email}
              fotoUrl={fotoUrl}
              notaMedia={notaMedia}
              totalAvaliacoes={totalAvaliacoes}
              perfil={usuario.perfil}
              tema={lerTema((await cookies()).get('tema')?.value)}
              sair={sair}
            />
          </div>
        </div>
      </header>
      {usuario.perfil !== 'ADMIN' ? <ConversasAoVivo inicial={conversasNaoLidas} /> : null}
      {barraInferior ?? <BarraInferior itens={itensCelular} />}
      {ehOrganizador ? (
        <>
          <BarraSacola />
          <PainelSacola />
        </>
      ) : null}
      <PuxarParaAtualizar />
    </>
  );
}

/**
<<<<<<< HEAD
 * Corpo da página: migalhas/voltar (Trilha), título em Bricolage 28/36 alinhado à esquerda (sem eyebrow)
 * com ação principal à direita, no contêiner de 1200 px.
=======
 * Corpo da página: migalhas (computador) ou cabeçalho secundário com ← (celular), título (h1) com descrição de contexto
 * opcional e a ação principal à direita, no contêiner de 1200 px. O título segue a escala da página inicial.
 * `trilha`: nomes dos níveis de cima (href → nome, ex.: o evento) e o nome curto desta página na migalha;
 * `acaoTopo`: ação secundária no canto do cabeçalho do celular.
>>>>>>> origin/main
 */
export function Pagina({
  titulo,
  descricao,
  children,
  acoes,
  tituloOculto,
  trilha,
  acaoTopo,
}: {
  titulo: string;
  descricao?: React.ReactNode;
  children: React.ReactNode;
  acoes?: React.ReactNode;
  tituloOculto?: boolean;
  trilha?: { nomes?: Record<string, string>; rotulo?: string };
  acaoTopo?: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 pb-36 pt-5 md:gap-6 md:px-8 md:pb-14 md:pt-8">
      <Trilha titulo={titulo} rotulo={trilha?.rotulo} nomes={trilha?.nomes} acao={acaoTopo} />
      <header className={tituloOculto && !acoes ? 'sr-only' : 'flex flex-wrap items-end justify-between gap-x-6 gap-y-3'}>
        <div className="flex min-w-0 flex-col gap-1.5">
<<<<<<< HEAD
          <h1 className="font-display text-[28px] font-bold leading-[34px] tracking-[-0.02em] md:text-[36px] md:leading-[42px]">{titulo}</h1>
          {descricao ? <p className="max-w-[60ch] text-base leading-[1.55] text-combina-text-subtle">{descricao}</p> : null}
=======
          <h1 data-titulo-pagina className="text-[28px] font-extrabold leading-[34px] tracking-[-0.8px] md:text-[38px] md:leading-[44px] md:tracking-[-1.2px]">{titulo}</h1>
          {descricao ? <p className="max-w-[60ch] text-[15px] leading-[23px] text-combina-text-subtle md:text-base md:leading-6">{descricao}</p> : null}
>>>>>>> origin/main
        </div>
        {acoes ? <div className="flex flex-wrap items-center gap-2">{acoes}</div> : null}
      </header>
      {children}
    </main>
  );
}

/** Barra inferior do celular: 4 destinos + botão central elevado "Agora" (índice 2). */
const MENUS_CELULAR: Record<Usuario['perfil'], ItemNavegacao[]> = {
  ORGANIZADOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa', tambem: ['/organizador/eventos'] },
    { href: '/organizador/marketplace', rotulo: 'Busca', icone: 'busca' },
    { href: '/agora', rotulo: 'Agora', icone: 'raio', destaque: true },
    { href: '/organizador/pedidos', rotulo: 'Pedidos', icone: 'documento', aoVivo: 'conversas', tambem: ['/organizador/contratacoes', '/organizador/solicitacoes', '/conversas'] },
    { href: '/conta', rotulo: 'Perfil', icone: 'usuario', tambem: ['/organizador/favoritos', '/notificacoes', '/suporte'] },
  ],
  FORNECEDOR: [
    { href: '/painel', rotulo: 'Início', icone: 'casa' },
<<<<<<< HEAD
    { href: '/fornecedor/servicos', rotulo: 'Serviços', icone: 'caixa', tambem: ['/fornecedor/pacotes', '/fornecedor/cupons'] },
    { href: '/fornecedor/agora', rotulo: 'Agora', icone: 'raio', destaque: true, tambem: ['/fornecedor/solicitacoes', '/fornecedor/contratacoes', '/fornecedor/pedidos-mudanca-data'] },
=======
    { href: '/fornecedor/agora', rotulo: 'Pedidos', icone: 'documento', tambem: ['/fornecedor/solicitacoes', '/fornecedor/contratacoes', '/fornecedor/pedidos-mudanca-data'] },
    { href: '/fornecedor/servicos', rotulo: 'Serviços', icone: 'caixa', tambem: ['/fornecedor/pacotes', '/fornecedor/cupons', '/fornecedor/combos'] },
>>>>>>> origin/main
    { href: '/conversas', rotulo: 'Conversas', icone: 'mensagem', aoVivo: 'conversas' },
    { href: '/conta', rotulo: 'Perfil', icone: 'usuario', tambem: ['/fornecedor/perfil', '/fornecedor/agenda', '/notificacoes', '/suporte'] },
  ],
  ADMIN: [],
};

/** O que não está na barra do celular e mora no Perfil (menu da conta e página /conta). */
const ATALHOS_CONTA: Record<Usuario['perfil'], ItemNavegacao[]> = {
  ORGANIZADOR: [
    { href: '/organizador/eventos', rotulo: 'Meus eventos', icone: 'calendario' },
    { href: '/organizador/favoritos', rotulo: 'Favoritos', icone: 'coracao' },
    { href: '/conversas', rotulo: 'Conversas', icone: 'mensagem' },
    { href: '/organizador/contratacoes', rotulo: 'Contratações', icone: 'carteira' },
  ],
  FORNECEDOR: [
    { href: '/fornecedor/perfil', rotulo: 'Minha loja', icone: 'loja' },
    { href: '/fornecedor/solicitacoes', rotulo: 'Pedidos de orçamento', icone: 'documento' },
    { href: '/fornecedor/agenda', rotulo: 'Agenda', icone: 'calendario' },
    { href: '/fornecedor/pacotes', rotulo: 'Pacotes', icone: 'lista' },
    { href: '/fornecedor/cupons', rotulo: 'Cupons e fidelidade', icone: 'cupom' },
    { href: '/fornecedor/contratacoes', rotulo: 'Contratações', icone: 'carteira' },
  ],
  ADMIN: [
    { href: '/admin/denuncias', rotulo: 'Denúncias', icone: 'alerta' },
    { href: '/admin/ocorrencias', rotulo: 'Ocorrências', icone: 'escudo' },
    { href: '/admin/auditoria', rotulo: 'Auditoria', icone: 'olho' },
  ],
};

export { MENUS, ATALHOS_CONTA };
