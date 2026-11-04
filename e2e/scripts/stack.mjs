// Sobe/derruba a stack isolada dos testes e carrega a carga de demonstração PRÓPRIA dela (banco em tmpfs).
// Uso: node scripts/stack.mjs subir | descer | tudo
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const arquivoEstado = join(raiz, '.estado', 'env.json');
const compose = ['compose', '-f', join(raiz, 'docker-compose.e2e.yml')];

function executar(comando, args, extra = {}) {
  const r = spawnSync(comando, args, { stdio: 'inherit', cwd: raiz, shell: false, ...extra });
  if (r.status !== 0) throw new Error(`${comando} ${args.join(' ')} falhou (${r.status})`);
}

/** Segredos de teste: gerados uma vez por stack, guardados só em `.estado/` (fora do git). */
function estado() {
  if (existsSync(arquivoEstado)) return JSON.parse(readFileSync(arquivoEstado, 'utf8'));
  const novo = { jwt: randomBytes(32).toString('hex'), senha: `E2e-${randomBytes(9).toString('hex')}` };
  mkdirSync(dirname(arquivoEstado), { recursive: true });
  writeFileSync(arquivoEstado, JSON.stringify(novo));
  return novo;
}

function descer() {
  executar('docker', [...compose, 'down', '-v', '--remove-orphans'], { env: { ...process.env, E2E_JWT_SECRET: 'x' } });
}

function subir() {
  const e = estado();
  const env = { ...process.env, E2E_JWT_SECRET: e.jwt };
  executar('docker', [...compose, 'up', '-d', '--build', '--wait', '--wait-timeout', '300'], { env });
  // Carga de exemplo dentro da API (o guard de produção do seed exige NODE_ENV=development só nesta execução).
  executar('docker', [...compose, 'exec', '-T', '-e', 'NODE_ENV=development', '-e', `SEED_SENHA=${e.senha}`, 'api', 'node', 'dist/scripts/seed-demo.js'], { env });
  prepararAvaliacao(env);
}

/**
 * Prepara um caso para o teste de avaliação: a carga de exemplo já traz a avaliação do organizador no evento passado;
 * aqui ela é removida (só neste banco de teste) para o teste poder avaliar pela tela.
 */
function prepararAvaliacao(env) {
  const sql = "delete from avaliacoes where autor = 'ORGANIZADOR' and contratacao_id in (select c.id from contratacoes c join eventos e on e.id = c.evento_id join usuarios u on u.id = e.organizador_id where u.email = 'marina.alves@exemplo.combina.dev' and e.data < now())";
  executar('docker', [...compose, 'exec', '-T', 'database', 'psql', '-U', 'e2e', '-d', 'e2e', '-c', sql], { env });
}

const [, , acao = 'tudo'] = process.argv;
if (acao === 'descer') descer();
else if (acao === 'subir') subir();
else {
  let codigo = 0;
  try {
    descer();
    subir();
    const e = estado();
    const r = spawnSync('npx', ['playwright', 'test', ...process.argv.slice(3)], { stdio: 'inherit', cwd: raiz, shell: process.platform === 'win32', env: { ...process.env, E2E_SENHA: e.senha } });
    codigo = r.status ?? 1;
  } finally {
    if (!process.env.E2E_MANTER) descer();
  }
  process.exit(codigo);
}
