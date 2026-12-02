# Roteiro executável de deploy 24/7 com custo zero (sem cartão)

Este guia foi escrito para ser **executado passo a passo pelo agente Antigravity junto com o usuário**, partindo do zero, para colocar a plataforma Combina no ar **24/7 com custo estritamente R$ 0,00 e sem cadastrar cartão de crédito em nenhum serviço**.

> **Referência alternativa:** o roteiro antigo em `docs/deploy-firebase.md` fica apenas como referência histórica, porque o Firebase App Hosting / Cloud Run exige o plano Blaze com cartão vinculado.

---

## Protocolo para o agente executor

- **Regra absoluta — custo zero, sem cartão:**
  - **Nunca** peça ao usuário para informar cartão de crédito ou ativar plano pago.
  - Se qualquer tela de cadastro, criação de projeto ou deploy exigir cartão, **pare imediatamente**, avise o usuário e não prossiga naquele passo.
- **Interação com o usuário:** passos marcados com **[AÇÃO DO USUÁRIO]** exigem cliques ou colagem de credenciais nos painéis web (criação de contas, colagem de segredos no Render/Vercel). Pause, explique exatamente o que clicar e só avance após a confirmação.
- **Segurança obrigatória:**
  - **Nunca** escreva senhas, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `INTERNO_SEGREDO` ou `S3_SECRET_ACCESS_KEY` em arquivos versionados pelo Git (nem em `render.yaml`).
  - **Nunca** imprima valores de segredos em logs, terminais gravados ou respostas no chat.
  - Segredos devem ser gravados **somente** nos painéis de variáveis de ambiente do **Render** e da **Vercel**.
- **Ordem rígida:** execute os passos em ordem numérica (0 → 10) e valide o bloco **"O que conferir"** antes de avançar.

---

## Arquitetura alvo (100% plano grátis, sem cartão)

```text
Navegador (HTTPS / WSS)
  ├── páginas, BFF, uploads, /arquivos/* ──▶ Vercel Hobby (Next.js 16, Root Directory: front)
  │                                               └── fetch SSR/BFF (cabeçalho X-Combina-Interno)
  │                                                       ▼
  └── WebSocket (/socket.io, ticket único) ────────▶ Render Free (Docker api/Dockerfile, 512 MB RAM)
                                                          ├── PostgreSQL gerenciado (Neon Free, sslmode=require)
                                                          ├── Supabase Storage Free (API S3, ARMAZENAMENTO=s3, bucket PRIVADO)
                                                          └── E-mail (EMAIL_MODO=simulado em log ou SMTP externo)

UptimeRobot Free ──(GET /vivo a cada 5 min)──▶ Render Free (mantém a API acordada 24/7)
```

| Componente | Serviço (plano grátis) | Configuração-chave |
|---|---|---|
| **Front (Next.js 16 + BFF)** | Vercel Hobby | Root Directory `front`; cookies `HttpOnly; Secure; SameSite=Lax` no domínio da Vercel; CSP gerada por `front/next.config.ts` liberando `https://` e `wss://` do Render; Socket.IO autenticado via ticket único (`auth.ticket`, sem cookie de terceiro). |
| **API (NestJS + Socket.IO)** | Render Free (Web Service Docker) | Blueprint `render.yaml` na raiz (`plan: free`, `runtime: docker`, `dockerfilePath: ./api/Dockerfile`, `healthCheckPath: /vivo`); `TRUST_PROXY=render` (1 salto); `MIGRAR_NO_BOOT=1` com `DIRECT_URL`; `NODE_OPTIONS=--max-old-space-size=320` (cabe nos 512 MB de RAM). |
| **Banco** | Neon Free (PostgreSQL) | `DATABASE_URL` com `-pooler` e `sslmode=require&connection_limit=5`; `DIRECT_URL` sem pooler (`sslmode=require`) para `prisma migrate deploy`. |
| **Uploads** | Supabase Storage Free (S3) | `ARMAZENAMENTO=s3` + `S3_FORCE_PATH_STYLE=true` em bucket **privado** (`combina-uploads`); streaming na leitura; validações de magic bytes, `sharp` e controle de permissão continuam 100% na API, sem URL pública. |
| **Manter acordada / Monitor** | UptimeRobot Free | Monitor HTTP(S) chamando `GET https://<combina-api>.onrender.com/vivo` a cada 5 minutos (evita hibernação de 15 min do Render Free). |

---

## Passo 0 — Regra do custo zero, pré-requisitos e verificação de limites `[AÇÃO DO USUÁRIO + Agente]`

### 0.1 Conferir ferramentas locais `[Agente]`

```bash
node -v
openssl version
git --version
curl --version | head -n 1
```

- **O que conferir:** Node `>= 22`, `openssl`, `git` e `curl` respondendo sem erro.
- **Se der erro:** peça ao usuário para instalar Node.js 22+ LTS e/ou Git (no Windows, o Git Bash já traz `openssl` e `curl`).

### 0.2 Regra do custo zero e checagem dos limites vigentes `[AÇÃO DO USUÁRIO + Agente]`

Antes de criar qualquer conta, **confira na página de preços oficial de cada serviço os limites atuais do plano grátis**, porque provedores alteram cotas ao longo do tempo:

