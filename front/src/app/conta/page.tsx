import { Pagina } from '@/components/layout/pagina';
import { Secao } from '@/components/ui/blocos';
import { salvarPerfilConta } from '@/features/conta/acoes';
import { FormPerfilConta } from '@/features/conta/form-perfil';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Meu perfil' };

interface Conta {
  id: string;
  nome: string;
  email: string;
  perfil: string;
  telefone: string | null;
  bio: string | null;
  fotoUrl: string | null;
}

export default async function Perfil() {
  const c = await buscar<Conta>('/conta');
  return (
    <Pagina titulo="Meu perfil">
      <Secao titulo="Seus dados">
        <FormPerfilConta acao={salvarPerfilConta} inicial={{ nome: c.nome, email: c.email, telefone: c.telefone ?? '', bio: c.bio ?? '', fotoUrl: c.fotoUrl }} />
      </Secao>
    </Pagina>
  );
}
