#!/usr/bin/env node
/**
 * Teste ponta a ponta do adaptador ARMAZENAMENTO=s3 contra o MinIO local
 * (subido por `docker compose -f docker-compose.s3-local.yml up -d --build`).
 *
 * Comprova:
 * 1. API responde 200 em GET /saude (após MIGRAR_NO_BOOT=1 no contêiner).
 * 2. Upload real (POST /conta/foto) grava objeto WebP no bucket privado do MinIO.
 * 3. Download pela API (GET /arquivos/perfil/<uuid>.webp) retorna 200, image/webp e bytes WebP válidos.
 * 4. Acesso direto ao MinIO sem credenciais retorna 403 (bucket privado, sem URL pública).
 * 5. Substituir a foto apaga o objeto anterior no MinIO (GET na URL antiga retorna 404).
 */

import { deflateSync } from 'node:zlib';

const API_BASE = (process.env.API_S3_LOCAL_URL || 'http://127.0.0.1:4100').replace(/\/+$/, '');
const MINIO_BASE = (process.env.MINIO_LOCAL_URL || 'http://127.0.0.1:9000').replace(/\/+$/, '');
const S3_BUCKET = process.env.S3_BUCKET || 'combina-uploads';
const S3_PREFIXO = (process.env.S3_PREFIXO || 'uploads').replace(/^\/+|\/+$/g, '');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(tipo, dados) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(dados.length, 0);
  const nome = Buffer.from(tipo, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([nome, dados])), 0);
  return Buffer.concat([len, nome, dados, crc]);
}

/** Gera um PNG RGB válido (16x16) sem depender de bibliotecas externas. */
function gerarPngTeste(r, g, b) {
  const largura = 16;
  const altura = 16;
  const assinatura = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8; // 8 bits
  ihdr[9] = 2; // RGB
  const linha = Buffer.alloc(1 + largura * 3);
  linha[0] = 0;
  for (let x = 0; x < largura; x++) {
    linha[1 + x * 3] = r;
    linha[1 + x * 3 + 1] = g;
    linha[1 + x * 3 + 2] = b;
  }
  const bruto = Buffer.concat(Array.from({ length: altura }, () => linha));
  const idat = deflateSync(bruto);
  return Buffer.concat([
    assinatura,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function esperarSaude(tentativas = 30) {
  for (let i = 1; i <= tentativas; i++) {
    try {
      const r = await fetch(`${API_BASE}/saude`);
      if (r.ok) {
        const corpo = await r.json();
        if (corpo?.status === 'ok') return;
      }
    } catch {
      // aguardando boot
    }
    await new Promise((ok) => setTimeout(ok, 1000));
  }
  throw new Error(`API não respondeu em ${API_BASE}/saude após ${tentativas}s.`);
}

async function enviarFoto(token, pngBuffer, nomeArquivo) {
  const form = new FormData();
  form.append('arquivo', new Blob([pngBuffer], { type: 'image/png' }), nomeArquivo);
  const r = await fetch(`${API_BASE}/conta/foto`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (r.status !== 201) {
    throw new Error(`Upload falhou (${r.status}): ${await r.text()}`);
  }
  const dados = await r.json();
  if (!/^\/arquivos\/perfil\/[0-9a-f-]{36}\.webp$/i.test(dados?.fotoUrl || '')) {
    throw new Error(`fotoUrl inesperada: ${JSON.stringify(dados)}`);
  }
  return dados.fotoUrl;
}

async function main() {
  console.log(`==> 1/5 Aguardando saúde da API em ${API_BASE}/saude...`);
  await esperarSaude();
  console.log('    OK: GET /saude respondeu 200 {"status":"ok"}.');

  console.log('==> 2/5 Cadastrando usuário de teste...');
  const email = `s3-local-${Date.now()}@teste.local`;
  const rCad = await fetch(`${API_BASE}/auth/cadastro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: 'Teste S3 Local',
      email,
      senha: 'SenhaForteS3Local@2026',
      perfil: 'ORGANIZADOR',
      aceiteTermosVersao: '1.0',
    }),
  });
  if (rCad.status !== 201) {
    throw new Error(`Cadastro falhou (${rCad.status}): ${await rCad.text()}`);
  }
  const { accessToken } = await rCad.json();
  console.log('    OK: usuário autenticado.');

  console.log('==> 3/5 Enviando foto 1 (POST /conta/foto) e baixando pela API...');
  const foto1 = await enviarFoto(accessToken, gerarPngTeste(217, 56, 30), 'avatar-1.png');
  const rDown = await fetch(`${API_BASE}${foto1}`);
  if (rDown.status !== 200) {
    throw new Error(`Download pela API falhou (${rDown.status}).`);
  }
  const contentType = rDown.headers.get('content-type');
  const nosniff = rDown.headers.get('x-content-type-options');
  const bytes = Buffer.from(await rDown.arrayBuffer());
  const ehWebp =
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
    bytes.subarray(8, 12).toString('latin1') === 'WEBP';
  if (contentType !== 'image/webp' || nosniff !== 'nosniff' || !ehWebp) {
    throw new Error(`Resposta inválida: content-type=${contentType}, nosniff=${nosniff}, ehWebp=${ehWebp}`);
  }
  console.log(`    OK: ${foto1} servido em streaming (${bytes.length} bytes, WebP válido).`);

  console.log('==> 4/5 Conferindo que o bucket MinIO bloqueia acesso público direto...');
  const arquivo1 = foto1.split('/').pop();
  const chaveS3 = S3_PREFIXO ? `${S3_PREFIXO}/perfil/${arquivo1}` : `perfil/${arquivo1}`;
  const urlDiretaMinio = `${MINIO_BASE}/${S3_BUCKET}/${chaveS3}`;
  const rMinio = await fetch(urlDiretaMinio);
  if (rMinio.status !== 403) {
    throw new Error(`Esperava 403 no acesso direto ao MinIO (${urlDiretaMinio}), mas recebeu ${rMinio.status}!`);
  }
  console.log(`    OK: acesso direto sem assinatura recusado com HTTP 403 (${urlDiretaMinio}).`);

  console.log('==> 5/5 Substituindo foto e conferindo remoção do objeto anterior no S3...');
  const foto2 = await enviarFoto(accessToken, gerarPngTeste(23, 102, 63), 'avatar-2.png');
  const rFoto2 = await fetch(`${API_BASE}${foto2}`);
  if (rFoto2.status !== 200) {
    throw new Error(`Download da foto 2 falhou (${rFoto2.status}).`);
  }
  const rFoto1Apos = await fetch(`${API_BASE}${foto1}`);
  if (rFoto1Apos.status !== 404) {
    throw new Error(`Esperava 404 para a foto antiga após substituição, mas recebeu ${rFoto1Apos.status}.`);
  }
  console.log(`    OK: ${foto2} disponível (200) e objeto anterior ${foto1} removido (404).`);
  console.log('\nSUCESSO: upload, streaming, bucket privado e remoção no S3/MinIO validados ponta a ponta.');
}

main().catch((erro) => {
  console.error(`\nFALHA: ${erro instanceof Error ? erro.message : String(erro)}`);
  process.exit(1);
});