| Serviço | Página de preços / limites para conferir na hora | O que confirmar antes de criar a conta |
|---|---|---|
| **GitHub** | `github.com/pricing` | Plano Free (repositório público ou privado, sem cartão). |
| **Neon** | `neon.tech/pricing` | Plano Free sem cartão (armazenamento em GB e horas de compute/mês). |
| **Supabase** | `supabase.com/pricing` | Plano Free sem cartão (Storage em GB, egress mensal e limite de projetos ativos; projetos gratuitos pausam após ~7 dias sem uso se ninguém acessar). |
| **Render** | `render.com/pricing` | Plano Free para Web Service Docker sem cartão (512 MB RAM, cota mensal de horas grátis — historicamente 750 h/mês, que cobre 1 serviço 24/7 = 744 h/mês — e hibernação após 15 min ocioso). |
| **Vercel** | `vercel.com/pricing` | Plano Hobby (uso pessoal/não comercial, sem cartão, cota mensal de bandwidth e invocações serverless). |
| **UptimeRobot** | `uptimerobot.com/pricing` | Plano Free sem cartão (monitores HTTP a cada 5 minutos). |

- **O que conferir:**
  - **Nenhum** dos 6 cadastros exibiu etapa obrigatória de cartão de crédito.
  - O repositório do projeto está sincronizado no GitHub do usuário (branch `main` atualizada com `render.yaml`, `api/Dockerfile` e adaptador S3).
- **Se algum serviço pedir cartão:** **pare imediatamente**, não informe cartão, registre o serviço afetado e escolha uma alternativa sem cartão antes de continuar.

---

## Passo 1 — Criar as contas (usando login pelo GitHub) `[AÇÃO DO USUÁRIO]`

Crie as contas **nesta ordem**, usando **"Continue with GitHub"** sempre que o serviço oferecer (evita múltiplas senhas e já libera integração de repositório no Render e na Vercel):

1. **GitHub** (`https://github.com`) — confirme que o repositório da plataforma Combina já está na sua conta.
2. **Neon** (`https://console.neon.tech`) — entrar com GitHub → confirmar plano **Free** (sem cartão).
3. **Supabase** (`https://supabase.com/dashboard`) — entrar com GitHub → confirmar plano **Free** (sem cartão).
4. **Render** (`https://dashboard.render.com`) — entrar com GitHub → autorizar acesso ao repositório → confirmar plano **Free** (sem cartão; pule qualquer convite de "Add payment method").
5. **Vercel** (`https://vercel.com/signup`) — escolher **Hobby** (Personal) → entrar com GitHub → confirmar que não pediu cartão.
6. **UptimeRobot** (`https://uptimerobot.com/signUp`) — criar conta **Free** (e-mail ou Google/GitHub se disponível) → confirmar que não pediu cartão.

- **O que conferir:** o usuário confirmou que tem acesso logado aos 6 painéis e **zero cartões cadastrados**.

---

## Passo 2 — Gerar os segredos da aplicação localmente `[Agente]`

Gere os dois segredos criptográficos aleatórios com `openssl rand`. **Não grave em nenhum arquivo dentro do repositório** e **não commite**:

```bash
# 1. Segredo de assinatura dos JWTs da API (64+ caracteres base64)
openssl rand -base64 48

# 2. Segredo compartilhado front (Vercel) <-> API (Render) para o cabeçalho X-Combina-Interno (48 hex)
openssl rand -hex 24
```

- **Orientação ao usuário:** copie cada valor diretamente para o gerenciador de senhas ou direto para os painéis do **Render** (Passo 5) e da **Vercel** (Passo 6). Limpe o histórico do terminal ao final se o ambiente for compartilhado.
- **O que conferir:**
  - `JWT_SECRET` gerado com `openssl rand -base64 48` (nunca reutilizar o valor de `.env.example`).
  - `INTERNO_SEGREDO` gerado com `openssl rand -hex 24` (mínimo 16 caracteres; o **mesmo** valor vai no Render e na Vercel).

---

## Passo 3 — Criar o banco PostgreSQL grátis no Neon `[AÇÃO DO USUÁRIO + Agente]`

1. **[AÇÃO DO USUÁRIO]** No painel do **Neon** (`https://console.neon.tech`):
   - Clique em **New Project** (ex.: `combina-mvp`), plano **Free**, PostgreSQL 16 ou 17.
   - Escolha a região mais próxima do Render (ex.: **AWS US East — Ohio `us-east-2`** ou **Virginia `us-east-1`** — anote a região escolhida para usar a mais próxima no Render e no Supabase).
   - Em **Connection Details**, copie **duas** strings de conexão:
     1. **Pooled connection** (contém `-pooler` no host) → será `DATABASE_URL`. Acrescente `&connection_limit=5` ao final para respeitar o pool do plano grátis.
     2. **Direct connection** (desmarque *Connection pooling*, **sem** `-pooler`) → será `DIRECT_URL`. Usada automaticamente por `prisma migrate deploy` no boot do Render (`api/prisma.config.ts`).
2. **[Agente]** Valide o formato das duas URLs localmente sem imprimir a senha:

