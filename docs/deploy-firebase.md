# Roteiro executável de deploy do MVP no Firebase + Google Cloud

Este guia foi escrito para ser **executado passo a passo por um agente de IA (Antigravity)** junto com o usuário, partindo do zero (sem projeto prévio no Firebase), para colocar a plataforma no ar com **custo zero ou quase zero** para uma turma de ~100 pessoas.

---

## Protocolo para o agente executor

- **Interação com o usuário:** passos marcados com **[AÇÃO DO USUÁRIO]** exigem confirmação no navegador (login, cartão / plano Blaze, criação da conta Neon). Pause, explique exatamente o que o usuário precisa fazer e só prossiga após a confirmação.
- **Segurança obrigatória:**
  - **Nunca** escreva senhas, `DATABASE_URL`, `JWT_SECRET`, `INTERNO_SEGREDO` ou chaves em arquivos versionados pelo Git.
  - **Nunca** imprima valores de segredos em logs ou respostas no chat.
  - `.firebaserc` e `.env.firebase` já estão no `.gitignore`; nunca force `git add -f` neles.
- **Ordem rígida:** execute os passos em ordem numérica (0 → 10) e valide o bloco **"O que conferir"** antes de avançar.

---

## Arquitetura alvo

```text
Navegador (HTTPS / WSS)
  ├── páginas, BFF, uploads, /arquivos/* ──▶ Firebase App Hosting (Next.js 16.4, *.hosted.app)
  │                                               └── fetch SSR/BFF (cabeçalho X-Combina-Interno)
  │                                                       ▼
  └── WebSocket (/socket.io, ticket único) ────────▶ Cloud Run: combina-api (NestJS + Socket.IO, *.run.app)
                                                          ├── PostgreSQL gerenciado (Neon Free, sslmode=require)
                                                          ├── Cloud Storage / GCS (ARMAZENAMENTO=gcs, bucket privado)
                                                          └── E-mail (EMAIL_MODO=smtp ou simulado em log)
```

| Componente | Serviço | Configuração-chave |
|---|---|---|
| **Front (Next.js 16 + BFF)** | Firebase App Hosting (`firebase.json`, `front/apphosting.yaml`) | Next 16 suportado via adapter oficial (`output: 'standalone'`); `minInstances: 0`, `maxInstances: 4`, 512 MiB. Plano B pronto em `scripts/deploy/front-planob.sh` + `firebase.planob.json`. |
| **API (NestJS + Socket.IO)** | Google Cloud Run (`api/Dockerfile`, `api/cloudbuild.yaml`, `scripts/deploy/api.sh`) | `--min-instances=0`, `--max-instances=1`, `--session-affinity`, `--timeout=3600`, `--port=4000`, `TRUST_PROXY=cloudrun`, health check em `/saude` e `/health`. |
| **Banco** | Neon (PostgreSQL gerenciado, plano grátis) | `DATABASE_URL` com `-pooler` e `sslmode=require`; `DIRECT_URL` sem pooler para `prisma migrate deploy` (`scripts/deploy/migrar.sh`). Alternativa: Cloud SQL ao final. |
| **Uploads** | Cloud Storage privado (`ARMAZENAMENTO=gcs`) | Bucket privado acessado pela conta de serviço do Cloud Run; validações de magic bytes, `sharp` e controle de acesso permanecem na API. Em dev continua `ARMAZENAMENTO=local`. |
| **E-mail** | SMTP externo ou log (`EMAIL_MODO=simulado`) | Sem Mailpit em produção. `EMAIL_MODO=simulado` desliga envio real e grava no Cloud Logging. |
| **Segurança** | Cookies BFF, CORS, WS, `trust proxy`, CSP | Cookies `HttpOnly; Secure; SameSite=Lax`; `TRUST_PROXY=cloudrun` (1 salto GFE); CORS/WS restritos a `FRONT_URL` (+ `CORS_ORIGENS_EXTRAS`); CSP gerada por `front/next.config.ts` liberando `connect-src` para `https://`/`wss://` da API e `img-src` para OpenStreetMap. |

---

## Passo 0 — Pré-requisitos, criação do projeto Firebase, Blaze e APIs

### 0.1 Conferir e instalar as CLIs (`firebase-tools`, `gcloud`, `openssl`, `node`) `[Agente]`

```bash
node -v
openssl version
firebase --version || npm install -g firebase-tools
gcloud version
```

- **O que conferir:** Node `>= 22`, `openssl` respondendo, `firebase-tools >= 13` e `gcloud` instalado.
- **Se der erro:**
  - `gcloud: command not found`: peça ao usuário para instalar o Google Cloud SDK (`https://cloud.google.com/sdk/docs/install` ou `winget install Google.CloudSDK` no Windows / `brew install --cask google-cloud-sdk` no macOS) e reabrir o terminal.
  - `npm install -g firebase-tools` com erro de permissão (`EACCES`): rode com `npx firebase-tools` nos passos seguintes ou corrija o prefixo global do npm.

