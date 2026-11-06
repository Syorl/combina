import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { chamarApi } from '@/lib/api';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ codigo: string }> },
) {
  const { codigo } = await params;
  const cookieStore = await cookies();
  const token = cookieStore.get(`agora_convite_${codigo}`)?.value;

  if (!token) {
    return NextResponse.json(
      { erro: 'Participante não autenticado.' },
      { status: 401 },
    );
  }

  try {
    const corpo = await request.json();
    const opcao = typeof corpo?.opcao === 'string' ? corpo.opcao : '';

    if (!opcao) {
      return NextResponse.json({ erro: 'Opção não informada.' }, { status: 400 });
    }

    const r = await chamarApi(`/agora/convite/${codigo}/voto`, {
      metodo: 'POST',
      corpo: { opcao },
      headers: { 'X-Participante': token },
    });

    if (!r.ok) {
      return NextResponse.json({ erro: r.erro ?? 'Erro ao votar.' }, { status: r.status || 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ erro: 'Requisição inválida.' }, { status: 400 });
  }
}
