import { ImageResponse } from 'next/og';
import { type NextRequest } from 'next/server';
import { buscarLoja } from '@/features/publico/dados';

export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return new Response('Não encontrado', { status: 404 });
  const { loja } = await buscarLoja(id);

  const nome = loja?.nomeComercial ?? 'Cardápio Combina Agora';
  const cidade = loja ? `${loja.cidade} - ${loja.uf}` : 'Brasil';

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
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '28px', fontWeight: 800, letterSpacing: '-0.5px' }}>
              <span>Combina</span>
              <span style={{ color: '#EC5922' }}>Agora</span>
            </div>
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
              color: '#34D399',
              fontWeight: 600,
            }}
          >
            Cardápio para entrega imediata
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              fontSize: '22px',
              color: '#34D399',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '1px',
            }}
          >
            Peça agora • Entrega expressa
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
          <div style={{ display: 'flex', fontSize: '26px', color: '#94A3B8' }}>
            {`${cidade} • Bebidas, gelo e petiscos para o seu evento`}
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
            Entregas em até 1 hora no seu endereço
          </span>
          <span style={{ fontSize: '22px', color: '#EC5922', fontWeight: 700 }}>
            combina.com.br/agora
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    },
  );
}