### 0.2 Autenticar no Firebase e no Google Cloud `[AÇÃO DO USUÁRIO + Agente]`

Avise o usuário que duas janelas do navegador serão abertas para login na conta Google escolhida para o projeto:

```bash
firebase login
gcloud auth login
gcloud auth application-default login
```

- **O que conferir:**
  - `firebase login:list` mostra o e-mail esperado.
  - `gcloud auth list` mostra a mesma conta marcada com `*` (`ACTIVE`).
- **Se der erro:** em ambientes sem navegador local (SSH/remoto), use `firebase login --no-localhost` e `gcloud auth login --no-launch-browser`, pedindo ao usuário para colar o código retornado.

### 0.3 Criar o projeto Firebase do zero `[Agente]`

Escolha um ID único global (6 a 30 caracteres, letras minúsculas, números e hífen — ex.: `combina-eventos-mvp-2026`):

```bash
export GCP_PROJECT_ID="combina-eventos-mvp-2026"
export GCP_REGION="us-central1"

firebase projects:create "${GCP_PROJECT_ID}" --display-name "Combina Eventos"
gcloud config set project "${GCP_PROJECT_ID}"
```

Vincule o projeto localmente (sem commitar `.firebaserc`):

```bash
cp .firebaserc.example .firebaserc
node -e 'const fs=require("fs"); fs.writeFileSync(".firebaserc", JSON.stringify({projects:{default:process.env.GCP_PROJECT_ID}}, null, 2) + "\n")'
```

- **O que conferir:**
  - `firebase projects:list` exibe `${GCP_PROJECT_ID}` na tabela.
  - `gcloud config get-value project` imprime exatamente `${GCP_PROJECT_ID}`.
- **Se der erro:**
  - `Project ID already exists` / `409`: troque o sufixo de `GCP_PROJECT_ID` (ex.: adicione 4 dígitos) e repita `firebase projects:create`.

### 0.4 Ativar plano Blaze e criar alerta de orçamento `[AÇÃO DO USUÁRIO]`

O Firebase App Hosting, o Cloud Run, o Cloud Build e o Secret Manager exigem o plano **Blaze (pague conforme usar)** — mesmo usando apenas a camada gratuita.

1. Peça ao usuário para abrir:
   `https://console.firebase.google.com/project/${GCP_PROJECT_ID}/usage/details`
2. Clicar em **Fazer upgrade / Modify plan → Blaze**, vincular a conta de faturamento (cartão) e confirmar.
3. No Google Cloud Console (`https://console.cloud.google.com/billing/budgets`), criar um **alerta de orçamento** para o projeto:
   - Valor mensal alvo: **US$ 5,00** (ou **R$ 25,00**)
   - Alertas por e-mail em **50%**, **90%** e **100%** do gasto real e previsto.
4. Peça ao usuário confirmar quando o plano Blaze estiver ativo.

Verificação pelo agente:

```bash
gcloud billing projects describe "${GCP_PROJECT_ID}" --format="value(billingEnabled)"
```

- **O que conferir:** saída exatamente `True`.
- **Se der erro:** se retornar `False` ou vazio, o faturamento ainda não foi vinculado; aguarde o usuário concluir no console.

### 0.5 Ativar as APIs necessárias no Google Cloud `[Agente]`

```bash
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  cloudbuild.googleapis.com \
  storage.googleapis.com \
  firebaseapphosting.googleapis.com \
  --project="${GCP_PROJECT_ID}"
```

Confira que todas ficaram ativas:

```bash
gcloud services list --enabled --project="${GCP_PROJECT_ID}" \
  --filter="config.name:(run.googleapis.com OR artifactregistry.googleapis.com OR secretmanager.googleapis.com OR cloudbuild.googleapis.com OR storage.googleapis.com OR firebaseapphosting.googleapis.com)" \
  --format="table(config.name)"
```

- **O que conferir:** as 6 APIs listadas sem erro.
- **Se der erro:**
  - `Billing account not found` / `FAILED_PRECONDITION`: volte ao Passo 0.4 (Blaze ainda não propagou; aguarde 1–2 minutos e repita).

---

## Passo 1 — Criar Artifact Registry, bucket privado de uploads e conta de serviço `[Agente]`

