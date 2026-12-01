import { ImageResponse } from 'next/og';
import { chamarApi } from '@/lib/api';
import type { ConvitePublico } from '@/types/dominio';

export const runtime = 'nodejs';
export const alt = 'Convite do Evento | Combina';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const CODIGO = /^[A-Za-z0-9_-]{8,16}$/;

function formatarDataCurta(iso?: string | null): string | null {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return null;
  }
}

/** Cartão Open Graph do convite público do evento (f9-01). Sem dados pessoais de convidados. */
export default async function Image({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  let convite: ConvitePublico | null = null;
  if (CODIGO.test(codigo)) {
    try {
      const res = await chamarApi<ConvitePublico>(`/publico/convites/${codigo}`);
      if (res.ok && res.dados) convite = res.dados;
    } catch {
      convite = null;
    }
  }

  const titulo = convite?.nome ?? 'Você recebeu um convite';
  const tipo = convite?.tipoEvento ?? 'Convite Especial';
  const data = formatarDataCurta(convite?.data);
  const local = [convite?.bairro, convite?.cidade ? `${convite.cidade}${convite.uf ? ` - ${convite.uf}` : ''}` : null]
    .filter(Boolean)
    .join(', ');
  const detalhe = [data, convite?.horarioInicio, local].filter(Boolean).join(' • ') || 'Abra o link para ver os detalhes do evento';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0F172A',
          color: '#F8FAFC',
          padding: '60px 80px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: '#EC5922',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                fontWeight: 900,
                fontSize: '24px',
              }}
            >
              C
            </div>
            <span style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.5px' }}>Combina</span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#1E293B',
              padding: '8px 20px',
              borderRadius: '9999px',
              border: '1px solid #334155',
              fontSize: '18px',
              color: '#FBBF24',
              fontWeight: 600,
            }}
          >
            Convite digital
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              fontSize: '22px',
              color: '#EC5922',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '1px',
            }}
          >
            {tipo}
          </div>
          <div
            style={{
              fontSize: '56px',
              fontWeight: 900,
              lineHeight: 1.15,
              color: '#FFFFFF',
              letterSpacing: '-1px',
            }}
          >
            {titulo}
          </div>
          <div style={{ fontSize: '26px', color: '#94A3B8' }}>
            {detalhe}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid #334155',
            paddingTop: '24px',
          }}
        >
          <span style={{ fontSize: '20px', color: '#64748B' }}>
            Confirme sua presença no Combina
          </span>
          <span style={{ fontSize: '22px', color: '#EC5922', fontWeight: 700 }}>
            combina.com.br
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
