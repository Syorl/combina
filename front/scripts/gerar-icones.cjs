/* eslint-disable @typescript-eslint/no-require-imports -- script CommonJS avulso (usa o sharp da API) */
/* Gera os ícones do app (PNG) a partir do logo SVG do Combina. Uso (a partir da pasta front/):
 *   NODE_PATH=../api/node_modules node scripts/gerar-icones.cjs
 * Usa o `sharp` que já existe na API; os PNGs gerados ficam versionados em public/icones/. */
const sharp = require('sharp');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const SAIDA = join(__dirname, '..', 'public', 'icones');
mkdirSync(SAIDA, { recursive: true });

// Logo (dois círculos entrelaçados) em viewBox 30×22; `escala` controla o tamanho dentro da área segura.
const logo = (fundo, escala) => {
  const largura = 512 * escala;
  const x = (512 - largura) / 2;
  const y = (512 - (largura * 22) / 30) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="${fundo}"/>
    <svg x="${x}" y="${y}" width="${largura}" height="${(largura * 22) / 30}" viewBox="0 0 30 22">
      <circle cx="11" cy="11" r="9" fill="#D9381E"/>
      <circle cx="19" cy="11" r="8" fill="none" stroke="#16181D" stroke-width="2.5"/>
    </svg>
  </svg>`;
};

(async () => {
  const alvos = [
    ['icone-192.png', 192, logo('#FFFFFF', 0.72)],
    ['icone-512.png', 512, logo('#FFFFFF', 0.72)],
    // Maskable: o logo fica dentro dos 80% centrais (zona segura) e o fundo vai até a borda.
    ['icone-maskable-512.png', 512, logo('#FFFFFF', 0.56)],
    ['apple-touch-icon.png', 180, logo('#FFFFFF', 0.72)],
  ];
  for (const [nome, tamanho, svg] of alvos) {
    const png = await sharp(Buffer.from(svg)).resize(tamanho, tamanho).png({ compressionLevel: 9 }).toBuffer();
    writeFileSync(join(SAIDA, nome), png);
    console.log(nome, png.length, 'bytes');
  }
})();
