'use client';

import { Icone } from '@/components/ui/icones';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { toast } from '@/components/ui/toasts';

const MAX = 2 * 1024 * 1024;

/** Troca ou remove a foto de perfil. Valida tipo e tamanho antes de enviar; o servidor revalida tudo (bytes, EXIF, tamanho). */
export function FotoPerfil({ nome, fotoUrl }: { nome: string; fotoUrl: string | null }) {
  const router = useRouter();
  const campo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(arquivo: File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) return toast('Escolha uma imagem JPG, PNG ou WebP.', { tipo: 'erro' });
    if (arquivo.size > MAX) return toast('A foto deve ter no máximo 2 MB. Escolha uma menor.', { tipo: 'erro' });
    setEnviando(true);
    const dados = new FormData();
    dados.set('arquivo', arquivo);
    try {
      const r = await fetch('/bff/foto-perfil', { method: 'POST', body: dados });
      const corpo = (await r.json().catch(() => ({}))) as { erro?: string };
      if (r.ok) {
        toast('Foto atualizada.', { acao: { rotulo: 'Remover', aoClicar: () => void remover(false) } });
        router.refresh();
      } else toast(corpo.erro ?? 'Não foi possível enviar a foto.', { tipo: 'erro' });
    } catch {
      toast('Sem conexão com o servidor. Tente de novo.', { tipo: 'erro' });
    } finally {
      setEnviando(false);
      if (campo.current) campo.current.value = '';
    }
  }

  async function remover(avisar = true) {
    const r = await fetch('/bff/foto-perfil', { method: 'DELETE' }).catch(() => null);
    if (r?.ok) {
      if (avisar) toast('Foto removida.');
      router.refresh();
    } else toast('Não foi possível remover a foto.', { tipo: 'erro' });
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar nome={nome} fotoUrl={fotoUrl} tamanho="size-20" />
      <div className="flex flex-wrap gap-2">
        <input ref={campo} id="foto-perfil" type="file" aria-label="Escolher foto de perfil" tabIndex={-1} accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && void enviar(e.target.files[0])} />
        <button type="button" onClick={() => campo.current?.click()} disabled={enviando} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-combina-primary px-6 font-bold text-white hover:bg-combina-primary-hover disabled:opacity-60">
          {enviando ? 'Enviando...' : <><Icone nome="camera" tamanho={16} /> {fotoUrl ? 'Trocar foto' : 'Adicionar foto'}</>}
        </button>
        {fotoUrl ? (
          <button type="button" onClick={() => void remover()} className="inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-combina-border-focus bg-white px-5 font-bold">
            <Icone nome="lixeira" tamanho={16} /> Remover
          </button>
        ) : null}
        <p className="basis-full text-xs text-combina-text-muted">JPG, PNG ou WebP, até 2 MB. Recortamos em quadrado e removemos dados escondidos da foto (como a localização).</p>
      </div>
    </div>
  );
}
