import * as fs from 'node:fs';
import * as path from 'node:path';

// Carrega sharp dinamicamente
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sharp: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  sharp = eval('require')('../../../api/node_modules/sharp');
} catch {
  // fallback
}

const PASTA_AUDITORIA = fs.existsSync(path.resolve(process.cwd(), 'docs/auditoria'))
  ? path.resolve(process.cwd(), 'docs/auditoria')
  : path.resolve(process.cwd(), '../docs/auditoria');

export async function salvarScreenshotOtimizado({
  buffer,
  nomeArquivo,
}: {
  buffer: Buffer;
  nomeArquivo: string;
}): Promise<{ caminho: string; tamanhoKb: number }> {
  if (!fs.existsSync(PASTA_AUDITORIA)) {
    fs.mkdirSync(PASTA_AUDITORIA, { recursive: true });
  }

  const destino = path.join(PASTA_AUDITORIA, nomeArquivo);

  if (!sharp) {
    await fs.promises.writeFile(destino, buffer);
    return { caminho: destino, tamanhoKb: Number((buffer.length / 1024).toFixed(1)) };
  }

  // 1ª tentativa: compressão PNG padrão máxima com sharp
  let otimizado: Buffer = await sharp(buffer)
    .png({ compressionLevel: 9, effort: 7 })
    .toBuffer();

  const LIMITE_BYTES = 295 * 1024;

  if (otimizado.length > LIMITE_BYTES) {
    // 2ª tentativa: PNG 8-bit com paleta quantizada de alta qualidade
    otimizado = await sharp(buffer)
      .png({ compressionLevel: 9, palette: true, quality: 85 })
      .toBuffer();
  }

  if (otimizado.length > LIMITE_BYTES) {
    // 3ª tentativa: redimensionamento suave
    const meta = await sharp(buffer).metadata();
    const larguraAlvo = Math.round((meta.width || 1280) * 0.85);
    otimizado = await sharp(buffer)
      .resize({ width: larguraAlvo, withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true, quality: 80 })
      .toBuffer();
  }

  await fs.promises.writeFile(destino, otimizado);
  const tamanhoKb = Number((otimizado.length / 1024).toFixed(1));

  return { caminho: destino, tamanhoKb };
}
