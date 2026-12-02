import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { chamarApi } from '@/lib/api';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ codigo: string }> },
) {
  const { codigo } = await params;
  // Código do convite: 128 bits em hexadecimal; qualquer outra coisa não chega à API nem vira nome de cookie.
  if (!/^[0-9a-f]{32}$/.test(codigo)) return NextResponse.json({ erro: 'Convite não encontrado.' }, { status: 404 });
  try {
    const corpo = await request.json();
    const apelido = typeof corpo?.apelido === 'string' ? corpo.apelido.trim() : '';

    if (!apelido || apelido.length < 2 || apelido.length > 40) {
      return NextResponse.json(
        { erro: 'O apelido deve ter entre 2 e 40 caracteres.' },
        { status: 400 },
      );
    }

    const r = await chamarApi<{ tokenParticipante: string; participante?: unknown }>(
      `/agora/convite/${codigo}/entrar`,
      {
        metodo: 'POST',
        corpo: { apelido },
      },
    );

    if (!r.ok || !r.dados?.tokenParticipante) {
      return NextResponse.json(
        { erro: r.erro ?? 'Não foi possível entrar no grupo.' },
        { status: r.status || 400 },
      );
    }

    const resposta = NextResponse.json({ ok: true, participante: r.dados.participante });
    const cookieStore = await cookies();
    cookieStore.set(`agora_convite_${codigo}`, r.dados.tokenParticipante, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SEGURO !== 'false',
      path: '/',
      maxAge: 48 * 3600,
    });

    return resposta;
  } catch {
    return NextResponse.json({ erro: 'Requisição inválida.' }, { status: 400 });
  }
}
