import { Cabecalho } from '@/components/layout/pagina';
import { ShellConversas } from '@/features/conversas/shell';
import { exigirUsuario } from '@/lib/servidor';

/** Duas colunas no computador (lista + conversa); no celular a lista e a conversa alternam em tela cheia. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  return (
    <div data-perfil={usuario.perfil.toLowerCase()} className="min-h-dvh">
      <Cabecalho usuario={usuario} />
      <ShellConversas>{children}</ShellConversas>
    </div>
  );
}