```bash
# 1. Repositório Docker no Artifact Registry
gcloud artifacts repositories create combina \
  --project="${GCP_PROJECT_ID}" \
  --repository-format=docker \
  --location="${GCP_REGION}" \
  --description="Imagens Docker da plataforma Combina"

# 2. Bucket privado no Cloud Storage para uploads (portfólio, chat, perfil, marca, Agora)
export GCS_BUCKET="${GCP_PROJECT_ID}-combina-uploads"
gcloud storage buckets create "gs://${GCS_BUCKET}" \
  --project="${GCP_PROJECT_ID}" \
  --location="${GCP_REGION}" \
  --uniform-bucket-level-access \
  --public-access-prevention

# 3. Conta de serviço exclusiva da API com privilégio mínimo
export SERVICE_ACCOUNT="combina-api-sa@${GCP_PROJECT_ID}.iam.gserviceaccount.com"
gcloud iam service-accounts create combina-api-sa \
  --project="${GCP_PROJECT_ID}" \
  --display-name="Combina API (Cloud Run)"

gcloud storage buckets add-iam-policy-binding "gs://${GCS_BUCKET}" \
  --member="serviceAccount:${SERVICE_ACCOUNT}" \
  --role="roles/storage.objectAdmin"

gcloud projects add-iam-policy-binding "${GCP_PROJECT_ID}" \
  --member="serviceAccount:${SERVICE_ACCOUNT}" \
  --role="roles/secretmanager.secretAccessor"
```

- **O que conferir:**
  - `gcloud artifacts repositories describe combina --location="${GCP_REGION}"` retorna `format: DOCKER`.
  - `gcloud storage buckets describe "gs://${GCS_BUCKET}" --format="value(location,publicAccessPrevention)"` retorna `US-CENTRAL1` e `enforced`.
- **Se der erro:**
  - `Bucket name already exists`: altere `GCS_BUCKET` acrescentando um sufixo único (ex.: `${GCP_PROJECT_ID}-uploads-01`).
  - `ALREADY_EXISTS` no repositório ou conta de serviço: já existem de tentativa anterior; siga para os comandos `add-iam-policy-binding`.

---

## Passo 2 — Criar banco PostgreSQL grátis no Neon `[AÇÃO DO USUÁRIO + Agente]`

