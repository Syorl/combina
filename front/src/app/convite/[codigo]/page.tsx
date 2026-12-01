import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import QRCode from 'qrcode';
import { Icone } from '@/components/ui/icones';
import { BotaoCompartilhar } from '@/components/ui/botao-compartilhar';
import { responderConvite } from '@/features/convidados/actions';
import { BotaoCalendario, FormRsvp } from '@/features/convidados/convite-publico';
import { chamarApi } from '@/lib/api';
import { SITE_URL } from '@/lib/site';
import type { ConviteDoConvidado, ConvitePublico } from '@/types/dominio';

interface Props {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
}

const CODIGO = /^[A-Za-z0-9_-]{8,16}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

const carregarPublico = cache(async (codigo: string) => {
  if (!CODIGO.test(codigo)) return null;
  const r = await chamarApi<ConvitePublico>(`/publico/convites/${codigo}`);
  return r.ok ? r.dados : null;
});

const carregarConvidado = cache(async (codigo: string, token: string) => {
  const r = await chamarApi<ConviteDoConvidado>(`/publico/convites/${codigo}/acesso`, { metodo: 'POST', corpo: { token } });
  return r.ok ? r.dados : null;
});

const dataLonga = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));

function onde(c: ConvitePublico): string | null {
  const cidade = c.cidade ? `${c.cidade}${c.uf ? ` - ${c.uf}` : ''}` : null;
  return [c.bairro, cidade].filter(Boolean).join(', ') || null;
}

function horario(c: ConvitePublico): string | null {
  if (!c.horarioInicio) return null;
  return c.horarioFim ? `${c.horarioInicio} às ${c.horarioFim}` : c.horarioInicio;
}

