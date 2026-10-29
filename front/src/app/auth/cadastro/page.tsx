import { redirect } from 'next/navigation';
import { Cartao } from '@/components/ui/campos';
import { FormCadastro } from '@/features/auth/formularios';
import { obterUsuario } from '@/lib/sessao';

export default async function Cadastro() {
  if (await obterUsuario()) redirect('/painel');
  return (
    <Cartao titulo="Criar conta">
      <FormCadastro />
    </Cartao>
  );
}
