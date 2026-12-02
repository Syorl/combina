import Link from 'next/link';
import { cookies } from 'next/headers';
import { SeletorTema } from '@/components/ui/seletor-tema';
import { lerTema } from '@/lib/tema';
import { ATALHOS_CONTA, Pagina } from '@/components/layout/pagina';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { Secao } from '@/components/ui/blocos';
import { salvarPerfilConta } from '@/features/conta/acoes';
import { sair } from '@/features/auth/actions';
import { EditarCampo } from '@/features/conta/editar-campo';
import { FotoPerfil } from '@/features/conta/foto-perfil';
import { PainelIndicacaoConta } from '@/features/conta/painel-indicacao';
import { chamarApi } from '@/lib/api';
import { buscar, exigirUsuario } from '@/lib/servidor';
import type { PainelIndicacao } from '@/types/dominio';

export const metadata = { title: 'Minha conta' };

interface Linha {
  href?: string;
  rotulo: string;
  texto?: string;
  icone: NomeIcone;
}

const LINHA = 'sem-pilula flex min-h-16 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-combina-background focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-combina-primary';

/** Grupo de linhas com ícone, rótulo, descrição curta e seta (sem `href`, a linha fica marcada como "Em breve"). */
function ListaPerfil({ itens, rotulo }: { itens: Linha[]; rotulo: string }) {
  return (
    <section aria-label={rotulo} className="overflow-hidden rounded-[24px] bg-combina-surface shadow-card">
      <ul className="divide-y divide-combina-border-light">
        {itens.map((i) => {
          const corpo = (
            <>
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-combina-primary-light text-combina-primary-dark"><Icone nome={i.icone} tamanho={20} /></span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-bold">{i.rotulo}</span>
                {i.texto ? <span className="truncate text-[13px] text-combina-text-muted">{i.texto}</span> : null}
              </span>
              {i.href ? <Icone nome="chevronDireita" tamanho={18} className="shrink-0 text-combina-text-muted" /> : <span className="shrink-0 rounded-full bg-combina-background px-2.5 py-1 text-xs font-bold text-combina-text-subtle">Em breve</span>}
            </>
          );
          return (
            <li key={i.rotulo}>
              {i.href ? <Link href={i.href} className={LINHA}>{corpo}</Link> : <div className={`${LINHA} hover:bg-transparent`}>{corpo}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface Conta {
  id: string;
  nome: string;
  email: string;
  perfil: string;
  telefone: string | null;
  bio: string | null;
  fotoUrl: string | null;
}

export default async function Perfil() {
  const tema = lerTema((await cookies()).get('tema')?.value);
  const [c, usuario, resIndicacao] = await Promise.all([
    buscar<Conta>('/conta'),
    exigirUsuario(),
    chamarApi<PainelIndicacao>('/conta/indicacao'),
  ]);
  const indicacao = resIndicacao.ok ? resIndicacao.dados : null;
  const atalhos = ATALHOS_CONTA[usuario.perfil];
  const dados = { nome: c.nome, telefone: c.telefone ?? '', bio: c.bio ?? '' };
  const tipo = { ORGANIZADOR: 'Organizador de eventos', FORNECEDOR: 'Fornecedor', ADMIN: 'Administrador' }[usuario.perfil] ?? usuario.perfil;
  const organizador = usuario.perfil === 'ORGANIZADOR';
  // Lista do Perfil no formato dos apps de entrega: o essencial primeiro, depois os atalhos do perfil e o resto.
  const principais: Linha[] = [
    { href: '#meus-dados', rotulo: 'Meus dados', texto: 'Nome, telefone, bio e foto.', icone: 'usuario' },
    ...(organizador ? [{ href: '/localizacao?voltar=/conta', rotulo: 'Endereços e bairros', texto: 'Onde será o seu evento: cidade e bairro.', icone: 'pino' as const }] : []),
    ...(organizador ? [{ href: '/organizador/favoritos', rotulo: 'Favoritos', texto: 'Fornecedores que você guardou.', icone: 'coracao' as const }] : []),
    // Cupons da f9-02: o organizador vê os que ganhou; o fornecedor cria os dele; o admin modera.
    usuario.perfil === 'FORNECEDOR'
      ? { href: '/fornecedor/cupons', rotulo: 'Cupons e fidelidade', texto: 'Crie cupons e o cartão fidelidade da loja.', icone: 'cupom' }
      : usuario.perfil === 'ADMIN'
        ? { href: '/admin/cupons', rotulo: 'Cupons', texto: 'Cupons das lojas, com desativação.', icone: 'cupom' }
        : { href: '/conta/cupons', rotulo: 'Cupons', texto: 'Seus códigos de desconto para o Agora e propostas.', icone: 'cupom' },
    { href: '/conta/notificacoes', rotulo: 'Notificações', texto: 'O que chega por e-mail, push e no sino.', icone: 'sino' },
    { href: '/suporte', rotulo: 'Ajuda', texto: 'Dúvidas, ocorrências e contato com a equipe.', icone: 'ajuda' },
  ];
  const outras: Linha[] = [
    ...atalhos.filter((x) => x.href !== '/organizador/favoritos' && x.href !== '/fornecedor/cupons').map((x) => ({ href: x.href, rotulo: x.rotulo, icone: x.icone })),
    { href: '/conta/seguranca', rotulo: 'Segurança', texto: 'Senha, e-mail de acesso e aparelhos conectados.', icone: 'chave' },
    { href: '/conta/pagamentos', rotulo: 'Pagamentos', texto: 'Sinais, saldos e créditos recebidos.', icone: 'carteira' },
    { href: '/conta/privacidade', rotulo: 'Privacidade e dados', texto: 'Baixar seus dados ou excluir a conta (LGPD).', icone: 'escudo' },
    { href: '/ocorrencias', rotulo: 'Minhas ocorrências', icone: 'alerta' },
    { href: '/denuncias', rotulo: 'Minhas denúncias', icone: 'olho' },
  ];
  return (
    <Pagina titulo="Perfil" descricao="Seus dados, atalhos e preferências, num lugar só.">
      <section aria-label="Seu perfil" className="relative flex flex-col gap-5 overflow-hidden rounded-[28px] bg-combina-surface p-5 shadow-card md:p-7">
        <svg aria-hidden="true" viewBox="0 0 200 120" className="pointer-events-none absolute -right-12 -top-8 w-56 opacity-50" fill="none">
          <circle cx="80" cy="60" r="46" fill="var(--color-combina-primary-light)" />
          <circle cx="122" cy="60" r="42" stroke="var(--color-combina-border-base)" strokeWidth="8" />
        </svg>
        <div className="relative flex min-w-0 flex-col gap-1 pr-24">
          <span className="text-sm font-semibold text-combina-primary-dark">{tipo}</span>
          <p className="truncate text-[24px] font-bold leading-8 tracking-[-0.6px] md:text-[28px]">{c.nome}</p>
          <p className="truncate text-sm text-combina-text-muted">{c.email}</p>
        </div>
        <div className="relative border-t border-combina-border-light pt-4">
          <FotoPerfil nome={c.nome} fotoUrl={c.fotoUrl} />
        </div>
      </section>

      <nav aria-label="Áreas da conta" className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2 lg:items-start">
        <ListaPerfil itens={principais} rotulo="Sua conta" />
        <div className="flex flex-col gap-5">
          <ListaPerfil itens={outras} rotulo="Atalhos e privacidade" />
          <form action={sair} className="overflow-hidden rounded-[24px] bg-combina-surface shadow-card">
            <button type="submit" className={`${LINHA} w-full text-combina-danger-text`}>
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-combina-danger-bg"><Icone nome="sair" tamanho={20} /></span>
              <span className="flex-1 text-left font-bold">Sair</span>
            </button>
          </form>
        </div>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-5 md:gap-6">
          <Secao id="meus-dados" titulo="Seus dados" descricao="Toque em Editar para mudar um campo. O nome aparece para quem conversa com você.">
            <div>
              <EditarCampo campo="nome" dados={dados} acao={salvarPerfilConta} />
              <div className="border-b border-combina-border-light py-3">
                <p className="text-sm font-semibold text-combina-text-muted">E-mail</p>
                <p className="break-words font-bold">{c.email}</p>
                <p className="text-[13px] text-combina-text-muted">É o seu acesso. Para trocar, use a página de <Link href="/conta/seguranca" className="font-semibold underline">Segurança</Link>.</p>
              </div>
              <EditarCampo campo="telefone" dados={dados} acao={salvarPerfilConta} />
              <EditarCampo campo="bio" dados={dados} acao={salvarPerfilConta} />
            </div>
          </Secao>
          {indicacao ? (
            <Secao titulo="Convide e ganhe R$ 50" tom="destaque">
              <PainelIndicacaoConta dados={indicacao} />
            </Secao>
          ) : null}
        </div>
        <Secao titulo="Aparência" descricao="Claro, escuro ou seguir o aparelho. Vale só neste navegador.">
          <SeletorTema inicial={tema} />
        </Secao>
      </div>
    </Pagina>
  );
}