/** Open Graph para o WhatsApp: nome do evento, data, horário, bairro e mensagem. Nada do convidado. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  const c = await carregarPublico(codigo);
  if (!c) return { title: 'Convite', robots: { index: false, follow: false } };
  const partes = [c.data ? dataLonga(c.data) : null, horario(c), c.bairro].filter(Boolean).join(' · ');
  const descricao = [partes, c.mensagem].filter(Boolean).join(' — ').slice(0, 300) || 'Você recebeu um convite.';
  return {
    title: `Convite: ${c.nome}`,
    description: descricao,
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
    openGraph: {
      type: 'website',
      locale: 'pt_BR',
      siteName: 'Combina',
      title: `Você foi convidado: ${c.nome}`,
      description: descricao,
      url: `/convite/${c.codigo}`,
      images: [{ url: `/convite/${c.codigo}/opengraph-image`, width: 1200, height: 630, alt: `Convite: ${c.nome}` }],
    },
  };
}

/** Convite digital. Sem `?t=` mostra só o convite; com o token do convidado, permite responder. */
export default async function Convite({ params, searchParams }: Props) {
  const { codigo } = await params;
  const publico = await carregarPublico(codigo);
  if (!publico) notFound();
  const bruto = (await searchParams).t;
  const token = typeof bruto === 'string' && TOKEN.test(bruto) ? bruto : null;
  const convite = token ? await carregarConvidado(codigo, token) : null;
  const dados: ConvitePublico = convite ?? publico;
  const confirmado = convite?.convidado.resposta === 'CONFIRMADO';
  const linkProprio = token ? `${SITE_URL}/convite/${codigo}?t=${token}` : null;
  const qr = confirmado && linkProprio ? await QRCode.toString(linkProprio, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) : null;
  const quando = horario(dados);
  const local = onde(dados);

  return (
    <main className="min-h-dvh bg-[radial-gradient(120%_70%_at_50%_0%,var(--color-combina-primary-light),var(--color-combina-background)_70%)] px-4 py-8 md:py-14">
      <div className="mx-auto flex w-full max-w-[560px] flex-col gap-5">
        <p className="text-center text-sm font-bold uppercase tracking-[0.18em] text-combina-primary-dark">{dados.tipoEvento ?? 'Convite'}</p>

        <article className="flex flex-col gap-6 overflow-hidden rounded-[32px] bg-combina-surface p-6 shadow-card md:p-9">
          <header className="flex flex-col gap-3 text-center">
            {convite ? <p className="text-[15px] text-combina-text-subtle">Olá, <span className="font-bold text-combina-dark">{convite.convidado.nome}</span>. Você está convidado para</p> : <p className="text-[15px] text-combina-text-subtle">Você está convidado para</p>}
            <h1 className="text-balance text-[32px] font-extrabold leading-[38px] tracking-[-1px] text-combina-dark md:text-[44px] md:leading-[50px]">{dados.nome}</h1>
          </header>

          {dados.cancelado ? (
            <p role="alert" className="rounded-2xl bg-combina-danger-bg px-4 py-3 text-center font-bold text-combina-danger-text">Este evento foi cancelado.</p>
          ) : null}

          <dl className="grid gap-3 rounded-[24px] bg-combina-background p-5 sm:grid-cols-2">
            {dados.data ? (
              <div className="flex items-start gap-3">
                <Icone nome="calendario" tamanho={20} />
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-combina-text-muted">Data</dt><dd className="font-bold first-letter:uppercase">{dataLonga(dados.data)}</dd></div>
              </div>
            ) : null}
            {quando ? (
              <div className="flex items-start gap-3">
                <Icone nome="sino" tamanho={20} />
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-combina-text-muted">Horário</dt><dd className="font-bold">{quando}</dd></div>
              </div>
            ) : null}
            {local ? (
              <div className="flex items-start gap-3 sm:col-span-2">
                <Icone nome="pino" tamanho={20} />
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-combina-text-muted">{confirmado && dados.endereco ? 'Endereço' : 'Bairro'}</dt>
                  <dd className="font-bold">{confirmado && dados.endereco ? `${dados.endereco} · ${local}` : local}</dd>
                  {!confirmado ? <dd className="text-sm text-combina-text-muted">O endereço completo aparece depois que você confirmar.</dd> : null}
                </div>
              </div>
            ) : null}
          </dl>

          {dados.mensagem ? (
            <blockquote className="whitespace-pre-line border-l-4 border-combina-primary pl-4 text-[17px] leading-7 text-combina-dark">{dados.mensagem}</blockquote>
          ) : null}

          {convite ? (
            <section aria-label="Sua resposta" className="flex flex-col gap-4 border-t border-combina-border-light pt-6">
              {convite.convidado.checkinEm ? (
                <p className="flex items-center gap-2 rounded-2xl bg-combina-success-bg px-4 py-3 font-bold text-combina-success-text"><Icone nome="check" tamanho={18} /> Check-in feito. Bom evento!</p>
              ) : null}
              {convite.podeResponder ? (
                <FormRsvp acao={responderConvite.bind(null, codigo, token!)} convidado={convite.convidado} />
              ) : (
                <p className="text-center text-combina-text-subtle">As respostas para este convite estão encerradas.</p>
              )}
              {qr ? (
                <div className="flex flex-col items-center gap-3 rounded-[24px] bg-combina-background p-5 text-center">
                  <p className="font-bold">Seu QR para a entrada</p>
                  {/* SVG gerado pela biblioteca `qrcode` a partir do nosso próprio link: não há HTML vindo do usuário. */}
                  <div className="w-52 rounded-2xl bg-white p-3" role="img" aria-label="QR do seu convite" dangerouslySetInnerHTML={{ __html: qr }} />
                  <p className="max-w-[36ch] text-sm text-combina-text-muted">Mostre este código na chegada. Ele é só seu: não compartilhe este link.</p>
                </div>
              ) : null}
              {!dados.cancelado && linkProprio ? <BotaoCalendario convite={convite} link={linkProprio} /> : null}
            </section>
          ) : token ? (
            <p role="alert" className="rounded-2xl bg-combina-warning-bg px-4 py-3 text-center text-combina-warning-text">Este link não é mais válido. Peça um novo link a quem convidou você.</p>
          ) : (
            <p className="text-center text-sm text-combina-text-muted">Para responder, use o link individual que o organizador mandou para você.</p>
          )}
        </article>

        <div className="flex justify-center">
          <BotaoCompartilhar
            url={`${SITE_URL}/convite/${codigo}`}
            titulo={`Convite: ${dados.nome}`}
            texto={`Confira o convite de ${dados.nome} no Combina!`}
          />
        </div>

        <p className="text-center text-xs text-combina-text-muted">
          Convite feito com o <Link href="/" className="font-bold text-combina-primary-dark underline underline-offset-2">Combina</Link>
        </p>
      </div>
    </main>
  );
}
