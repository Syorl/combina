import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { criarAdaptadorArmazenamento } from '../shared/armazenamento';

/**
 * Logos e capas de exemplo para a carga `seed:demo`, geradas aqui mesmo com `sharp` (sem baixar nada da internet)
 * a partir das ilustrações de categoria do Combina (traço grafite e terracota) e de uma paleta de fundos.
 * Grava pelo adaptador configurado (`ARMAZENAMENTO=local|gcs|s3`).
 */
const TERRACOTA = '#D9381E';
const GRAFITE = '#16181D';

const DESENHOS: Record<string, string> = {
  BUFFET: `<path d="M10 44h44" stroke="${GRAFITE}"/><path d="M14 44a18 18 0 0 1 36 0" stroke="${TERRACOTA}"/><path d="M32 24v-4" stroke="${GRAFITE}"/><circle cx="32" cy="18" r="2.5" stroke="${GRAFITE}"/><path d="M8 50h48" stroke="${GRAFITE}"/>`,
  BEBIDAS: `<path d="M20 12h24l-3 16a9 9 0 0 1-18 0z" stroke="${TERRACOTA}"/><path d="M32 37v15M24 52h16" stroke="${GRAFITE}"/><path d="M24 20h16" stroke="${GRAFITE}"/>`,
  DECORACAO: `<ellipse cx="24" cy="24" rx="10" ry="12" stroke="${TERRACOTA}"/><ellipse cx="42" cy="28" rx="9" ry="11" stroke="${GRAFITE}"/><path d="M24 36c0 8 6 10 8 16M42 39c0 6-6 8-10 13" stroke="${GRAFITE}"/>`,
  FOTOGRAFIA: `<rect x="8" y="20" width="48" height="32" rx="6" stroke="${GRAFITE}"/><circle cx="32" cy="36" r="9" stroke="${TERRACOTA}"/><path d="M22 20l3-6h14l3 6" stroke="${GRAFITE}"/><path d="M48 28h2" stroke="${TERRACOTA}"/>`,
  VIDEO: `<rect x="8" y="20" width="34" height="26" rx="5" stroke="${GRAFITE}"/><path d="M42 29l14-8v22l-14-8z" stroke="${TERRACOTA}"/><circle cx="17" cy="28" r="2" stroke="${TERRACOTA}"/>`,
  MUSICA: `<path d="M26 46V16l24-6v30" stroke="${GRAFITE}"/><circle cx="19" cy="46" r="7" stroke="${TERRACOTA}"/><circle cx="43" cy="40" r="7" stroke="${TERRACOTA}"/><path d="M26 24l24-6" stroke="${GRAFITE}"/>`,
  ESPACO: `<path d="M8 52V30L32 12l24 18v22z" stroke="${GRAFITE}"/><path d="M26 52V38a6 6 0 0 1 12 0v14" stroke="${TERRACOTA}"/><path d="M8 52h48" stroke="${GRAFITE}"/>`,
  CERIMONIAL: `<rect x="14" y="10" width="36" height="46" rx="5" stroke="${GRAFITE}"/><path d="M24 10V6h16v4" stroke="${GRAFITE}"/><path d="M22 28l4 4 8-9" stroke="${TERRACOTA}"/><path d="M22 42h20" stroke="${GRAFITE}"/>`,
  OUTROS: `<path d="M32 8l5 15 15 5-15 5-5 15-5-15-15-5 15-5z" stroke="${TERRACOTA}"/><circle cx="50" cy="12" r="3" stroke="${GRAFITE}"/><circle cx="14" cy="50" r="2.5" stroke="${GRAFITE}"/>`,
};

/** Fundos claros e quentes (combinam com o terracota); a cada fornecedor um tom ligeiramente diferente. */
const FUNDOS: Array<[string, string]> = [
  ['#FCEBE7', '#FFF6F3'],
  ['#FFF1DB', '#FFFAF0'],
  ['#E8EEFD', '#F5F8FF'],
  ['#E6F4EC', '#F4FBF7'],
  ['#F4F5F7', '#FFFFFF'],
];

const desenho = (categoria: string) => DESENHOS[categoria] ?? DESENHOS.OUTROS;

