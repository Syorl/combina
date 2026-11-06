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
    const resposta = corpo?.resposta;
    const preferencia = typeof corpo?.preferencia === 'string' ? corpo.preferencia.trim().slice(0, 80) : undefined;

    if (resposta !== 'VOU' && resposta !== 'TALVEZ' && resposta !== 'NAO_VOU') {
      return NextResponse.json({ erro: 'Resposta de presença inválida.' }, { status: 400 });
    }

    const r = await chamarApi(`/agora/convite/${codigo}/presenca`, {
      metodo: 'POST',
      corpo: { resposta, preferencia },
      headers: { 'X-Participante': token },
    });

    if (!r.ok) {
      return NextResponse.json({ erro: r.erro ?? 'Erro ao marcar presença.' }, { status: r.status || 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ erro: 'Requisição inválida.' }, { status: 400 });
  }
}