```bash
# Exporte só na sessão atual do terminal (nunca salve em arquivo versionado):
export DATABASE_URL="postgresql://USUARIO:SENHA@ep-xxxx-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&connection_limit=5"
export DIRECT_URL="postgresql://USUARIO:SENHA@ep-xxxx.us-east-1.aws.neon.tech/neondb?sslmode=require"

node -e '
for (const k of ["DATABASE_URL", "DIRECT_URL"]) {
  const u = new URL(process.env[k] || "");
  if (!u.protocol.startsWith("postgres")) throw new Error(k + " inválida");
  if (u.searchParams.get("sslmode") !== "require") throw new Error(k + " sem sslmode=require");
  console.log(k, "OK -> host:", u.host, "db:", u.pathname.slice(1));
}
if (!new URL(process.env.DATABASE_URL).host.includes("-pooler")) {
  console.warn("AVISO: DATABASE_URL não contém -pooler (verifique se copiou a Pooled connection).");
}
if (new URL(process.env.DIRECT_URL).host.includes("-pooler")) {
  throw new Error("DIRECT_URL não pode usar -pooler (migrations exigem conexão direta).");
}
'
```

- **O que conferir:**
  - `DATABASE_URL OK -> host: ...-pooler...`
  - `DIRECT_URL OK -> host: ...` (sem `-pooler`)
  - Ambas com `sslmode=require`.
- **Se der erro:** adicione `?sslmode=require` (ou `&sslmode=require` se já houver parâmetros na URL).

---

## Passo 4 — Criar bucket privado e chaves S3 no Supabase Storage `[AÇÃO DO USUÁRIO + Agente]`

1. **[AÇÃO DO USUÁRIO]** No painel do **Supabase** (`https://supabase.com/dashboard`):
   - Clique em **New project** (plano **Free**):
     - Nome: `combina-storage` (ou similar).
     - Região: escolha a mesma região (ou a mais próxima) do Render/Neon (ex.: `South America (São Paulo) sa-east-1` ou `East US us-east-1`).
     - Defina uma senha forte para o banco interno do Supabase (não vamos usar o banco do Supabase, apenas o Storage).
   - Aguarde o projeto ficar **Active**.
2. **[AÇÃO DO USUÁRIO]** Criar o **bucket privado**:
   - No menu lateral, abra **Storage → Buckets → New bucket**.
   - Nome do bucket: `combina-uploads`.
   - **CRÍTICO — mantenha "Public bucket" DESMARCADO!** O bucket deve ser estritamente **privado**. Nenhum arquivo terá URL pública: todo download passa pela API (que valida permissões, `Content-Type` e `X-Content-Type-Options: nosniff`).
   - Salve.
3. **[AÇÃO DO USUÁRIO]** Gerar as credenciais da **API compatível com S3**:
   - Ainda em **Storage**, abra **Settings → S3 Access Keys** (ou **Project Settings → Storage → S3 Connection**).
   - Anote:
     - **Endpoint** → `S3_ENDPOINT` (formato `https://<project-ref>.storage.supabase.co/storage/v1/s3`).
     - **Region** → `S3_REGIAO` (ex.: `sa-east-1` ou `us-east-1`).
   - Clique em **New access key**, dê uma descrição (ex.: `combina-api-render`) e guarde:
     - **Access key ID** → `S3_ACCESS_KEY_ID`
     - **Secret access key** → `S3_SECRET_ACCESS_KEY` (exibida uma única vez).
4. **[Agente]** Valide o formato do endpoint sem imprimir chaves:

```bash
export S3_ENDPOINT="https://SEU-PROJECT-REF.storage.supabase.co/storage/v1/s3"
export S3_REGIAO="sa-east-1"
export S3_BUCKET="combina-uploads"

node -e '
const u = new URL(process.env.S3_ENDPOINT || "");
if (u.protocol !== "https:") throw new Error("S3_ENDPOINT precisa usar https://");
if (!u.pathname.includes("/storage/v1/s3")) throw new Error("S3_ENDPOINT deve terminar com /storage/v1/s3");
console.log("S3_ENDPOINT OK ->", u.origin + u.pathname, "| região:", process.env.S3_REGIAO, "| bucket:", process.env.S3_BUCKET);
'
```