function svgLogo(categoria: string, i: number): string {
  const [a, b] = FUNDOS[i % FUNDOS.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="512" height="512" fill="url(#g)"/>
    <g transform="translate(96 96) scale(5)" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${desenho(categoria)}</g>
  </svg>`;
}

function svgCapa(categoria: string, i: number): string {
  const [a, b] = FUNDOS[i % FUNDOS.length];
  const bolinhas = [0, 1, 2, 3, 4, 5]
    .map((n) => `<circle cx="${160 + n * 290 + ((i * 37) % 90)}" cy="${90 + ((n * 83 + i * 29) % 460)}" r="${14 + ((n * 7 + i) % 22)}" fill="none" stroke="${n % 2 ? GRAFITE : TERRACOTA}" stroke-width="4" opacity="0.35"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="640" viewBox="0 0 1920 640">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="1920" height="640" fill="url(#g)"/>
    ${bolinhas}
    <g transform="translate(700 70) scale(8.4)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${desenho(categoria)}</g>
  </svg>`;
}

export function pastaMarca(): string {
  return resolve(process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads'), 'marca');
}

/** Grava a logo e a capa (WebP, mesmas medidas do envio real) e devolve as URLs `/arquivos/marca/<uuid>.webp`. */
export async function gerarMarcaDemo(categoria: string, indice: number): Promise<{ logoUrl: string; capaUrl: string }> {
  const adaptador = criarAdaptadorArmazenamento();
  const grava = async (svg: string, largura: number, altura: number): Promise<string> => {
    const nome = `${randomUUID()}.webp`;
    const dados = await sharp(Buffer.from(svg)).resize(largura, altura).webp({ quality: 82 }).toBuffer();
    await adaptador.gravar(`marca/${nome}`, dados, { tipoConteudo: 'image/webp', sobrescrever: true });
    return `/arquivos/marca/${nome}`;
  };
  return { logoUrl: await grava(svgLogo(categoria, indice), 512, 512), capaUrl: await grava(svgCapa(categoria, indice), 1920, 640) };
}

/** Apaga arquivos de marca de cargas anteriores (só nomes `UUID.webp`). */
export async function apagarMarcas(urls: Array<string | null>): Promise<void> {
  const adaptador = criarAdaptadorArmazenamento();
  for (const url of urls) {
    const nome = url?.startsWith('/arquivos/marca/') ? url.slice('/arquivos/marca/'.length) : null;
    if (nome && /^[0-9a-f-]{36}\.webp$/.test(nome)) await adaptador.apagar(`marca/${nome}`);
  }
}

const CORES_AVATAR = ['#D9381E', '#1D4ED8', '#17663F', '#8A4B00', '#16181D'];

/** Foto de perfil de exemplo (WebP quadrada com as iniciais), gravada pelo adaptador de armazenamento. */
export async function gerarFotoPerfilDemo(nome: string, indice: number): Promise<string> {
  const adaptador = criarAdaptadorArmazenamento();
  const iniciais = nome.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="${CORES_AVATAR[indice % CORES_AVATAR.length]}"/><circle cx="410" cy="100" r="150" fill="#fff" opacity="0.1"/><text x="256" y="320" font-family="sans-serif" font-size="210" font-weight="800" fill="#fff" text-anchor="middle">${iniciais}</text></svg>`;
  const arquivo = `${randomUUID()}.webp`;
  const dados = await sharp(Buffer.from(svg)).webp({ quality: 85 }).toBuffer();
  await adaptador.gravar(`perfil/${arquivo}`, dados, { tipoConteudo: 'image/webp', sobrescrever: true });
  return `/arquivos/perfil/${arquivo}`;
}

/** Apaga fotos de perfil de cargas anteriores (só `UUID.webp`). */
export async function apagarFotosPerfil(urls: Array<string | null>): Promise<void> {
  const adaptador = criarAdaptadorArmazenamento();
  for (const url of urls) {
    const nome = url?.startsWith('/arquivos/perfil/') ? url.slice('/arquivos/perfil/'.length) : null;
    if (nome && /^[0-9a-f-]{36}\.webp$/.test(nome)) await adaptador.apagar(`perfil/${nome}`);
  }
}
