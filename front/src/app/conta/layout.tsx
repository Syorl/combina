import { Cabecalho } from '@/components/layout/pagina';
import { SubnavConta } from '@/features/conta/subnav';
import { exigirUsuario } from '@/lib/servidor';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  return (
    <div data-perfil={usuario.perfil.toLowerCase()} className="min-h-dvh">
      <Cabecalho usuario={usuario} />
      <SubnavConta />
      {children}
    </div>
  );
}
