import Link from 'next/link';
import { cookies } from 'next/headers';
import { SeletorTema } from '@/components/ui/seletor-tema';
import { lerTema } from '@/lib/tema';
import { Pagina } from '@/components/layout/pagina';
import { Secao } from '@/components/ui/blocos';
import { salvarPerfilConta } from '@/features/conta/acoes';
import { EditarCampo } from '@/features/conta/editar-campo';
import { FotoPerfil } from '@/features/conta/foto-perfil';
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
  const tema = lerTema((await cookies()).get('tema')?.value);
  const c = await buscar<Conta>('/conta');
  const dados = { nome: c.nome, telefone: c.telefone ?? '', bio: c.bio ?? '' };
  return (
    <Pagina titulo="Meu perfil">
      <Secao titulo="Aparência">
        <p className="text-sm text-combina-text-muted">Escolha entre claro, escuro ou seguir o seu aparelho. Vale só neste navegador.</p>
        <SeletorTema inicial={tema} />
      </Secao>
      <Secao titulo="Foto">
        <FotoPerfil nome={c.nome} fotoUrl={c.fotoUrl} />
      </Secao>
      <Secao titulo="Seus dados">
        <div>
          <EditarCampo campo="nome" dados={dados} acao={salvarPerfilConta} />
          <div className="border-b border-combina-border-light py-3">
            <p className="text-sm font-semibold text-combina-text-muted">E-mail</p>
            <p className="break-words font-bold">{c.email}</p>
            <p className="text-[13px] text-combina-text-muted">É o seu acesso. Para trocar, use a página de <Link href="/conta/seguranca" className="font-semibold underline">Segurança</Link>.</p>
          </div>
          <EditarCampo campo="telefone" dados={dados} acao={salvarPerfilConta} />
          <EditarCampo campo="bio" dados={dados} acao={salvarPerfilConta} />
        </div>
      </Secao>
    </Pagina>
  );
}
