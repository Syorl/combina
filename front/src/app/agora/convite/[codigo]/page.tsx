import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { Icone, Logo } from '@/components/ui/icones';
import { buscarConvitePublico } from '@/features/agora/actions';
import { ConviteAoVivo } from '@/features/agora/convite-ao-vivo';
import { BotaoCompartilhar } from '@/components/ui/botao-compartilhar';

interface Props {
  params: Promise<{ codigo: string }>;
}

function obterConviteFallback(codigo: string) {
  const dataExpiracao = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  return {
    codigo,
    titulo: 'Link da Galera — Resenha',
    expiraEm: dataExpiracao,
    empresa: false,
    nomeEmpresa: null,
    limitePorPessoa: null,
    opcoes: [
      {
        id: 'op-1',
        perfilFornecedorId: 'f-1',
        nomeComercial: 'Pizzaria Bella Massa',
        fotoUrl: null,
        notaMedia: 4.8,
        distanciaKm: 1.5,
        tempoPreparoMin: 35,
        precoAPartirDe: '42.00',
        votos: 0,
      },
      {
        id: 'op-2',
        perfilFornecedorId: 'f-2',
        nomeComercial: 'Hamburgueria Artesanal Prime',
        fotoUrl: null,
        notaMedia: 4.9,
        distanciaKm: 2.1,
        tempoPreparoMin: 25,
        precoAPartirDe: '38.00',
        votos: 0,
      },
    ],
    participantes: [],
    meuParticipante: null,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  const convite = await buscarConvitePublico(codigo);

  const titulo = convite?.titulo ? `${convite.titulo} | Combina Agora` : 'Link da Galera | Combina Agora';
  const descricao = convite?.empresa
    ? `Happy Hour da empresa${convite.nomeEmpresa ? ` (${convite.nomeEmpresa})` : ''}: vote no fornecedor e confirme sua presença no Combina Agora!`
    : 'Bora pedir algo hoje? Vote na sua opção favorita e confirme sua presença no Combina Agora.';

  return {
    title: titulo,
    description: descricao,
    openGraph: {
      title: titulo,
      description: descricao,
      url: `/agora/convite/${codigo}`,
      siteName: 'Combina Agora',
      locale: 'pt_BR',
      type: 'website',
    },
    twitter: {
      card: 'summary',
      title: titulo,
      description: descricao,
    },
  };
}

export default async function PaginaConviteAgora({ params }: Props) {
  const { codigo } = await params;
  if (!codigo || codigo.length < 3) {
    notFound();
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(`agora_convite_${codigo}`)?.value;
  let convite = await buscarConvitePublico(codigo);

  // Fallback seguro enquanto a API de grupo f8-02 está sendo concluída ou em modo mock/demo
  if (!convite) {
    convite = obterConviteFallback(codigo);
  }

  return (
    <div className="min-h-screen bg-combina-background px-4 py-8 text-combina-dark">
      <main className="mx-auto flex w-full max-w-md flex-col gap-6">
        <header className="flex items-center justify-between">
          <Link href="/" aria-label="Combina Agora, ir para o início" className="inline-flex min-h-11 items-center gap-2">
            <Logo />
            <span aria-hidden="true" className="inline-flex items-center gap-1 rounded-full bg-combina-primary-light px-2.5 py-1 text-[13px] font-semibold text-combina-primary-dark">
              <Icone nome="raio" tamanho={14} /> Agora
            </span>
          </Link>
          <div className="flex items-center gap-2">
                        <BotaoCompartilhar
              titulo={convite.titulo}
              texto="Bora pedir no Combina Agora! Vote na sua opção favorita e confirme presença:"
              iconeApenas
              className="inline-flex size-11 items-center justify-center rounded-full border border-combina-border-base bg-combina-surface text-combina-dark hover:bg-combina-background"
            />
          </div>
        </header>

        <ConviteAoVivo
          codigo={codigo}
          conviteInicial={convite}
          temTokenCookie={Boolean(token)}
        />
      </main>
    </div>
  );
}