- **O que conferir:**
  - Bucket `combina-uploads` listado como **Private** (sem selo `Public`).
  - `S3_ENDPOINT`, `S3_REGIAO`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY` anotados para o próximo passo.
- **Se der erro:** se não encontrar a aba *S3 Access Keys*, confira em **Project Settings → Storage** na versão atual do painel do Supabase.

---

## Passo 5 — Publicar a API no Render (via Blueprint `render.yaml`) `[AÇÃO DO USUÁRIO + Agente]`

O arquivo `render.yaml` na raiz do repositório já configura o serviço `combina-api` com:
- `plan: free` (512 MB RAM, custo zero)
- `runtime: docker`, `dockerfilePath: ./api/Dockerfile`, `dockerContext: ./api`
- `healthCheckPath: /vivo`
- `NODE_OPTIONS=--max-old-space-size=320`
- `MIGRAR_NO_BOOT=1` (roda `prisma migrate deploy` usando `DIRECT_URL` e carrega os 5.570 municípios no primeiro boot antes de iniciar `node dist/main.js`)
- `TRUST_PROXY=render` (1 salto confiável; protege o rate limit contra `X-Forwarded-For` forjado)
- `ARMAZENAMENTO=s3`, `S3_PREFIXO=uploads`, `S3_FORCE_PATH_STYLE=true`
- `DEMO_HABILITADA=0`, `AGORA_DEMO=0`

1. **[AÇÃO DO USUÁRIO]** No painel do **Render** (`https://dashboard.render.com`):
   - Clique em **New → Blueprint**.
   - Selecione o repositório GitHub da plataforma Combina (o Render detecta `render.yaml` automaticamente).
   - **Confirme que o plano exibido é `Free`** (não clique em nenhum upgrade).
   - Preencha os campos marcados como `sync: false` no Blueprint:
     - `DATABASE_URL` → Pooled connection do Neon (Passo 3, com `sslmode=require&connection_limit=5`)
     - `DIRECT_URL` → Direct connection do Neon (Passo 3, sem `-pooler`, com `sslmode=require`)
     - `JWT_SECRET` → gerado no Passo 2 (`openssl rand -base64 48`)
     - `INTERNO_SEGREDO` → gerado no Passo 2 (`openssl rand -hex 24`)
     - `FRONT_URL` → provisoriamente `https://placeholder.vercel.app` (será trocado pela URL real da Vercel no Passo 7!)
     - `S3_ENDPOINT` → do Passo 4 (`https://<project-ref>.storage.supabase.co/storage/v1/s3`)
     - `S3_REGIAO` → do Passo 4 (ex.: `sa-east-1`)
     - `S3_BUCKET` → `combina-uploads`
     - `S3_ACCESS_KEY_ID` → do Passo 4
     - `S3_SECRET_ACCESS_KEY` → do Passo 4
     - `SMTP_SENHA` e `VAPID_PRIVADA` → deixe **em branco** (e-mail está em `simulado` e push desligado)
   - Se for apresentar para uma turma (~100 pessoas no mesmo Wi-Fi), ajuste também em **Environment**:
     - `THROTTLE_GLOBAL_LIMITE=2000`
     - `THROTTLE_AUTH_IP_LIMITE=600`
     - `THROTTLE_INTERNO_FATOR=50`
   - Clique em **Apply** e aguarde o build Docker + boot inicial (no primeiro boot, o `MIGRAR_NO_BOOT=1` aplica todas as migrations e popula os municípios automaticamente).
2. **[Agente]** Copie a URL gerada pelo Render (ex.: `https://combina-api.onrender.com`) e teste o health check:

```bash
export API_URL_PUBLICA="https://combina-api.onrender.com"
curl -fsS "${API_URL_PUBLICA}/saude"
```

- **O que conferir:**
  - `curl` retorna `{"status":"ok"}` com HTTP `200`.
  - Nos logs do Render aparecem `[boot] Aplicando migrations pendentes via DIRECT_URL (MIGRAR_NO_BOOT=1)...`, `All migrations have been successfully applied.` (ou `No pending migrations`) e a carga de municípios concluída sem OOM.
- **Se der erro:**
  - `Out of Memory (512 MB)`: confirme que `NODE_OPTIONS=--max-old-space-size=320` está presente em **Environment**.
  - Erro de advisory lock ou `P1001` nas migrations: confirme que `DIRECT_URL` **não** contém `-pooler` e termina com `sslmode=require`.
  - `ARMAZENAMENTO=s3 exige...`: confira se todas as 5 variáveis `S3_*` obrigatórias foram preenchidas sem espaços extras.

---

## Passo 6 — Publicar o Front na Vercel (Hobby) `[AÇÃO DO USUÁRIO + Agente]`

O arquivo `front/next.config.ts` já detecta `VERCEL=1` (desativando `output: 'standalone'` apenas na Vercel para usar o build nativo) e gera a **Content-Security-Policy** liberando automaticamente `https://` e `wss://` do domínio informado em `NEXT_PUBLIC_SOCKET_URL` / `SOCKET_URL_PUBLICA`.

1. **[AÇÃO DO USUÁRIO]** No painel da **Vercel** (`https://vercel.com/new`):
   - Clique em **Add New → Project** e importe o repositório GitHub da plataforma Combina.
   - Em **Root Directory**, clique em **Edit** e selecione **`front`**.
   - Confirme **Framework Preset: Next.js** e **Build Command: `npm run build`**.
   - Em **Environment Variables** (marque *Production* — e *Preview* se quiser), cadastre:

   **Variáveis de servidor (exclusivas do BFF/SSR — nunca vão para o navegador):**
   - `API_URL_INTERNA` = `https://combina-api.onrender.com` *(troque pela sua URL real do Render, sem barra final)*
   - `SOCKET_URL_PUBLICA` = `https://combina-api.onrender.com` *(mesma URL do Render)*
   - `SITE_URL` = *(preencha logo após o 1º deploy com a URL final da Vercel, ex.: `https://combina.vercel.app`, e faça redeploy — até lá o código usa `VERCEL_PROJECT_PRODUCTION_URL` como fallback)*
   - `INTERNO_SEGREDO` = *(exatamente o **mesmo** valor de `INTERNO_SEGREDO` gravado no Render no Passo 5)*
   - `COOKIE_SEGURO` = `true`
   - `COOKIE_SESSAO_NOME` = `sessao`

   **Variáveis públicas (`NEXT_PUBLIC_*` — embutidas no bundle do navegador):**
   - `NEXT_PUBLIC_SOCKET_URL` = `https://combina-api.onrender.com` *(mesma URL do Render; usada na CSP `connect-src` em build time)*
   - `NEXT_PUBLIC_DEMO_HABILITADA` = `0`

   - Clique em **Deploy** e aguarde a conclusão.
