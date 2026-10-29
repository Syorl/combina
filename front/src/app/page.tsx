import Link from 'next/link';
import { Cartao } from '@/components/ui/campos';

const botao = 'rounded-md px-4 py-2 text-center font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

export default function Inicio() {
  return (
    <Cartao titulo="Plataforma de Eventos">
      <p>Organize seu evento e encontre fornecedores em um só lugar.</p>
      <Link href="/auth/login" className={`${botao} bg-indigo-700 text-white`}>Entrar</Link>
      <Link href="/auth/cadastro" className={`${botao} border border-indigo-700 text-indigo-700`}>Criar conta</Link>
    </Cartao>
  );
}
