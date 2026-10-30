import Link from 'next/link';
import { sair } from '@/features/auth/actions';
import { chamarApi } from '@/lib/api';
import type { Usuario } from '@/types/auth';

interface ItemMenu {
  href: string;
  rotulo: string;
}

const MENUS: Record<Usuario['perfil'], ItemMenu[]> = {
  ORGANIZADOR: [
    { href: '/organizador/eventos', rotulo: 'Eventos' },
    { href: '/organizador/marketplace', rotulo: 'Fornecedores' },
    { href: '/organizador/contratacoes', rotulo: 'Contratações' },
  ],
  FORNECEDOR: [
    { href: '/fornecedor/perfil', rotulo: 'Meu perfil' },
    { href: '/fornecedor/servicos', rotulo: 'Serviços' },
    { href: '/fornecedor/solicitacoes', rotulo: 'Solicitações' },
    { href: '/fornecedor/contratacoes', rotulo: 'Contratações' },
  ],
  ADMIN: [
    { href: '/admin/fornecedores', rotulo: 'Fornecedores' },
    { href: '/admin/denuncias', rotulo: 'Denúncias' },
    { href: '/admin/usuarios', rotulo: 'Usuários' },
    { href: '/admin/auditoria', rotulo: 'Auditoria' },
  ],
};

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

export async function Cabecalho({ usuario }: { usuario: Usuario }) {
  // Falha no contador não deve derrubar a página: cai para 0.
  const contagem = await chamarApi<{ naoLidas: number }>('/notificacoes/contagem');
  const naoLidas = contagem.ok ? (contagem.dados?.naoLidas ?? 0) : 0;
  return (
    <header className="border-b border-slate-300 bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/painel" className={`font-semibold text-indigo-800 ${foco}`}>
          Plataforma de Eventos
        </Link>
        <nav aria-label="Principal" className="flex flex-wrap gap-x-4 gap-y-1">
          {MENUS[usuario.perfil].map((item) => (
            <Link key={item.href} href={item.href} className={`text-sm text-slate-800 underline-offset-4 hover:underline ${foco}`}>
              {item.rotulo}
            </Link>
          ))}
          <Link href="/notificacoes" className={`text-sm text-slate-800 underline-offset-4 hover:underline ${foco}`}>
            Notificações
            {naoLidas > 0 ? (
              <span className="ml-1 rounded-full bg-red-700 px-1.5 py-0.5 text-xs font-semibold text-white">
                {naoLidas > 99 ? '99+' : naoLidas}
                <span className="sr-only"> não lidas</span>
              </span>
            ) : null}
          </Link>
        </nav>
        <Link href="/conta/senha" className={`ml-auto text-sm text-slate-800 underline-offset-4 hover:underline ${foco}`}>
          Alterar senha
        </Link>
        <form action={sair}>
          <button type="submit" className={`text-sm text-slate-700 underline ${foco}`}>
            Sair ({usuario.nome})
          </button>
        </form>
      </div>
    </header>
  );
}

export function Pagina({ titulo, children, acoes }: { titulo: string; children: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">{titulo}</h1>
        {acoes}
      </div>
      {children}
    </main>
  );
}

export { MENUS };
