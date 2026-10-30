import Link from 'next/link';
import { Cartao } from '@/components/ui/campos';
import { FormRedefinirSenha } from '@/features/auth/formularios';

export default async function RedefinirSenha({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <Cartao titulo="Redefinir senha">
      {token ? (
        <FormRedefinirSenha token={token} />
      ) : (
        <p>
          Link inválido. <Link href="/auth/esqueci-senha" className="text-combina-primary-dark underline">Peça um novo</Link>.
        </p>
      )}
    </Cartao>
  );
}
