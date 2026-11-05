'use client';

import { ZonaArquivo } from '@/components/ui/campo-arquivo';
import { Icone } from '@/components/ui/icones';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

type Situacao = 'aguardando' | 'enviando' | 'ok' | 'erro';
interface Item {
  nome: string;
  situacao: Situacao;
  progresso: number;
  erro?: string;
}

/** Envia a foto com XMLHttpRequest só para ter o progresso; o destino é o BFF (mesma origem, sem token no navegador). */
function enviarArquivo(arquivo: File, aoProgredir: (percentual: number) => void): Promise<{ ok: true } | { ok: false; erro: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/bff/portfolio');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) aoProgredir(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve({ ok: true });
      let erro = 'Não foi possível enviar a imagem.';
      try {
        erro = (JSON.parse(xhr.responseText) as { erro?: string }).erro ?? erro;
      } catch {
        // mantém a mensagem padrão
      }
      resolve({ ok: false, erro });
    };
    xhr.onerror = () => resolve({ ok: false, erro: 'Falha de conexão. Tente de novo.' });
    const corpo = new FormData();
    corpo.set('arquivo', arquivo);
    xhr.send(corpo);
  });
}

export function EnviadorFotos({ restantes }: { restantes: number }) {
  const roteador = useRouter();
  const [itens, setItens] = useState<Item[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const atualizar = (indice: number, parcial: Partial<Item>) =>
    setItens((atuais) => atuais.map((item, i) => (i === indice ? { ...item, ...parcial } : item)));

  async function aoEscolher(e: React.ChangeEvent<HTMLInputElement>) {
    const escolhidos = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (escolhidos.length === 0) return;
    setAviso(null);
    if (escolhidos.length > restantes) {
      setAviso(restantes === 0 ? 'O portfólio já tem 30 fotos. Remova alguma para enviar outra.' : `Você pode enviar mais ${restantes} ${restantes === 1 ? 'foto' : 'fotos'}.`);
      return;
    }

    setItens(escolhidos.map((a) => ({ nome: a.name, situacao: 'aguardando', progresso: 0 })));
    setOcupado(true);
    for (const [indice, arquivo] of escolhidos.entries()) {
      if (!TIPOS.includes(arquivo.type)) {
        atualizar(indice, { situacao: 'erro', erro: 'Formato não aceito. Use JPG, PNG ou WebP.' });
        continue;
      }
      if (arquivo.size > MAX_BYTES) {
        atualizar(indice, { situacao: 'erro', erro: 'A imagem deve ter no máximo 5 MB.' });
        continue;
      }
      atualizar(indice, { situacao: 'enviando' });
      const r = await enviarArquivo(arquivo, (p) => atualizar(indice, { progresso: p }));
      atualizar(indice, r.ok ? { situacao: 'ok', progresso: 100 } : { situacao: 'erro', erro: r.erro });
    }
    setOcupado(false);
    roteador.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <ZonaArquivo
        id="fotos"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={ocupado || restantes === 0}
        onChange={aoEscolher}
        icone={<Icone nome="camera" tamanho={20} />}
        titulo={ocupado ? 'Enviando fotos...' : 'Escolher fotos ou arrastar para cá'}
        subtitulo="JPG, PNG ou WebP, até 5 MB cada. Você pode escolher várias de uma vez."
      />
      {aviso ? <p role="alert" className="rounded-xl bg-combina-danger-bg px-4 py-3 text-sm font-medium text-combina-danger-text">{aviso}</p> : null}

      {itens.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Envios">
          {itens.map((item, i) => (
            <li key={`${item.nome}-${i}`} className="flex flex-col gap-1 rounded-xl bg-combina-background px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="break-all font-semibold">{item.nome}</span>
                <span className={item.situacao === 'erro' ? 'font-semibold text-combina-danger-text' : item.situacao === 'ok' ? 'font-semibold text-combina-success-text' : 'text-combina-text-muted'}>
                  {item.situacao === 'aguardando' ? 'Aguardando' : item.situacao === 'enviando' ? `Enviando ${item.progresso}%` : item.situacao === 'ok' ? 'Enviada' : item.erro}
                </span>
              </div>
              {item.situacao === 'enviando' || item.situacao === 'ok' ? (
                <div role="progressbar" aria-label={`Envio de ${item.nome}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.progresso} className="h-2 overflow-hidden rounded-full bg-combina-border-base">
                  <div className="h-full bg-combina-primary transition-[width]" style={{ width: `${item.progresso}%` }} />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <p role="status" className="sr-only">{ocupado ? 'Enviando fotos' : itens.length > 0 ? 'Envio concluído' : ''}</p>
    </div>
  );
}
