'use client';

/**
 * Paleta extraída das fotos no próprio navegador (canvas), sem serviço externo.
 * Cada foto é reduzida para 48 px, os pixels são agrupados em "caixas" de cor (4 bits por canal) e as caixas
 * mais cheias viram candidatas; no fim fica um conjunto de cores bem diferentes entre si.
 */
export interface CorPaleta {
  hex: string;
  peso: number;
}

type Rgb = [number, number, number];

const hex = ([r, g, b]: Rgb) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const distancia = (a: Rgb, b: Rgb) => Math.sqrt((a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11);

function carregar(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => ok(img);
    img.onerror = erro;
    img.src = url;
  });
}

/** Contagem de caixas de cor de uma imagem. */
async function caixasDaImagem(url: string, lado = 48): Promise<Map<number, { soma: Rgb; n: number }>> {
  const img = await carregar(url);
  const canvas = document.createElement('canvas');
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const caixas = new Map<number, { soma: Rgb; n: number }>();
  if (!ctx) return caixas;
  ctx.drawImage(img, 0, 0, lado, lado);
  const { data } = ctx.getImageData(0, 0, lado, lado);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const chave = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const c = caixas.get(chave) ?? { soma: [0, 0, 0] as Rgb, n: 0 };
    c.soma[0] += r;
    c.soma[1] += g;
    c.soma[2] += b;
    c.n += 1;
    caixas.set(chave, c);
  }
  return caixas;
}

/** Cores dominantes de um conjunto de fotos (cada foto pesa igual, não importa o tamanho). */
export async function extrairPaleta(urls: string[], quantas = 6): Promise<CorPaleta[]> {
  const total = new Map<number, { soma: Rgb; n: number }>();
  for (const url of urls.slice(0, 24)) {
    try {
      const caixas = await caixasDaImagem(url);
      const pixels = [...caixas.values()].reduce((s, c) => s + c.n, 0) || 1;
      for (const [chave, c] of caixas) {
        const t = total.get(chave) ?? { soma: [0, 0, 0] as Rgb, n: 0 };
        const f = 1 / pixels;
        t.soma[0] += c.soma[0] * f;
        t.soma[1] += c.soma[1] * f;
        t.soma[2] += c.soma[2] * f;
        t.n += c.n * f;
        total.set(chave, t);
      }
    } catch {
      // Foto que não carregou fica de fora da paleta.
    }
  }
  const candidatas = [...total.values()]
    .map((c) => ({ rgb: [c.soma[0] / c.n, c.soma[1] / c.n, c.soma[2] / c.n] as Rgb, peso: c.n }))
    .sort((a, b) => b.peso - a.peso);
  const escolhidas: Array<{ rgb: Rgb; peso: number }> = [];
  for (const c of candidatas) {
    const parecida = escolhidas.find((e) => distancia(e.rgb, c.rgb) < 38);
    if (parecida) parecida.peso += c.peso;
    else escolhidas.push({ ...c });
    if (escolhidas.length >= quantas * 3) break;
  }
  const soma = escolhidas.reduce((s, c) => s + c.peso, 0) || 1;
  return escolhidas
    .sort((a, b) => b.peso - a.peso)
    .slice(0, quantas)
    .map((c) => ({ hex: hex(c.rgb), peso: c.peso / soma }));
}

/** Texto claro ou escuro sobre a cor (contraste simples por luminância). */
export function textoSobre(cor: string): string {
  const n = parseInt(cor.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#16181d' : '#ffffff';
}
