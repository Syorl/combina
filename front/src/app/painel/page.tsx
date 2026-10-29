import { redirect } from 'next/navigation';
import { Cartao } from '@/components/ui/campos';
import { sair } from '@/features/auth/actions';
import { obterUsuario } from '@/lib/sessao';

const ROTULOS = { ORGANIZADOR: 'Organizador', FORNECEDOR: 'Fornecedor', ADMIN: 'Administrador' } as const;

export default async function Painel() {
  const usuario = await obterUsuario();
  if (!usuario) redirect('/auth/login');
  return (
    <Cartao titulo="Painel">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="font-medium">Nome</dt>
        <dd>{usuario.nome}</dd>
        <dt className="font-medium">E-mail</dt>
        <dd className="break-all">{usuario.email}</dd>
        <dt className="font-medium">Perfil</dt>
        <dd>{ROTULOS[usuario.perfil]}</dd>
      </dl>
      <form action={sair}>
        <button type="submit" className="rounded-md border border-slate-500 px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
          Sair
        </button>
      </form>
    </Cartao>
  );
}