2. **[AÇÃO DO USUÁRIO]** Copie o domínio de produção gerado pela Vercel (ex.: `https://combina-seu-usuario.vercel.app`), adicione/atualize `SITE_URL` com esse valor em **Settings → Environment Variables** na Vercel e clique em **Redeploy** (sem cache) para embutir `SITE_URL` em sitemap, Open Graph e CSP.
3. **[Agente]** Valide saúde e cabeçalhos de segurança do front:

```bash
export FRONT_URL="https://combina-seu-usuario.vercel.app"
curl -fsS "${FRONT_URL}/api/saude"
curl -sI "${FRONT_URL}/auth/login" | grep -iE 'strict-transport|content-security-policy|x-content-type|referrer-policy'
```

- **O que conferir:**
  - `/api/saude` retorna `{"status":"ok"}`.
  - `Content-Security-Policy` contém `connect-src 'self' https://combina-api.onrender.com wss://combina-api.onrender.com ...` e `img-src 'self' data: blob: https://tile.openstreetmap.org`.
  - `Strict-Transport-Security`, `X-Content-Type-Options: nosniff` e `Referrer-Policy` presentes.
- **Se der erro:**
  - `Build failed` dizendo que não achou `package.json`: confirme que **Root Directory** está definido como `front`.
  - CSP sem o domínio do Render: confirme que `NEXT_PUBLIC_SOCKET_URL` está definida para o ambiente **Production** e refaça o **Redeploy** (variáveis `NEXT_PUBLIC_*` e `headers()` são avaliadas no build).

---

## Passo 7 — Ajustar `FRONT_URL` e CORS na API (Render) `[AÇÃO DO USUÁRIO + Agente]`

Agora que a URL definitiva do front na Vercel existe, alinhe a API no Render para que **CORS**, **WebSocket (Socket.IO)** e links de e-mail aceitem exatamente o domínio da Vercel:

1. **[AÇÃO DO USUÁRIO]** No painel do **Render → `combina-api` → Environment**:
   - Atualize `FRONT_URL` para a URL exata da Vercel (ex.: `https://combina-seu-usuario.vercel.app`, **sem barra no final**).
   - *(Opcional)* Se você usar domínio próprio ou URL de preview adicional, adicione em `CORS_ORIGENS_EXTRAS` separados por vírgula (nunca use `*`).
   - Clique em **Save Changes** (o Render reinicia a API automaticamente).
2. **[Agente]** Confirme que a API aceita a origem da Vercel no CORS e recusa origens desconhecidas:

```bash
# Origem da Vercel deve receber Access-Control-Allow-Origin: ${FRONT_URL}
curl -sI -H "Origin: ${FRONT_URL}" "${API_URL_PUBLICA}/saude" | grep -i access-control-allow-origin

# Origem desconhecida NÃO pode receber Access-Control-Allow-Origin
curl -sI -H "Origin: https://invasor.exemplo.com" "${API_URL_PUBLICA}/saude" | grep -i access-control-allow-origin || echo "OK: origem estranha bloqueada"
```

- **O que conferir:**
  - Primeira chamada retorna `access-control-allow-origin: https://combina-seu-usuario.vercel.app`.
  - Segunda chamada imprime `OK: origem estranha bloqueada`.

---

## Passo 8 — Seed da apresentação e política de `DEMO_HABILITADA` `[Agente + Usuário]`

### 8.1 Opção A — Seed completo da apresentação (recomendado para demo)

Peça ao usuário uma senha forte (`>= 12 caracteres`) para as contas de demonstração (ou gere com `openssl rand -base64 18` e informe ao usuário). O script envia as logos, capas e fotos de perfil de demonstração diretamente para o **bucket privado do Supabase Storage** via `ARMAZENAMENTO=s3`:

```bash
CONFIRMAR_SEED_PRODUCAO=SIM \
DATABASE_URL="${DATABASE_URL}" \
DIRECT_URL="${DIRECT_URL}" \
ARMAZENAMENTO="s3" \
S3_ENDPOINT="${S3_ENDPOINT}" \
S3_REGIAO="${S3_REGIAO}" \
S3_BUCKET="${S3_BUCKET}" \
S3_PREFIXO="uploads" \
S3_ACCESS_KEY_ID="${S3_ACCESS_KEY_ID}" \
S3_SECRET_ACCESS_KEY="${S3_SECRET_ACCESS_KEY}" \
S3_FORCE_PATH_STYLE="true" \
SEED_SENHA="<SENHA_FORTE_12_OU_MAIS>" \
./scripts/deploy/seed-producao.sh
```

- **O que conferir:**
  - Saída termina com `Seed de apresentação concluído.`
  - No painel do Supabase → **Storage → `combina-uploads` → `uploads/`**, aparecem as pastas `marca/` e `perfil/` com arquivos `.webp`.
