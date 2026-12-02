import { ImageResponse } from 'next/og';
import { chamarApi } from '@/lib/api';
import type { ConvitePublico } from '@/types/agora-grupo';

export const runtime = 'nodejs';
export const alt = 'Convite da Galera | Combina Agora';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  let convite: ConvitePublico | null = null;
  if (codigo && codigo.length >= 4) {
    try {
      const r = await chamarApi<ConvitePublico>(`/agora/convite/${encodeURIComponent(codigo)}`);
      convite = r.ok ? r.dados : null;
    } catch {
      convite = null;
    }
  }

  const titulo = convite?.titulo ?? 'Link da Galera';
  const subtitulo = convite?.empresa
    ? `Happy Hour ${convite.nomeEmpresa ? `da ${convite.nomeEmpresa}` : 'da empresa'}`
    : 'Bora pedir algo hoje?';
  const totalOpcoes = convite?.opcoes?.length ?? 2;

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
              color: '#38BDF8',
              fontWeight: 600,
            }}
          >
            Votação em tempo real
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              fontSize: '22px',
              color: '#38BDF8',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '1px',
            }}
          >
            {subtitulo}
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
          <div style={{ display: 'flex', fontSize: '26px', color: '#94A3B8' }}>
            {`Participe da escolha • ${totalOpcoes} opções disponíveis • Peça junto com a galera`}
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
            Abra o link para votar na sua comida favorita
          </span>
          <span style={{ fontSize: '22px', color: '#EC5922', fontWeight: 700 }}>
            combina.com.br/agora
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
