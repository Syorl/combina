import Link from 'next/link';
import { cookies } from 'next/headers';
import { SeletorTema } from '@/components/ui/seletor-tema';
import { lerTema } from '@/lib/tema';
import { ATALHOS_CONTA, Pagina } from '@/components/layout/pagina';
import { Icone } from '@/components/ui/icones';
import { Secao } from '@/components/ui/blocos';
import { salvarPerfilConta } from '@/features/conta/acoes';
import { EditarCampo } from '@/features/conta/editar-campo';
import { FotoPerfil } from '@/features/conta/foto-perfil';
import { PainelIndicacaoConta } from '@/features/conta/painel-indicacao';
import { chamarApi } from '@/lib/api';
import { buscar, exigirUsuario } from '@/lib/servidor';
import type { PainelIndicacao } from '@/types/dominio';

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
  const [c, usuario, resIndicacao] = await Promise.all([
    buscar<Conta>('/conta'),
    exigirUsuario(),
    chamarApi<PainelIndicacao>('/conta/indicacao'),
  ]);
  const indicacao = resIndicacao.ok ? resIndicacao.dados : null;
  const atalhos = ATALHOS_CONTA[usuario.perfil];
  const dados = { nome: c.nome, telefone: c.telefone ?? '', bio: c.bio ?? '' };
  return (
    <Pagina titulo="Meu perfil">
      {atalhos.length > 0 ? (
        <nav aria-label="Atalhos" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {atalhos.map((a) => (
            <Link key={a.href} href={a.href} className="flex min-h-12 items-center gap-3 rounded-2xl bg-combina-surface px-4 py-3 text-sm font-bold shadow-card transition-shadow hover:shadow-marca">
              <Icone nome={a.icone} tamanho={18} className="text-combina-primary" /> {a.rotulo}
            </Link>
          ))}
        </nav>
      ) : null}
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
      {indicacao ? (
        <Secao titulo="Convide e ganhe R$ 50">
          <PainelIndicacaoConta dados={indicacao} />
        </Secao>
      ) : null}
    </Pagina>
  );
}
