import { ImageResponse } from 'next/og';
import { chamarApi } from '@/lib/api';
import type { Evento } from '@/types/dominio';

export const runtime = 'nodejs';
export const alt = 'Convite do Evento | Combina';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let evento: Evento | null = null;
  try {
    const res = await chamarApi<Evento>(`/eventos/${id}`);
    if (res.ok && res.dados) evento = res.dados;
  } catch {
    evento = null;
  }

  const nome = evento?.nome ?? 'Evento Especial';
  const tipo = 'Evento no Combina';
  const cidade = evento?.cidade ? `${evento.cidade} - ${evento.uf}` : 'Combina Eventos';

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
            <span style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.5px' }}>Combina Eventos</span>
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
              color: '#A855F7',
              fontWeight: 600,
            }}
          >
            {tipo}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              fontSize: '22px',
              color: '#A855F7',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '1px',
            }}
          >
            Você está convidado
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
            {nome}
          </div>
          <div style={{ fontSize: '26px', color: '#94A3B8' }}>
            📍 {cidade}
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
            Organize e celebre momentos inesquecíveis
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
