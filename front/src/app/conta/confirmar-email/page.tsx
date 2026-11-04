import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, classeBotao } from '@/components/ui/blocos';
import { ConfirmarEmail } from '@/features/conta/confirmar-email';

export const metadata = { title: 'Confirmar e-mail' };

/** Destino do link enviado ao e-mail novo. Precisa estar logado na conta que pediu a troca (o layout de /conta pede o login). */
export default async function PaginaConfirmarEmail({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <Pagina titulo="Confirmar novo e-mail">
      <Secao titulo="Quase lá">
        {token ? (
          <ConfirmarEmail token={token} />
        ) : (
          <>
            <p className="text-sm">Este link está incompleto. Peça a troca de e-mail de novo.</p>
            <Link href="/conta/seguranca" className={`${classeBotao} self-start`}>Ir para Segurança</Link>
          </>
        )}
      </Secao>
    </Pagina>
  );
}
