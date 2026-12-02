import { Cabecalho } from '@/components/layout/pagina';
import { exigirUsuario } from '@/lib/servidor';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  return (
    <div data-perfil={usuario.perfil.toLowerCase()} className="min-h-dvh">
      <Cabecalho usuario={usuario} />
      {children}
    </div>
  );
}
