import { redirect } from 'next/navigation';
import { Cartao } from '@/components/ui/campos';
import { FormLogin } from '@/features/auth/formularios';
import { obterUsuario } from '@/lib/sessao';

export default async function Login({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  if (await obterUsuario()) redirect('/painel');
  const { aviso } = await searchParams;
  return (
    <Cartao titulo="Entrar">
      <FormLogin
        aviso={
          aviso === 'senha-redefinida'
            ? 'Senha redefinida. Entre com a nova senha.'
            : aviso === 'sessao-expirada'
              ? 'Sua sessão expirou. Entre novamente.'
              : aviso === 'conta-excluida'
                ? 'Conta excluída. Seus dados pessoais foram anonimizados.'
              : undefined
        }
      />
    </Cartao>
  );
}
