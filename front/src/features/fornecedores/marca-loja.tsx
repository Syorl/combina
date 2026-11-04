'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Icone } from '@/components/ui/icones';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { toast } from '@/components/ui/toasts';

const MAX = 5 * 1024 * 1024;
type Tipo = 'logo' | 'capa';

/** Um seletor de imagem da loja (logo ou capa): valida tipo e tamanho antes de enviar; o servidor revalida tudo e remove EXIF. */
function Seletor({ tipo, url, categoria }: { tipo: Tipo; url: string | null | undefined; categoria?: string | null }) {
  const router = useRouter();
  const campo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const rotulo = tipo === 'logo' ? 'Logo' : 'Capa';

  async function enviar(arquivo: File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) return toast('Escolha uma imagem JPG, PNG ou WebP.', { tipo: 'erro' });
    if (arquivo.size > MAX) return toast('A imagem deve ter no máximo 5 MB. Escolha uma menor.', { tipo: 'erro' });
    setEnviando(true);
    const dados = new FormData();
    dados.set('arquivo', arquivo);
    try {
      const r = await fetch(`/bff/marca/${tipo}`, { method: 'POST', body: dados });
      const corpo = (await r.json().catch(() => ({}))) as { erro?: string };
      if (r.ok) {
        toast(`${rotulo} atualizada.`, { acao: { rotulo: 'Remover', aoClicar: () => void remover(false) } });
        router.refresh();
      } else toast(corpo.erro ?? 'Não foi possível enviar a imagem.', { tipo: 'erro' });
    } catch {
      toast('Sem conexão com o servidor. Tente de novo.', { tipo: 'erro' });
    } finally {
      setEnviando(false);
      if (campo.current) campo.current.value = '';
    }
  }

  async function remover(avisar = true) {
    const r = await fetch(`/bff/marca/${tipo}`, { method: 'DELETE' }).catch(() => null);
    if (r?.ok) {
      if (avisar) toast(`${rotulo} removida.`);
      router.refresh();
    } else toast('Não foi possível remover a imagem.', { tipo: 'erro' });
  }

  const id = `marca-${tipo}`;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-extrabold">{rotulo}</h3>
      {tipo === 'logo' ? (
        <LogoFornecedor logoUrl={url} categoria={categoria} tamanho="size-24" />
      ) : (
        <div className="aspect-[3/1] w-full overflow-hidden rounded-2xl bg-combina-primary-light">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada pela API
            <img src={url} alt="Capa da sua loja" width={1920} height={640} className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center px-4 text-center text-sm text-combina-text-muted">Sem capa: a loja mostra uma foto do portfólio ou a ilustração da categoria.</div>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <input ref={campo} id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`Escolher ${rotulo.toLowerCase()}`} onChange={(e) => e.target.files?.[0] && void enviar(e.target.files[0])} />
        <button type="button" onClick={() => campo.current?.click()} disabled={enviando} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-combina-primary px-6 font-bold text-white hover:bg-combina-primary-hover disabled:opacity-60">
          {enviando ? 'Enviando...' : <><Icone nome="camera" tamanho={16} /> {url ? `Trocar ${rotulo.toLowerCase()}` : `Adicionar ${rotulo.toLowerCase()}`}</>}
        </button>
        {url ? (
          <button type="button" onClick={() => void remover()} className="inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-combina-border-focus bg-white px-5 font-bold">
            <Icone nome="lixeira" tamanho={16} /> Remover
          </button>
        ) : null}
      </div>
      <p className="text-xs text-combina-text-muted">
        {tipo === 'logo' ? 'JPG, PNG ou WebP, até 5 MB. Recortamos em quadrado (512 px).' : 'JPG, PNG ou WebP, até 5 MB. Recortamos em 1920×640 (faixa larga); deixe o assunto no centro.'} Removemos dados escondidos (como a localização).
      </p>
    </div>
  );
}

export function MarcaLoja({ logoUrl, capaUrl, categoria }: { logoUrl?: string | null; capaUrl?: string | null; categoria?: string | null }) {
  return (
    <div className="grid gap-6 md:grid-cols-[auto_1fr]">
      <Seletor tipo="logo" url={logoUrl} categoria={categoria} />
      <Seletor tipo="capa" url={capaUrl} />
    </div>
  );
}
