import Link from 'next/link';
import { cookies } from 'next/headers';
import { SeletorTema } from '@/components/ui/seletor-tema';
import { lerTema } from '@/lib/tema';
import { ATALHOS_CONTA, Pagina } from '@/components/layout/pagina';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { Secao } from '@/components/ui/blocos';
import { salvarPerfilConta } from '@/features/conta/acoes';
import { EditarCampo } from '@/features/conta/editar-campo';
import { FotoPerfil } from '@/features/conta/foto-perfil';
import { PainelIndicacaoConta } from '@/features/conta/painel-indicacao';
import { chamarApi } from '@/lib/api';
import { buscar, exigirUsuario } from '@/lib/servidor';
import type { PainelIndicacao } from '@/types/dominio';

export const metadata = { title: 'Minha conta' };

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
  const areas: Array<[string, string, string, NomeIcone]> = [
    ['/conta/seguranca', 'Segurança', 'Senha, e-mail de acesso e aparelhos conectados.', 'chave'],
    ['/conta/notificacoes', 'Notificações', 'O que chega por e-mail, push e no sino.', 'sino'],
    ['/conta/privacidade', 'Privacidade e dados', 'Baixar seus dados ou excluir a conta (LGPD).', 'escudo'],
    ['/conta/pagamentos', 'Pagamentos', 'Sinais, saldos e créditos recebidos.', 'carteira'],
  ];
  return (
    <Pagina titulo="Minha conta" descricao="Seu perfil, a segurança do acesso e as suas preferências, num lugar só.">
      <section aria-label="Seu perfil" className="relative flex flex-col gap-5 overflow-hidden rounded-[28px] bg-combina-surface p-5 shadow-card md:p-7">
        <svg aria-hidden="true" viewBox="0 0 200 120" className="pointer-events-none absolute -right-12 -top-8 w-56 opacity-50" fill="none">
          <circle cx="80" cy="60" r="46" fill="var(--color-combina-primary-light)" />
          <circle cx="122" cy="60" r="42" stroke="var(--color-combina-border-base)" strokeWidth="8" />
        </svg>
        <div className="relative flex min-w-0 flex-col gap-1 pr-24">
          <span className="text-sm font-semibold text-combina-primary-dark">{tipo}</span>
          <p className="truncate text-[24px] font-extrabold leading-8 tracking-[-0.6px] md:text-[28px]">{c.nome}</p>
          <p className="truncate text-sm text-combina-text-muted">{c.email}</p>
        </div>
        <div className="relative border-t border-combina-border-light pt-4">
          <FotoPerfil nome={c.nome} fotoUrl={c.fotoUrl} />
        </div>
      </section>

      <nav aria-label="Áreas da conta">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...areas, ...atalhos.map((a): [string, string, string, NomeIcone] => [a.href, a.rotulo, 'Atalho do seu perfil.', a.icone])].map(([href, rotulo, texto, icone]) => (
            <li key={href}>
              <Link href={href} className="group flex h-full items-start gap-3 rounded-[20px] bg-combina-surface p-4 shadow-card transition-shadow hover:shadow-marca">
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-combina-primary-light text-combina-primary-dark">
                  <Icone nome={icone} tamanho={20} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-extrabold group-hover:underline">{rotulo}</span>
                  <span className="text-sm leading-5 text-combina-text-muted">{texto}</span>
                </span>
                <Icone nome="seta" tamanho={16} className="mt-1 shrink-0 text-combina-text-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-5 md:gap-6">
          <Secao titulo="Seus dados" descricao="Toque em Editar para mudar um campo. O nome aparece para quem conversa com você.">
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
