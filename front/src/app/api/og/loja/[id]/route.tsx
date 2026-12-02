import { ImageResponse } from 'next/og';
import { type NextRequest } from 'next/server';
import { buscarLoja } from '@/features/publico/dados';
import { CATEGORIAS } from '@/lib/formatar';
import type { Categoria } from '@/types/dominio';

export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return new Response('Não encontrado', { status: 404 });
  const { loja } = await buscarLoja(id);

  const nome = loja?.nomeComercial ?? 'Fornecedor de Eventos';
  const cidade = loja ? `${loja.cidade} - ${loja.uf}` : 'Brasil';
  const categorias = (loja?.servicos ?? [])
    .map((s) => CATEGORIAS[s.categoria as Categoria] || s.categoria)
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 3)
    .join(' • ');

  const nota = loja?.notaMedia ? Number(loja.notaMedia).toFixed(1).replace('.', ',') : null;
  const totalAvaliacoes = loja?.totalAvaliacoes ?? 0;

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
              color: '#94A3B8',
              fontWeight: 600,
            }}
          >
            Fornecedor verificado
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {categorias ? (
            <div
              style={{
                fontSize: '22px',
                color: '#EC5922',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '1px',
              }}
            >
              {categorias}
            </div>
          ) : null}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span style={{ fontSize: '26px', color: '#94A3B8' }}>{cidade}</span>
            {nota ? (
              <span style={{ display: 'flex', fontSize: '26px', color: '#FBBF24', fontWeight: 700 }}>
                {`★ ${nota} (${totalAvaliacoes} avaliações)`}
              </span>
            ) : null}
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
            Encontre, compare e contrate com segurança no Combina
          </span>
          <span style={{ fontSize: '22px', color: '#EC5922', fontWeight: 700 }}>
            combina.com.br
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
