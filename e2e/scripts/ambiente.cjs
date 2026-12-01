// Identidade da stack de e2e de ESTA worktree: nome do projeto do compose, portas e sub-rede.
// Cada worktree (cada worker) tem a sua, para duas pessoas/agentes rodarem e2e ao mesmo tempo sem se derrubar.
//   E2E_PROJETO       nome do projeto (padrão: slug da pasta da worktree, com o prefixo "combina-e2e-")
//   E2E_PORTA_FRONT   padrão 3301–3399, derivado do projeto por hash
//   E2E_PORTA_API     padrão 4301–4399, derivado do projeto por hash
//   E2E_SUBREDE       3º octeto da rede 172.29.X.0/24 (padrão 101–199, por hash)
// Os padrões nunca caem em 3300/4300 nem em 172.29.78.x, que eram os valores fixos antigos.
const { createHash } = require('node:crypto');
const { basename, resolve } = require('node:path');

const raizE2e = resolve(__dirname, '..');

function slug(texto) {
  const s = String(texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return s || 'local';
}

function inteiro(nome, minimo, maximo) {
  const bruto = process.env[nome];
  if (bruto === undefined || bruto === '') return null;
  const n = Number(bruto);
  if (!Number.isInteger(n) || n < minimo || n > maximo) throw new Error(`${nome}=${bruto} inválido (use um inteiro de ${minimo} a ${maximo}).`);
  return n;
}

function resolver() {
  const pasta = basename(resolve(raizE2e, '..'));
  const projeto = slug(process.env.E2E_PROJETO || `combina-e2e-${slug(pasta)}`);
  // 1..99: nunca 0, para não coincidir com o padrão antigo (3300/4300).
  const deslocamento = (createHash('sha256').update(projeto).digest().readUInt32BE(0) % 99) + 1;
  const portaFront = inteiro('E2E_PORTA_FRONT', 1024, 65535) ?? 3300 + deslocamento;
  const portaApi = inteiro('E2E_PORTA_API', 1024, 65535) ?? 4300 + deslocamento;
  const subrede = inteiro('E2E_SUBREDE', 1, 254) ?? 100 + deslocamento;
  return {
    projeto,
    portaFront,
    portaApi,
    subrede,
    urlFront: `http://localhost:${portaFront}`,
    urlApi: `http://localhost:${portaApi}`,
    ipFront: `172.29.${subrede}.10`,
  };
}

/** Variáveis que o docker-compose.e2e.yml lê. */
function paraCompose(a = resolver()) {
  return { E2E_PROJETO: a.projeto, E2E_PORTA_FRONT: String(a.portaFront), E2E_PORTA_API: String(a.portaApi), E2E_SUBREDE: String(a.subrede) };
}

function resumo(a = resolver()) {
  return `Stack de e2e: projeto "${a.projeto}" · front ${a.urlFront} · API ${a.urlApi} · rede 172.29.${a.subrede}.0/24`;
}

module.exports = { resolver, paraCompose, resumo, slug };