- **Contas prontas (todas com a senha `SEED_SENHA`):**
  - Admin: `admin@exemplo.combina.dev`
  - Organizadores: `marina.alves@exemplo.combina.dev`, `carlos.mendonca@exemplo.combina.dev`, `juliana.costa@exemplo.combina.dev`
  - Fornecedores: `fornecedor001@exemplo.combina.dev` até `fornecedor102@exemplo.combina.dev`

### 8.2 Opção B — Banco limpo, criando apenas o primeiro administrador

```bash
(
  cd api
  npm run build
  DATABASE_URL="${DATABASE_URL}" \
  ADMIN_NOME="Administrador" \
  ADMIN_EMAIL="admin@seudominio.com.br" \
  ADMIN_SENHA="<SENHA_FORTE_12_OU_MAIS>" \
  npm run admin:criar
)
```

### 8.3 Política de segurança de `DEMO_HABILITADA` e `AGORA_DEMO` em produção

- Em produção (`NODE_ENV=production`), **`DEMO_HABILITADA=0`** (tela `/demo` e login em 1 clique `/dev/demo/*`) e **`AGORA_DEMO=0`** (simulação automática do Combina Agora) ficam **sempre desligados**.
- Mesmo que alguém altere `DEMO_HABILITADA=1` por engano no painel do Render ou da Vercel, o código em `api/src/modules/demo/service/demo.service.ts` e `front/src/lib/demo-ambiente.ts` bloqueia a rota `/demo` (HTTP `404`) e emite `[SEGURANÇA]` no log.
- Na apresentação em produção, entre pelas contas criadas no Passo 8.1 usando o fluxo real em `/auth/login`.

---

## Passo 9 — Configurar UptimeRobot Free (manter a API acordada 24/7) `[AÇÃO DO USUÁRIO]`

O Render Free hiberna Web Services após ~15 minutos sem requisições HTTP. Como o plano Free do Render oferece horas mensais suficientes para 1 serviço web 24/7 (confira o teto atual no Passo 0.2), o UptimeRobot mantém a API quente e monitora quedas:

1. No painel do **UptimeRobot** (`https://dashboard.uptimerobot.com`), clique em **+ Add New Monitor**.
2. Preencha:
   - **Monitor Type:** `HTTP(s)`
   - **Friendly Name:** `Combina API (Render)`
   - **URL (or IP):** `https://combina-api.onrender.com/vivo` *(use a URL real do Passo 5)*
   - **Monitoring Interval:** `5 minutes` *(plano Free)*
   - **Alert Contacts:** seu e-mail para receber aviso se a API cair.
3. Clique em **Create Monitor**.

- **O que conferir:**
  - Status do monitor muda para **Up (200 OK)** em até 5 minutos.
  - O endpoint `/vivo` só confirma que a API está de pé, **sem tocar no banco**, e usa `@SkipThrottle()`. Assim a API fica acordada 24/7, mas o Neon pode suspender quando ninguém usa e não gasta as horas de compute do plano grátis. Para checar API + banco (smoke test), use `/saude`, que executa `SELECT 1`. **Não** aponte o monitor para `/saude`.
- **Atenção ao compute do Neon:** pings a cada 5 minutos impedem o Neon de suspender por inatividade. **Confira no Passo 0.2 a cota mensal de compute hours do Neon Free** (se a cota mensal for menor que ~744 CU-horas, use o UptimeRobot só nos dias/horários de apresentação ou pause o monitor quando o sistema não estiver em uso).

---

## Passo 10 — Smoke test dos 5 fluxos, variáveis, operação e encerramento

### 10.1 Smoke test final (5 fluxos obrigatórios) `[Agente + Usuário]`

Valide os 5 fluxos no navegador apontando para `${FRONT_URL}`:

| # | Fluxo | Como testar | O que verificar |
|---|---|---|---|
| **1** | **Login e cookie do BFF** | Acesse `${FRONT_URL}/auth/login` e entre com `marina.alves@exemplo.combina.dev` + `SEED_SENHA`. | Redireciona para `/painel`; cookie `sessao` no domínio da Vercel tem `HttpOnly`, `Secure` e `SameSite=Lax`; recarregar mantém logado; zero erros de CSP no console. |
| **2** | **Criação de evento** | Acesse `/organizador/eventos/novo`, preencha nome, tipo, data futura, cidade/bairro e salve. | Evento aparece em `/organizador/eventos` após recarregar (prova escrita/leitura no Neon). |
| **3** | **Pedido no Combina Agora** | Acesse `/agora`, escolha um fornecedor aberto e conclua um pedido imediato. | Pedido aparece em `/agora/pedidos/<id>` com status `AGUARDANDO` e histórico salvo no banco. |
| **4** | **Chat em tempo real (WebSocket cross-domain)** | Em duas janelas (`marina.alves@exemplo.combina.dev` e `fornecedor001@exemplo.combina.dev`), abra a mesma conversa em `/conversas`. Envie texto e um anexo (imagem ou PDF). | Status mostra **"Ao vivo"**; no DevTools → Network → WS aparece `wss://<combina-api>.onrender.com/socket.io/` com status `101` autenticado por ticket único (`auth.ticket`, **sem cookie de terceiro**); mensagem chega instantaneamente; anexo abre pelo BFF sem erro. |
| **5** | **Upload e download privado (Supabase S3)** | Como `marina.alves@exemplo.combina.dev` em `/conta`, envie uma foto JPG/PNG (< 2 MB). | Upload retorna sucesso; foto carrega via `${FRONT_URL}/arquivos/perfil/<uuid>.webp` com HTTP `200`, `Content-Type: image/webp` e `X-Content-Type-Options: nosniff`; recarregar mantém a foto; tentar abrir a URL direta do objeto no Supabase Storage sem credenciais retorna erro de acesso (bucket privado). |