1. Peça ao usuário para:
   - Acessar [neon.tech](https://neon.tech) e criar uma conta gratuita (Free tier — 0,5 GB, sem cartão).
   - Criar um projeto (ex.: `combina-mvp`) na região mais próxima de `us-central1` (`AWS us-east-2` ou `us-west-2`).
   - No painel do projeto Neon → **Connection Details**, copiar **duas** connection strings:
     1. **Pooled connection** (contém `-pooler` no host) → para `DATABASE_URL`.
     2. **Direct connection** (desmarque *Connection pooling*) → para `DIRECT_URL`.
2. Peça ao usuário para colar as duas strings no chat ou exportá-las no terminal (sem gravar em arquivos commitados):

```bash
# Formato esperado (ambas precisam de sslmode=require; na pooled adicione connection_limit=5):
export DATABASE_URL="postgresql://USUARIO:SENHA@ep-xxxx-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&connection_limit=5"
export DIRECT_URL="postgresql://USUARIO:SENHA@ep-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require"
```

Validação rápida do formato (sem imprimir a senha):

```bash
node -e '
for (const k of ["DATABASE_URL", "DIRECT_URL"]) {
  const u = new URL(process.env[k] || "");
  if (!u.protocol.startsWith("postgres")) throw new Error(k + " inválida");
  if (u.searchParams.get("sslmode") !== "require") throw new Error(k + " sem sslmode=require");
  console.log(k, "OK -> host:", u.host, "db:", u.pathname.slice(1));
}
'
```

- **O que conferir:** `DATABASE_URL OK -> host: ...-pooler...` e `DIRECT_URL OK -> host: ...` (sem `-pooler`).
- **Se der erro:** adicione `?sslmode=require` (ou `&sslmode=require` se já houver `?`) no fim da URL.

> **Alternativa de banco:** caso opte por **Cloud SQL** dentro do GCP, veja [Alternativa de banco: Cloud SQL](#alternativa-de-banco-cloud-sql).

---

## Passo 3 — Gerar e gravar segredos no Cloud Secret Manager `[Agente]`

Gere os segredos com `openssl rand` e grave diretamente no Secret Manager (nunca em arquivo commitado):

```bash
gravar_segredo() {
  local nome="$1"
  local valor="$2"
  if ! gcloud secrets describe "${nome}" --project="${GCP_PROJECT_ID}" >/dev/null 2>&1; then
    gcloud secrets create "${nome}" --project="${GCP_PROJECT_ID}" --replication-policy="automatic"
  fi
  printf '%s' "${valor}" | gcloud secrets versions add "${nome}" --project="${GCP_PROJECT_ID}" --data-file=-
}

gravar_segredo "COMBINA_DATABASE_URL"    "${DATABASE_URL}"
gravar_segredo "COMBINA_DIRECT_URL"      "${DIRECT_URL}"
gravar_segredo "COMBINA_JWT_SECRET"      "$(openssl rand -base64 48)"
gravar_segredo "COMBINA_INTERNO_SEGREDO" "$(openssl rand -hex 24)"

# Opcional — apenas se for usar e-mail SMTP real com autenticação (Passo 5):
# gravar_segredo "COMBINA_SMTP_SENHA" "<SENHA_SMTP>"

# Opcional — apenas se for rodar o seed via Cloud Run Job (MODO=job no Passo 7):
# gravar_segredo "COMBINA_SEED_SENHA" "<SENHA_DEMO_12_OU_MAIS_CARACTERES>"
```

- **O que conferir:**
  ```bash
  gcloud secrets list --project="${GCP_PROJECT_ID}" --format="table(name)"
  ```
  Deve listar pelo menos `COMBINA_DATABASE_URL`, `COMBINA_DIRECT_URL`, `COMBINA_JWT_SECRET` e `COMBINA_INTERNO_SEGREDO`.
- **Se der erro:**
  - `PERMISSION_DENIED`: confirme `gcloud auth list` (conta dona/editora do projeto) e que `secretmanager.googleapis.com` foi ativada no Passo 0.5.

---

## Passo 4 — Aplicar migrations do Prisma e seed de municípios `[Agente]`

```bash
./scripts/deploy/migrar.sh
```

- **O que conferir:**
  - Saída com `All migrations have been successfully applied.` (ou `No pending migrations to apply.`)
  - Seed de municípios concluído sem erro (`Migrations e municípios concluídos.`).
- **Se der erro:**
  - `P1001: Can't reach database server` ou erro de advisory lock: confirme que `DIRECT_URL` (sem `-pooler`) está exportada com `sslmode=require` e que o projeto Neon não está bloqueando conexões externas.
  - Em atualizações futuras (já com imagem publicada), é possível rodar via Cloud Run Job:
    `MODO=job SERVICE_ACCOUNT="${SERVICE_ACCOUNT}" ./scripts/deploy/migrar.sh`.

---

## Passo 5 — Publicar a API no Cloud Run `[Agente]`

Na primeira publicação, use o domínio esperado do App Hosting em `FRONT_URL` (será confirmado/atualizado no Passo 6):

```bash
export FRONT_URL="https://combina-front--${GCP_PROJECT_ID}.${GCP_REGION}.hosted.app"
# Opcional: domínios adicionais aceitos em CORS e WebSocket (separados por vírgula)
# export CORS_ORIGENS_EXTRAS="https://${GCP_PROJECT_ID}.web.app"

# Turma de ~100 pessoas no mesmo Wi-Fi (relaxa rate limit global e de auth por IP)
export MODO_APRESENTACAO="1"

# E-mail em produção (sem Mailpit):
# - "simulado" (padrão): desliga envio real e registra e-mails no Cloud Logging (zero configuração extra)
# - "smtp": envia por provedor externo (Brevo, Resend SMTP, Amazon SES, Mailgun)
export EMAIL_MODO="simulado"
# Se usar SMTP real, descomente e cadastre COMBINA_SMTP_SENHA no Passo 3:
# export EMAIL_MODO="smtp"
# export SMTP_HOST="smtp-relay.brevo.com"
# export SMTP_PORT="587"
# export SMTP_USUARIO="seu-usuario-smtp"
# export SMTP_REMETENTE="Combina <nao-responda@seudominio.com.br>"
# export SMTP_SEGURO="false"

export SERVICE_ACCOUNT="combina-api-sa@${GCP_PROJECT_ID}.iam.gserviceaccount.com"
./scripts/deploy/api.sh
```

Anote a URL impressa ao final e teste o health check:

```bash
export API_URL_PUBLICA="$(gcloud run services describe combina-api --project="${GCP_PROJECT_ID}" --region="${GCP_REGION}" --format='value(status.url)')"
echo "API_URL_PUBLICA=${API_URL_PUBLICA}"
curl -fsS "${API_URL_PUBLICA}/saude"
```

- **O que conferir:**
  - `curl` retorna `{"status":"ok"}` com HTTP 200.
  - No detalhe do serviço: `min-instances=0`, `timeout=3600`, `session-affinity` habilitada.
- **Se der erro:**
  - Falha no build (`gcloud builds submit`): leia o log exibido no link do Cloud Build. Se erro de permissão da conta padrão do Cloud Build no Artifact Registry, conceda `roles/artifactregistry.writer` à conta de serviço do Cloud Build.
  - Container não sobe na porta 4000 (`failed to start and then listen`): inspecione os logs:
    ```bash
    gcloud run services logs read combina-api --project="${GCP_PROJECT_ID}" --region="${GCP_REGION}" --limit=50
    ```
    Causas comuns: segredo ausente no Secret Manager ou `DATABASE_URL` inválida.

---

## Passo 6 — Publicar o Front no Firebase App Hosting `[Agente]`

> **Compatibilidade:** o Firebase App Hosting suporta **Next.js 16** nativamente (com `output: 'standalone'` já configurado em `front/next.config.ts`). Se o deploy falhar por qualquer limitação temporária do builder, siga o **Plano B** logo abaixo.

### 6.1 Criar o backend do App Hosting (primeira vez)

```bash
firebase apphosting:backends:create \
  --project="${GCP_PROJECT_ID}" \
  --location="${GCP_REGION}" \
  --backend="combina-front"
```

*(Se o comando pedir conexão ao GitHub, o usuário pode autorizar no navegador ou escolher deploy a partir do código local via CLI.)*

Conceda ao backend acesso ao segredo `COMBINA_INTERNO_SEGREDO`:

```bash
firebase apphosting:secrets:grantaccess COMBINA_INTERNO_SEGREDO \
  --project="${GCP_PROJECT_ID}" \
  --backend="combina-front"
```

### 6.2 Preencher as URLs reais em `front/apphosting.yaml`

Descubra o domínio real do backend criado:

```bash
export FRONT_URL="https://$(firebase apphosting:backends:get combina-front --project="${GCP_PROJECT_ID}" --json | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.result?.uri || d.uri || "")')"
echo "FRONT_URL=${FRONT_URL}"
```

Atualize em `front/apphosting.yaml` (sem alterar a referência `secret: COMBINA_INTERNO_SEGREDO`):
- `API_URL_INTERNA` → `${API_URL_PUBLICA}`
- `SOCKET_URL_PUBLICA` → `${API_URL_PUBLICA}`
- `NEXT_PUBLIC_SOCKET_URL` → `${API_URL_PUBLICA}`
- `SITE_URL` → `${FRONT_URL}`

### 6.3 Fazer o deploy do front e alinhar `FRONT_URL` na API

```bash
firebase deploy --only apphosting --project="${GCP_PROJECT_ID}"

# Garante que CORS e WebSocket da API aceitam exatamente o domínio publicado do front
gcloud run services update combina-api \
  --project="${GCP_PROJECT_ID}" \
  --region="${GCP_REGION}" \
  --update-env-vars="FRONT_URL=${FRONT_URL}"
```

Verifique saúde e cabeçalhos de segurança:

```bash
curl -fsS "${FRONT_URL}/api/saude"
curl -sI "${FRONT_URL}/auth/login" | grep -iE 'strict-transport|content-security-policy|x-content-type|referrer-policy'
```

- **O que conferir:**
  - `/api/saude` retorna `{"status":"ok"}`.
  - `Content-Security-Policy` inclui `connect-src 'self' https://combina-api-...run.app wss://combina-api-...run.app` e `img-src 'self' data: blob: https://tile.openstreetmap.org`.
  - `Strict-Transport-Security`, `X-Content-Type-Options: nosniff` e `Referrer-Policy` presentes.
- **Se der erro:**
  - Erro de build no App Hosting com Next 16: execute o **Plano B** abaixo.

### Plano B — Front no Cloud Run + Firebase Hosting rewrite (só se App Hosting falhar)

```bash
export SITE_URL="https://${GCP_PROJECT_ID}.web.app"
./scripts/deploy/front-planob.sh

# Atualize FRONT_URL na API para o domínio .web.app:
gcloud run services update combina-api \
  --project="${GCP_PROJECT_ID}" \
  --region="${GCP_REGION}" \
  --update-env-vars="FRONT_URL=${SITE_URL}"
```

> **Atenção no Plano B:** o CDN do Firebase Hosting clássico descarta todos os cookies exceto `__session`. O script `front-planob.sh` já configura `COOKIE_SESSAO_NOME=__session` automaticamente.

---

## Passo 7 — Popular contas da apresentação (Seed) e política do modo demo `[Agente]`

### 7.1 Opção A — Seed completo da apresentação (recomendado para demo com a turma)

Peça ao usuário uma senha forte (`>= 12 caracteres`) para as contas de demonstração (ou gere uma com `openssl rand -base64 18` e informe ao usuário):

```bash
CONFIRMAR_SEED_PRODUCAO=SIM \
DATABASE_URL="${DATABASE_URL}" \
DIRECT_URL="${DIRECT_URL}" \
ARMAZENAMENTO="gcs" \
GCS_BUCKET="${GCS_BUCKET}" \
GCS_PREFIXO="uploads" \
SEED_SENHA="<SENHA_FORTE_12_OU_MAIS>" \
./scripts/deploy/seed-producao.sh
```

- **O que conferir:**
  - Saída termina com `CARGA DE DEMONSTRAÇÃO DO VÍDEO CONCLUÍDA COM SUCESSO`.
  - Imagens de marca e perfil de demo gravadas no bucket:
    ```bash
    gcloud storage ls "gs://${GCS_BUCKET}/uploads/perfil/" | head -5
    ```
- **Se der erro:**
  - `Could not load the default credentials`: rode `gcloud auth application-default login` (ou use `MODO=job` cadastrando `COMBINA_SEED_SENHA` no Secret Manager).

Contas prontas (todas com a senha `SEED_SENHA`):
- Admin: `admin@exemplo.combina.dev`
- Organizadores: `marina.alves@exemplo.combina.dev`, `carlos.mendonca@exemplo.combina.dev`, `juliana.costa@exemplo.combina.dev`
- Fornecedores: `fornecedor001@exemplo.combina.dev` até `fornecedor102@exemplo.combina.dev`

### 7.2 Opção B — Apenas criar o primeiro administrador (banco limpo, sem dados demo)

```bash
(
  cd api
  DATABASE_URL="${DATABASE_URL}" \
  ADMIN_NOME="Administrador" \
  ADMIN_EMAIL="admin@seudominio.com.br" \
  ADMIN_SENHA="<SENHA_FORTE_12_OU_MAIS>" \
  npm run admin:criar
)
```

### 7.3 Política de segurança de `DEMO_HABILITADA` e `AGORA_DEMO` em produção

- Em produção (`NODE_ENV=production`), tanto **`DEMO_HABILITADA`** (tela `/demo` e endpoints `/dev/demo/*` de login em 1 clique) quanto **`AGORA_DEMO`** (simulação automática do Combina Agora) ficam **desligados por padrão** (`DEMO_HABILITADA=0`, `AGORA_DEMO=0`).
- Por trava de segurança no código (`api/src/modules/demo/service/demo.service.ts` e `front/src/lib/demo-ambiente.ts`), mesmo que `DEMO_HABILITADA=1` seja definido por engano com `NODE_ENV=production`, a rota `/demo` e os endpoints `/dev/demo/*` **continuam respondendo `404`** e a API emite um alerta `[SEGURANÇA]` no log.
- Em produção, demonstre usando as contas do `seed-producao.sh` pelo fluxo real de `/auth/login`. Para usar a tela `/demo` em 1 clique, rode em ambiente de staging/dev (`NODE_ENV=development` ou `APP_ENV=staging` com `DEMO_HABILITADA=1`).

---

## Passo 8 — Smoke test final (5 fluxos obrigatórios) `[Agente + Usuário]`

Execute e valide **cada um** dos 5 fluxos abaixo no navegador (ou via Playwright apontando para `${FRONT_URL}`):

| # | Fluxo | Como testar | O que verificar |
|---|---|---|---|
| **1** | **Login e cookie do BFF** | Acesse `${FRONT_URL}/auth/login` e entre com `marina.alves@exemplo.combina.dev` + `SEED_SENHA`. | Redireciona para `/painel`; cookie `sessao` (ou `__session` no Plano B) tem `HttpOnly`, `Secure` e `SameSite=Lax`; recarregar a página mantém logado; zero erros de CSP no console. |
| **2** | **Criação de evento** | Acesse `/organizador/eventos/novo`, preencha nome, tipo, data futura, cidade/bairro e salve. | Evento criado aparece em `/organizador/eventos` após recarregar (prova escrita/leitura no Neon). |
| **3** | **Pedido no Combina Agora** | Acesse `/agora`, selecione um fornecedor aberto e conclua um pedido imediato. | Pedido aparece em `/agora/pedidos/<id>` com status `AGUARDANDO` e histórico gravado no banco. |
| **4** | **Chat em tempo real (WebSocket)** | Em duas janelas/perfis (`marina.alves@exemplo.combina.dev` e `fornecedor001@exemplo.combina.dev`), abra a mesma conversa em `/conversas`. Envie uma mensagem de texto e um anexo (imagem ou PDF). | Status mostra **"Ao vivo"**; no DevTools → Network → WS aparece conexão `wss://<combina-api>.run.app/socket.io/` com status `101`; mensagem chega instantaneamente na outra aba; anexo abre sem erro. |
| **5** | **Upload de foto (GCS)** | Como `marina.alves@exemplo.combina.dev` em `/conta` (foto de perfil) ou `fornecedor001@exemplo.combina.dev` em `/fornecedor/portfolio`, envie uma imagem JPG/PNG (< 2 MB / 5 MB). | Upload retorna sucesso; imagem carrega via `/arquivos/perfil/...` ou `/arquivos/portfolio/...` com HTTP `200` e `Content-Type: image/webp`; recarregar a página mantém a foto; `gcloud storage ls "gs://${GCS_BUCKET}/uploads/**"` mostra o novo objeto `.webp`. |

---

## Passo 9 — Tabela consolidada de variáveis de ambiente

### API (`combina-api` no Cloud Run)

| Variável | Tipo | Valor em produção | Obrigatória |
|---|---|---|---|
| `NODE_ENV` | Env | `production` | Sim |
| `DATABASE_URL` | Secret (`COMBINA_DATABASE_URL`) | `postgresql://...-pooler.../neondb?sslmode=require&connection_limit=5` | Sim |
| `DIRECT_URL` | Secret (`COMBINA_DIRECT_URL`) | `postgresql://.../neondb?sslmode=require` | Migrations |
| `JWT_SECRET` | Secret (`COMBINA_JWT_SECRET`) | `openssl rand -base64 48` | Sim |
| `JWT_EXPIRES_IN` | Env | `1d` | Não (padrão `1d`) |
| `FRONT_URL` | Env | `https://combina-front--<PROJETO>.us-central1.hosted.app` | Sim |
| `CORS_ORIGENS_EXTRAS` | Env | `https://<PROJETO>.web.app` | Não |
| `TRUST_PROXY` | Env | `cloudrun` | Sim no Cloud Run |
| `ARMAZENAMENTO` | Env | `gcs` (`local` em dev) | Sim no Cloud Run |
| `GCS_BUCKET` | Env | `<PROJETO>-combina-uploads` | Sim se `gcs` |
| `GCS_PREFIXO` | Env | `uploads` | Não |
| `EMAIL_MODO` | Env | `simulado` ou `smtp` | Não (padrão `simulado`) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_REMETENTE` / `SMTP_SEGURO` / `SMTP_USUARIO` | Env | Dados do provedor SMTP | Sim se `smtp` |
| `SMTP_SENHA` | Secret (`COMBINA_SMTP_SENHA`) | Senha/API key do provedor SMTP | Se `SMTP_USUARIO` |
| `PAGAMENTO_MODO` | Env | `simulado` | Não |
| `INTERNO_SEGREDO` | Secret (`COMBINA_INTERNO_SEGREDO`) | `openssl rand -hex 24` (mesmo do front) | Recomendada |
| `THROTTLE_GLOBAL_LIMITE` / `THROTTLE_AUTH_IP_LIMITE` | Env | `2000` / `600` (apresentação) | Não |
| `DEMO_HABILITADA` / `AGORA_DEMO` | Env | `0` / `0` | Desligados em prod |

### Front (`front/apphosting.yaml` no Firebase App Hosting)

| Variável | Tipo | Availability | Valor |
|---|---|---|---|
| `API_URL_INTERNA` | Env | `BUILD`, `RUNTIME` | `https://combina-api-...run.app` |
| `SOCKET_URL_PUBLICA` | Env | `BUILD`, `RUNTIME` | `https://combina-api-...run.app` |
| `NEXT_PUBLIC_SOCKET_URL` | Env | `BUILD`, `RUNTIME` | `https://combina-api-...run.app` |
| `SITE_URL` | Env | `BUILD`, `RUNTIME` | `https://combina-front--...hosted.app` |
| `COOKIE_SEGURO` | Env | `RUNTIME` | `true` |
| `COOKIE_SESSAO_NOME` | Env | `RUNTIME` | `sessao` (`__session` no Plano B) |
| `INTERNO_SEGREDO` | Secret (`COMBINA_INTERNO_SEGREDO`) | `RUNTIME` | Mesmo valor da API |

---

## Passo 10 — Rollback, controle de custos e como desfazer tudo

### 10.1 Rollback rápido (sem rebuild)

- **API no Cloud Run:** liste as revisões e devolva 100% do tráfego à revisão anterior saudável:
  ```bash
  gcloud run revisions list --service=combina-api --project="${GCP_PROJECT_ID}" --region="${GCP_REGION}"
  gcloud run services update-traffic combina-api \
    --project="${GCP_PROJECT_ID}" \
    --region="${GCP_REGION}" \
    --to-revisions="combina-api-<REVISAO-ANTERIOR>=100"
  ```
- **Front no Firebase App Hosting:** no Firebase Console → **App Hosting → `combina-front` → Rollouts**, clique nos 3 pontos do rollout anterior saudável → **Roll back**.
- **Banco (se uma migration quebrou compatibilidade):** restaure o ponto no tempo (*Branching / Point-in-time restore*) no console do Neon antes de apontar o código antigo.

### 10.2 Como evitar cobrança inesperada

1. **Escala a zero:** tanto o `combina-api` (`--min-instances=0`) quanto o `front/apphosting.yaml` (`minInstances: 0`) consomem **zero CPU/RAM quando ninguém está usando**.
2. **Teto de instâncias:** `--max-instances=1` na API e `maxInstances: 4` no front impedem multiplicação descontrolada sob tráfego inesperado.
3. **Limpeza de imagens antigas no Artifact Registry:** após vários deploys, remova tags antigas para ficar bem abaixo de 0,5 GB gratuitos:
   ```bash
   gcloud artifacts docker images list "${GCP_REGION}-docker.pkg.dev/${GCP_PROJECT_ID}/combina" --include-tags
   ```
4. **Depois da apresentação:** se o sistema ficar no ar sem a turma no mesmo Wi-Fi, volte os limites padrão de rate limit removendo `THROTTLE_GLOBAL_LIMITE` e `THROTTLE_AUTH_IP_LIMITE`:
   ```bash
   gcloud run services update combina-api --project="${GCP_PROJECT_ID}" --region="${GCP_REGION}" \
     --remove-env-vars="THROTTLE_GLOBAL_LIMITE,THROTTLE_AUTH_IP_LIMITE"
   ```
5. **Alerta de orçamento:** mantenha o orçamento de US$ 5,00 ativo (Passo 0.4).

### 10.3 Como desfazer tudo (teardown completo)

Para remover todos os recursos criados na nuvem após a apresentação e garantir **custo estritamente R$ 0**:

```bash
# 1. Remover backend do Firebase App Hosting (e/ou serviço front do Plano B)
firebase apphosting:backends:delete combina-front --project="${GCP_PROJECT_ID}" --location="${GCP_REGION}" || true
gcloud run services delete combina-front --project="${GCP_PROJECT_ID}" --region="${GCP_REGION}" --quiet || true

# 2. Remover serviço e jobs da API no Cloud Run
gcloud run services delete combina-api --project="${GCP_PROJECT_ID}" --region="${GCP_REGION}" --quiet || true
gcloud run jobs delete combina-migrar --project="${GCP_PROJECT_ID}" --region="${GCP_REGION}" --quiet || true
gcloud run jobs delete combina-seed-demo --project="${GCP_PROJECT_ID}" --region="${GCP_REGION}" --quiet || true

# 3. Apagar todos os arquivos e o bucket de uploads
gcloud storage rm --recursive "gs://${GCS_BUCKET}" || true

# 4. Apagar repositório Docker do Artifact Registry
gcloud artifacts repositories delete combina --project="${GCP_PROJECT_ID}" --location="${GCP_REGION}" --quiet || true

# 5. Apagar segredos do Secret Manager
for s in COMBINA_DATABASE_URL COMBINA_DIRECT_URL COMBINA_JWT_SECRET COMBINA_INTERNO_SEGREDO COMBINA_SMTP_SENHA COMBINA_SEED_SENHA COMBINA_VAPID_PRIVADA; do
  gcloud secrets delete "${s}" --project="${GCP_PROJECT_ID}" --quiet || true
done

# 6. Apagar conta de serviço
gcloud iam service-accounts delete "combina-api-sa@${GCP_PROJECT_ID}.iam.gserviceaccount.com" --project="${GCP_PROJECT_ID}" --quiet || true

# 7. (Opcional) Encerrar o projeto inteiro no GCP/Firebase:
# gcloud projects delete "${GCP_PROJECT_ID}"
```

Por fim, no painel do **Neon**, apague o projeto `combina-mvp` (ou deixe-o no plano gratuito, que entra em suspensão automática por inatividade).

---

## Alternativa de banco: Cloud SQL

Caso prefira manter o PostgreSQL dentro do próprio Google Cloud em vez do Neon (atenção: **Cloud SQL não tem camada gratuita permanente** — uma instância `db-f1-micro` custa cerca de US$ 10–15/mês ligada 24h):

1. Ative a API e crie a instância PostgreSQL 16 em `us-central1`:
   ```bash
   gcloud services enable sqladmin.googleapis.com --project="${GCP_PROJECT_ID}"
   gcloud sql instances create combina-pg \
     --project="${GCP_PROJECT_ID}" \
     --database-version=POSTGRES_16 \
     --tier=db-f1-micro \
     --region="${GCP_REGION}"
   gcloud sql databases create eventos --instance=combina-pg --project="${GCP_PROJECT_ID}"
   gcloud sql users create eventos --instance=combina-pg --project="${GCP_PROJECT_ID}" --password="<SENHA_FORTE>"
   ```
2. Conceda `roles/cloudsql.client` à conta de serviço `combina-api-sa`.
3. No Cloud Run, adicione `--add-cloudsql-instances="${GCP_PROJECT_ID}:${GCP_REGION}:combina-pg"` e use a `DATABASE_URL` por Unix socket:
   ```text
   postgresql://eventos:<SENHA>@localhost/eventos?host=/cloudsql/<PROJETO>:us-central1:combina-pg
   ```
4. Para rodar migrations localmente contra o Cloud SQL, abra o **Cloud SQL Auth Proxy** na porta local e execute `./scripts/deploy/migrar.sh`.
