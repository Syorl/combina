import { Cabecalho } from '@/components/layout/pagina';
import { exigirUsuario } from '@/lib/servidor';

/** Combina Agora do cliente (organizador). Rotas públicas do Agora (convite da galera) ficam fora deste grupo. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario('ORGANIZADOR');
  return (
    <div data-perfil="organizador" className="min-h-dvh">
      <Cabecalho usuario={usuario} />
      {children}
    </div>
  );
}
