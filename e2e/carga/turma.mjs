// Teste de carga da "turma de 100 pessoas no mesmo Wi-Fi": 100 usuários virtuais saindo do MESMO IP.
// Sem dependências (Node 20+, fetch nativo). Uso, com a stack do e2e no ar (npm run stack:subir):
//   E2E_SENHA=<senha de .estado/env.json> node carga/turma.mjs [--usuarios 100] [--rodadas 5] [--api <url>] [--front <url>] (padrão: a stack desta worktree)
// A stack do e2e já sobe em "modo apresentação" (docker-compose.e2e.yml); com os limites padrão a turma seria bloqueada de propósito.
// Fluxo de cada usuário: login, início, cidade, loja, perfil (/auth/me), conversas, não lidas e envio de mensagem.
// Saída: erros por status (qualquer 429 é indevido), p50/p95/p99 por rota e pico de memória/CPU de cada container (docker stats).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const arg = (nome, padrao) => {
  const i = process.argv.indexOf(`--${nome}`);
  return i > 0 ? process.argv[i + 1] : padrao;
};
const USUARIOS = Number(arg('usuarios', 100));
const RODADAS = Number(arg('rodadas', 5));
import { createRequire } from 'node:module';
const ambiente = createRequire(import.meta.url)('../scripts/ambiente.cjs').resolver();
const API = arg('api', ambiente.urlApi);
const FRONT = arg('front', ambiente.urlFront);
const estado = join(aqui, '..', '.estado', 'env.json');
const SENHA = process.env.E2E_SENHA ?? (existsSync(estado) ? JSON.parse(readFileSync(estado, 'utf8')).senha : '');
if (!SENHA) throw new Error('Defina E2E_SENHA ou suba a stack com npm run stack:subir.');

const tempos = new Map(); // rota -> [ms]
const status = new Map(); // "rota status" -> n
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const pensar = () => dormir(200 + Math.random() * 800);

async function chamar(rota, url, init = {}) {
  const t0 = performance.now();
  let codigo = 0;
  let corpo = null;
  try {
    const r = await fetch(url, init);
    codigo = r.status;
    const texto = await r.text();
    try { corpo = JSON.parse(texto); } catch { corpo = null; }
  } catch {
    codigo = 0; // falha de rede/timeout
  }
  const ms = performance.now() - t0;
  (tempos.get(rota) ?? tempos.set(rota, []).get(rota)).push(ms);
  const chave = `${rota} ${codigo}`;
  status.set(chave, (status.get(chave) ?? 0) + 1);
  return { codigo, corpo };
}

async function usuario(n, lojaId) {
  const conta = `fornecedor${String(n).padStart(3, '0')}@exemplo.combina.dev`;
  const login = await chamar('POST /auth/login', `${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: conta, senha: SENHA }),
  });
  const token = login.corpo?.accessToken;
  const auth = token ? { Authorization: `Bearer ${token}` } : {};
  for (let r = 0; r < RODADAS; r++) {
    await chamar('GET / (front)', `${FRONT}/`);
    await pensar();
    await chamar('GET cidade (front)', `${FRONT}/fornecedores/ba/lauro-de-freitas`);
    await pensar();
    if (lojaId) await chamar('GET loja (front)', `${FRONT}/fornecedores/loja/${lojaId}`);
    await pensar();
    if (!token) continue;
    await chamar('GET /auth/me', `${API}/auth/me`, { headers: auth });
    const conv = await chamar('GET /conversas', `${API}/conversas`, { headers: auth });
    await chamar('GET /conversas/nao-lidas', `${API}/conversas/nao-lidas`, { headers: auth });
    const primeira = (conv.corpo?.itens ?? conv.corpo?.dados ?? conv.corpo ?? [])[0];
    const solicitacaoId = primeira?.solicitacaoId ?? primeira?.id;
    if (solicitacaoId) {
      await chamar('GET mensagens', `${API}/solicitacoes/${solicitacaoId}/mensagens`, { headers: auth });
      await chamar('POST mensagem', `${API}/solicitacoes/${solicitacaoId}/mensagens`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ texto: `carga ${n}/${r}` }),
      });
    }
    await pensar();
  }
}

// Memória e CPU de cada container, amostrados durante a carga.
const picos = new Map();
function amostrar() {
  const r = spawnSync('docker', ['stats', '--no-stream', '--format', '{{.Name}}|{{.MemUsage}}|{{.CPUPerc}}'], { encoding: 'utf8' });
  for (const linha of (r.stdout ?? '').split('\n')) {
    const [nome, mem, cpu] = linha.split('|');
    if (!nome?.includes('e2e')) continue;
    const uso = mem.split('/')[0];
    const mb = parseFloat(uso) * (uso.includes('GiB') ? 1024 : uso.includes('KiB') ? 1 / 1024 : 1);
    const p = picos.get(nome) ?? { memMb: 0, cpu: 0 };
    p.memMb = Math.max(p.memMb, mb);
    p.cpu = Math.max(p.cpu, parseFloat(cpu));
    picos.set(nome, p);
  }
}

const percentil = (v, p) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor((p / 100) * v.length))] ?? 0;

// Quem chama /publico/* é o servidor do front (com o segredo interno), não o navegador: uma chamada só, como o front faria.
const SEGREDO_INTERNO = process.env.E2E_INTERNO ?? 'segredo-interno-do-e2e-123';
const pub = await fetch(`${API}/publico/fornecedores?porPagina=12`, { headers: { 'X-Combina-Interno': SEGREDO_INTERNO } });
const pubCorpo = await pub.json().catch(() => null);
const lojaId = pubCorpo?.itens?.[0]?.id ?? pubCorpo?.dados?.[0]?.id ?? null;
if (!lojaId) console.error('Aviso: nenhuma loja pública encontrada; o passo "loja" será pulado.');

const timer = setInterval(amostrar, 3000);
amostrar();
const t0 = Date.now();
await Promise.all(Array.from({ length: USUARIOS }, (_, i) => usuario(i + 1, lojaId)));
clearInterval(timer);
amostrar();
const segundos = (Date.now() - t0) / 1000;

const total = [...status.values()].reduce((a, b) => a + b, 0);
const por = (cond) => [...status].filter(([k]) => cond(Number(k.split(' ').at(-1)))).reduce((a, [, n]) => a + n, 0);
const resumo = {
  usuarios: USUARIOS,
  rodadas: RODADAS,
  duracaoSegundos: Math.round(segundos),
  pedidos: total,
  pedidosPorSegundo: Number((total / segundos).toFixed(1)),
  http429: por((c) => c === 429),
  erros5xxOuRede: por((c) => c === 0 || c >= 500),
  rotas: Object.fromEntries(
    [...tempos].map(([rota, v]) => [rota, { n: v.length, p50: Math.round(percentil(v, 50)), p95: Math.round(percentil(v, 95)), p99: Math.round(percentil(v, 99)) }]),
  ),
  statusPorRota: Object.fromEntries(status),
  containers: Object.fromEntries([...picos].map(([n, p]) => [n, { picoMemoriaMb: Math.round(p.memMb), picoCpuPct: Math.round(p.cpu) }])),
};
writeFileSync(join(aqui, 'ultimo-resultado.json'), JSON.stringify(resumo, null, 2));
console.log(JSON.stringify(resumo, null, 2));
if (resumo.http429 > 0) {
  console.error(`\nFALHOU: ${resumo.http429} respostas 429 (limite por IP bloqueou a turma).`);
  process.exitCode = 1;
}