### 10.2 Simulação local com MinIO (antes ou depois do deploy) `[Agente]`

Para provar upload, download em streaming, bucket privado e remoção no adaptador `ARMAZENAMENTO=s3` localmente (com 512 MB de limite de RAM, `TRUST_PROXY=render` e `MIGRAR_NO_BOOT=1`):

```bash
docker compose -f docker-compose.s3-local.yml up -d --build
node scripts/deploy/testar-s3-local.mjs
docker compose -f docker-compose.s3-local.yml down -v
```

### 10.3 Tabela consolidada de variáveis de ambiente

#### API (`render.yaml` no Render Free)

| Variável | Tipo no Render | Valor em produção | Obrigatória |
|---|---|---|---|
| `NODE_ENV` | Env | `production` | Sim |
| `PORT` | Env | `4000` | Sim |
| `NODE_OPTIONS` | Env | `--max-old-space-size=320` | Sim (512 MB RAM) |
| `MIGRAR_NO_BOOT` | Env | `1` | Sim no Render Free |
| `TRUST_PROXY` | Env | `render` | Sim no Render |
| `DATABASE_URL` | Secret (`sync: false`) | `postgresql://...-pooler.../neondb?sslmode=require&connection_limit=5` | Sim |
| `DIRECT_URL` | Secret (`sync: false`) | `postgresql://.../neondb?sslmode=require` | Sim (`MIGRAR_NO_BOOT=1`) |
| `JWT_SECRET` | Secret (`sync: false`) | `openssl rand -base64 48` | Sim |
| `JWT_EXPIRES_IN` | Env | `1d` | Não (padrão `1d`) |
| `FRONT_URL` | Env (`sync: false`) | `https://seu-projeto.vercel.app` | Sim |
| `CORS_ORIGENS_EXTRAS` | Env | *(vazio ou origens extras separadas por vírgula)* | Não |
| `ARMAZENAMENTO` | Env | `s3` | Sim |
| `S3_ENDPOINT` | Env (`sync: false`) | `https://<project-ref>.storage.supabase.co/storage/v1/s3` | Sim se `s3` |
| `S3_REGIAO` | Env (`sync: false`) | `sa-east-1` *(região do projeto Supabase)* | Sim se `s3` |
| `S3_BUCKET` | Env (`sync: false`) | `combina-uploads` | Sim se `s3` |
| `S3_PREFIXO` | Env | `uploads` | Não |
| `S3_ACCESS_KEY_ID` | Secret (`sync: false`) | Chave S3 gerada no Supabase | Sim se `s3` |
| `S3_SECRET_ACCESS_KEY` | Secret (`sync: false`) | Segredo S3 gerado no Supabase | Sim se `s3` |
| `S3_FORCE_PATH_STYLE` | Env | `true` | Sim (Supabase/MinIO) |
| `EMAIL_MODO` | Env | `simulado` *(ou `smtp`)* | Não (padrão `simulado`) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USUARIO` / `SMTP_REMETENTE` / `SMTP_SEGURO` | Env | Dados do provedor SMTP | Só se `smtp` |
| `SMTP_SENHA` | Secret (`sync: false`) | Senha/API key SMTP | Só se `SMTP_USUARIO` |
| `PAGAMENTO_MODO` | Env | `simulado` | Não |
| `INTERNO_SEGREDO` | Secret (`sync: false`) | `openssl rand -hex 24` *(mesmo valor da Vercel)* | Recomendada |
| `THROTTLE_GLOBAL_LIMITE` / `THROTTLE_AUTH_IP_LIMITE` / `THROTTLE_INTERNO_FATOR` | Env | `2000` / `600` / `50` *(apresentação)* ou vazios | Não |
| `DEMO_HABILITADA` / `AGORA_DEMO` | Env | `0` / `0` | Desligados em prod |
| `VAPID_PUBLICA` / `VAPID_PRIVADA` / `VAPID_ASSUNTO` | Env / Secret | Vazios = Web Push desligado | Não |

#### Front (Vercel Hobby — Root Directory `front`)

| Variável | Escopo | Vai para o navegador? | Valor em produção | Obrigatória |
|---|---|---|---|---|
| `API_URL_INTERNA` | Servidor (BFF/SSR) | **Não** | `https://combina-api.onrender.com` | Sim |
| `SOCKET_URL_PUBLICA` | Servidor (retornada com ticket WS) | **Não** (só a URL via action) | `https://combina-api.onrender.com` | Sim |
| `SITE_URL` | Servidor (SEO, Open Graph, CSP) | **Não** | `https://seu-projeto.vercel.app` | Sim |
| `INTERNO_SEGREDO` | Servidor (cabeçalho `X-Combina-Interno`) | **Não** | Mesmo valor do Render | Recomendada |
| `COOKIE_SEGURO` | Servidor | **Não** | `true` | Sim em HTTPS |
| `COOKIE_SESSAO_NOME` | Servidor | **Não** | `sessao` | Não (padrão `sessao`) |
| `NEXT_PUBLIC_SOCKET_URL` | **Pública (`NEXT_PUBLIC_*`)** | **Sim** (bundle + CSP build) | `https://combina-api.onrender.com` | Sim |
| `NEXT_PUBLIC_DEMO_HABILITADA` | **Pública (`NEXT_PUBLIC_*`)** | **Sim** | `0` | Não (padrão `0`) |

> **Como o Socket.IO funciona entre domínios (Vercel ↔ Render):** o cookie `sessao` (`HttpOnly`, `Secure`, `SameSite=Lax`) fica preso ao domínio da Vercel. Quando o navegador abre chat, Combina Agora ou Dia D, ele chama uma Server Action no BFF da Vercel (`obterTicketChat` / `obterTicketSocket`), que usa o cookie server-side para pedir um **ticket de uso único e validade de 60 s** (`POST /chat/ticket`) na API. O navegador conecta em `wss://<combina-api>.onrender.com/socket.io/` passando `auth: { ticket }`, sem jamais expor o JWT nem depender de cookie de terceiro. A cada reconexão, um ticket novo é solicitado automaticamente.

### 10.4 Como ver logs

- **API (Render):** painel do Render → **`combina-api` → Logs** (mostra boot, migrations, erros HTTP, e-mails em `EMAIL_MODO=simulado` e avisos de segurança).
- **Front (Vercel):** painel da Vercel → projeto → **Logs** (filtre por *Runtime Logs* para ver chamadas BFF/SSR e *Build Logs* para erros de compilação).
- **Banco (Neon):** painel do Neon → **Monitoring** (conexões ativas, uso de armazenamento e horas de compute).
- **Uploads (Supabase):** painel do Supabase → **Storage → `combina-uploads`** e **Logs → Storage**.
- **Disponibilidade (UptimeRobot):** painel do UptimeRobot → monitor **`Combina API (Render)`** (histórico de tempo de resposta e eventuais quedas).

### 10.5 Rollback rápido

- **Front (Vercel):** em **Deployments**, clique nos `...` de um deploy anterior saudável → **Instant Rollback** (volta em segundos, sem rebuild).
- **API (Render):** em **Events**, localize o deploy anterior bem-sucedido (ou faça `git revert` na branch `main` e push) e clique em **Rollback to this deploy** / **Manual Deploy**.
- **Banco (Neon):** se uma migration quebrar compatibilidade, use **Branches / Restore (Point-in-Time Restore)** no console do Neon antes de subir o código anterior.

### 10.6 O que acontece se algum limite grátis estourar

Como **nenhum cartão de crédito foi cadastrado**, **não existe cobrança automática surpresa**. O que acontece é o serviço pausar ou recusar tráfego até o ciclo mensal virar:

| Serviço | O que acontece ao atingir o limite grátis | Impacto no app |
|---|---|---|
| **Render Free** | Se estourar as horas mensais grátis, o serviço Web é **suspenso** até o dia 1º do mês seguinte (ou retorna erro 503). Se estourar 512 MB de RAM, o contêiner reinicia (OOM). | A API fica indisponível (front exibe erro de conexão), **custo continua R$ 0**. |
| **Neon Free** | Ao atingir o teto de horas de compute ou 0,5 GB de armazenamento, o endpoint do banco pausa/bloqueia escritas até o próximo ciclo ou liberação de espaço. | `/saude` retorna erro 500 até o ciclo virar ou limpeza de dados, **custo continua R$ 0**. |
| **Supabase Free** | Ao atingir o teto de Storage/egress, uploads ou downloads de arquivos passam a falhar (402/429/413). Se ficar ~7 dias sem nenhum tráfego, o projeto pausa (basta clicar em *Restore* no painel). | Fotos/anexos falham, o restante do app continua, **custo continua R$ 0**. |
| **Vercel Hobby** | Ao atingir o limite mensal de bandwidth ou invocações, o projeto é pausado até o fim do ciclo. | Site fora do ar temporariamente, **custo continua R$ 0**. |
| **UptimeRobot Free** | Apenas limita número de monitores e intervalo mínimo de 5 min. | Sem cobrança. |

### 10.7 Como apagar tudo (teardown completo) `[AÇÃO DO USUÁRIO]`

Para encerrar tudo após a apresentação e não deixar nenhum recurso nem dado de teste no ar:

1. **UptimeRobot:** abra o monitor `Combina API (Render)` → **Delete**.
2. **Vercel:** abra o projeto → **Settings → General → Delete Project**.
3. **Render:** abra o serviço `combina-api` → **Settings → Delete Web Service** (e, se aplicável, **Blueprints → Delete Blueprint**).
4. **Supabase:** em **Storage → `combina-uploads`**, esvazie e apague o bucket; depois em **Project Settings → General → Delete project**.
5. **Neon:** abra o projeto `combina-mvp` → **Settings → Delete project**.
6. *(Opcional)* Revogue o acesso do Render e da Vercel em **GitHub → Settings → Applications → Authorized GitHub Apps / OAuth Apps**.
