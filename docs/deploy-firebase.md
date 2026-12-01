# Deploy do MVP no Firebase + Google Cloud (custo zero ou quase zero)

Guia passo a passo para colocar a plataforma no ar para apresentações (ex.: turma de ~100 pessoas) usando a camada gratuita do **Firebase App Hosting**, **Google Cloud Run**, **Cloud Storage** e **Neon (PostgreSQL)**.

> **Importante:** passos marcados com **[CONTA DO USUÁRIO]** exigem ação manual no navegador ou credenciais do dono da conta (login interativo, plano Blaze / cartão de crédito e criação do banco). Nunca commite `.firebaserc`, `.env.firebase` ou valores reais de segredos.

---

## Arquitetura alvo

```text
Navegador (HTTPS / WSS)
  ├── páginas, BFF, uploads, /arquivos/* ──▶ Firebase App Hosting (Next.js 16, *.hosted.app)
  │                                               └── fetch servidor-para-servidor (INTERNO_SEGREDO)
  │                                                       ▼
  └── WebSocket (/socket.io, ticket único) ────────▶ Cloud Run: combina-api (NestJS + Socket.IO, *.run.app)
                                                          ├── PostgreSQL gerenciado (Neon, sslmode=require)
                                                          ├── Cloud Storage / GCS (ARMAZENAMENTO=gcs)
                                                          └── E-mail (SMTP externo ou EMAIL_MODO=simulado)
```

### Decisões de arquitetura e custos

- **Front (Next.js 16.4 + BFF):** **Firebase App Hosting** (`firebase.json` + `front/apphosting.yaml`). O Firebase App Hosting suporta Next.js 13.5+ incluindo **Next.js 16** via adapter oficial com `output: 'standalone'`. Configurado com `minInstances: 0` (escala a zero fora de uso) e `maxInstances: 4`.
  - **Plano B pronto:** se ocorrer qualquer incompatibilidade do build no App Hosting, use o front no Cloud Run a partir de `front/Dockerfile` com rewrite pelo Firebase Hosting (`scripts/deploy/front-planob.sh` + `firebase.planob.json`).
- **API (NestJS + Socket.IO):** **Cloud Run** (`api/Dockerfile` + `api/cloudbuild.yaml` + `scripts/deploy/api.sh`), configurado com:
  - `--min-instances=0` (escala a zero) e `--max-instances=1` por padrão (mantém a presença do chat e os contadores em memória consistentes para 100 pessoas; para escalar para mais instâncias no futuro, adicione adaptador Redis ao Socket.IO);
  - `--session-affinity` e `--timeout=3600` (conexões WebSocket de até 60 min com reconexão automática);
  - `--command=node --args=dist/main.js` (cold start rápido sem rodar migrations a cada inicialização);
  - health check em `GET /saude` (e `GET /health`), verificando conexão com o banco.
- **Banco de dados:** **Neon** (PostgreSQL gerenciado, plano grátis). `DATABASE_URL` usa o endpoint com pooling (`-pooler`) e `sslmode=require`; `DIRECT_URL` usa o endpoint direto (sem `-pooler`) para `prisma migrate deploy` via `scripts/deploy/migrar.sh`. O **Cloud SQL** está documentado como alternativa ao final deste guia.
- **Uploads (portfólio, anexos do chat, foto de perfil, logo/capa e fotos do Agora):** escolhidos por `ARMAZENAMENTO=local|gcs`. Em dev continua `local` (volume `./uploads`); no Cloud Run usa `gcs` (`GCS_BUCKET`, bucket privado acessado pela conta de serviço do Cloud Run). Os arquivos continuam passando pela API com validação de magic bytes, reprocessamento `sharp`, nomes UUID e controle de acesso.
- **E-mail:** sem Mailpit em produção. Use um provedor SMTP externo (`EMAIL_MODO=smtp`, ex.: Brevo/Resend/SES) ou desligue o envio real com `EMAIL_MODO=simulado` (registra o conteúdo no Cloud Logging).
- **Segurança (CORS, cookies, `trust proxy`, WebSocket e CSP):**
  - **Cookies do BFF:** `HttpOnly`, `SameSite=Lax`, `Secure` (`COOKIE_SEGURO=true`). No App Hosting o cookie padrão `sessao` é repassado normalmente. No Plano B (Firebase Hosting clássico), use `COOKIE_SESSAO_NOME=__session` (único cookie preservado pelo CDN do Firebase Hosting).
  - **`trust proxy`:** `TRUST_PROXY=cloudrun` instrui o Express a confiar exatamente em 1 salto (Google Front End do Cloud Run), sem abrir `trust proxy` genérico.
  - **CORS e WebSocket:** restritos a `FRONT_URL` e às origens extras opcionais em `CORS_ORIGENS_EXTRAS` (ex.: `*.hosted.app` e `*.web.app`).
  - **CSP e cabeçalhos de segurança:** enviados pelo próprio `front/next.config.ts` (não há nginx na frente), liberando `connect-src` para a origem `https://` e `wss://` configurada em `NEXT_PUBLIC_SOCKET_URL`/`SOCKET_URL_PUBLICA` e `img-src` para `https://tile.openstreetmap.org`.
- **Custo estimado (turma de ~100 pessoas por poucos dias):** próximo de **R$ 0** dentro da cota mensal gratuita do Cloud Run (2 milhões de requisições, 180 mil vCPU-s, 360 mil GiB-s), Neon Free (0,5 GB), Cloud Storage (5 GB em `us-central1`) e Secret Manager (6 versões ativas gratuitas).

---

## Pré-requisitos locais

- `gcloud` CLI instalado (`gcloud version`)
- `firebase` CLI instalado (`npm i -g firebase-tools` / `firebase --version`)
- `openssl` disponível no terminal (para gerar segredos)
- Node.js 22+ (para rodar migrations/seed localmente, se optar por `MODO=local`)

---

## Passo a passo numerado

### Passo 1 — Criar projeto Firebase e ativar plano Blaze **[CONTA DO USUÁRIO]**

1. Acesse [console.firebase.google.com](https://console.firebase.google.com) e crie um projeto (ex.: `combina-eventos-mvp`).
2. **[CONTA DO USUÁRIO — CARTÃO]** Ative o plano **Blaze (pague conforme usar)** no projeto. O Firebase App Hosting, o Cloud Run e o Cloud Secret Manager exigem conta de faturamento vinculada, mesmo consumindo apenas dentro da camada gratuita.
3. Recomendado: crie um **alerta de orçamento** em *Google Cloud Console → Faturamento → Orçamentos e alertas* (ex.: US$ 5,00 com alertas em 50%, 90% e 100%).
4. No Firebase Console → **Build → Storage**, ative o Cloud Storage (região `us-central1` para ficar na cota gratuita e na mesma região do Cloud Run) ou crie um bucket dedicado no Passo 3.

### Passo 2 — Login nas CLIs e escolha do projeto **[CONTA DO USUÁRIO]**

```bash
# Login no Google Cloud e no Firebase (abre o navegador)
gcloud auth login
gcloud auth application-default login
firebase login

# Defina o ID do projeto e a região usados nos próximos passos
export GCP_PROJECT_ID="SEU-PROJETO-FIREBASE"
export GCP_REGION="us-central1"

gcloud config set project "${GCP_PROJECT_ID}"
cp .firebaserc.example .firebaserc
# Edite .firebaserc trocando SEU-PROJETO-FIREBASE pelo seu ID real (o arquivo está no .gitignore)
```

Ative as APIs necessárias no projeto:

```bash
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  storage.googleapis.com \
  firebaseapphosting.googleapis.com
```

### Passo 3 — Artifact Registry, bucket de uploads e conta de serviço

Crie o repositório Docker, o bucket privado de uploads (caso não use o bucket padrão do Firebase Storage) e uma conta de serviço dedicada para a API:

```bash
# 1. Repositório de imagens Docker
gcloud artifacts repositories create combina \
  --repository-format=docker \
  --location="${GCP_REGION}" \
  --description="Imagens Docker da plataforma Combina"

# 2. Bucket privado de uploads (o nome precisa ser globalmente único)
export GCS_BUCKET="${GCP_PROJECT_ID}-combina-uploads"
gcloud storage buckets create "gs://${GCS_BUCKET}" \
  --location="${GCP_REGION}" \
  --uniform-bucket-level-access \
  --public-access-prevention

# 3. Conta de serviço da API com privilégio mínimo (storage + leitura de segredos)
export SERVICE_ACCOUNT="combina-api-sa@${GCP_PROJECT_ID}.iam.gserviceaccount.com"
gcloud iam service-accounts create combina-api-sa \
  --display-name="Combina API (Cloud Run)"

gcloud storage buckets add-iam-policy-binding "gs://${GCS_BUCKET}" \
  --member="serviceAccount:${SERVICE_ACCOUNT}" \
  --role="roles/storage.objectAdmin"

gcloud projects add-iam-policy-binding "${GCP_PROJECT_ID}" \
  --member="serviceAccount:${SERVICE_ACCOUNT}" \
  --role="roles/secretmanager.secretAccessor"
```

### Passo 4 — Criar banco PostgreSQL no Neon **[CONTA DO USUÁRIO]**

1. Acesse [neon.tech](https://neon.tech), faça login e crie um projeto no plano **Free** (região `US East` ou `US West` / próxima de `us-central1`).
2. Copie **as duas** connection strings do painel do Neon:
   - **Pooled connection** (`DATABASE_URL`, contém `-pooler` no host): usada pela API em runtime.
   - **Direct connection** (`DIRECT_URL`, sem `-pooler`): usada pelas migrations do Prisma (`prisma migrate deploy`).
3. Confira se ambas terminam com `sslmode=require` (e, na pooled, `pgbouncer=true` ou `connection_limit=5` se quiser limitar conexões por instância):

```bash
# Exemplo de formato (NÃO commite os valores reais):
export DATABASE_URL="postgresql://USUARIO:SENHA@ep-exemplo-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&connection_limit=5"
export DIRECT_URL="postgresql://USUARIO:SENHA@ep-exemplo.us-east-2.aws.neon.tech/neondb?sslmode=require"
```

> **Alternativa — Cloud SQL:** veja a seção [Alternativa de banco: Cloud SQL](#alternativa-de-banco-cloud-sql) no final deste guia.

### Passo 5 — Cadastrar os segredos no Cloud Secret Manager

Crie os segredos uma única vez (os scripts e `front/apphosting.yaml` referenciam apenas estes nomes):

```bash
criar_segredo() {
  local nome="$1"
  local valor="$2"
  if ! gcloud secrets describe "${nome}" --project="${GCP_PROJECT_ID}" >/dev/null 2>&1; then
    gcloud secrets create "${nome}" --project="${GCP_PROJECT_ID}" --replication-policy="automatic"
  fi
  printf '%s' "${valor}" | gcloud secrets versions add "${nome}" --project="${GCP_PROJECT_ID}" --data-file=-
}

criar_segredo "COMBINA_DATABASE_URL"    "${DATABASE_URL}"
criar_segredo "COMBINA_DIRECT_URL"      "${DIRECT_URL}"
criar_segredo "COMBINA_JWT_SECRET"      "$(openssl rand -base64 48)"
criar_segredo "COMBINA_INTERNO_SEGREDO" "$(openssl rand -hex 24)"

# Opcional — apenas se for rodar o seed via Cloud Run Job (MODO=job):
# criar_segredo "COMBINA_SEED_SENHA" "EscolhaUmaSenhaForte123!"

# Opcional — apenas se EMAIL_MODO=smtp com autenticação:
# criar_segredo "COMBINA_SMTP_SENHA" "SENHA_DO_PROVEDOR_SMTP"

# Opcional — apenas se ativar Web Push:
# criar_segredo "COMBINA_VAPID_PRIVADA" "CHAVE_PRIVADA_VAPID"
```

### Passo 6 — Rodar as migrations e o seed de municípios

Com `DIRECT_URL` e `DATABASE_URL` exportados no Passo 4:

```bash
./scripts/deploy/migrar.sh
```

*(Depois que a imagem da API estiver publicada no Passo 7, também é possível rodar migrations na nuvem via Cloud Run Job com `MODO=job ./scripts/deploy/migrar.sh`.)*

### Passo 7 — Publicar a API no Cloud Run

Na primeira publicação, informe o endereço esperado do Firebase App Hosting (ou atualize `FRONT_URL` logo após criar o backend no Passo 8):

```bash
export FRONT_URL="https://combina-front--${GCP_PROJECT_ID}.us-central1.hosted.app"
# Opcional: se também usar domínio .web.app ou domínio próprio
# export CORS_ORIGENS_EXTRAS="https://${GCP_PROJECT_ID}.web.app"

# Para apresentação com ~100 pessoas no mesmo Wi-Fi, ligue MODO_APRESENTACAO=1:
export MODO_APRESENTACAO="1"

# E-mail: "simulado" (log no Cloud Logging, sem provedor externo) ou "smtp"
export EMAIL_MODO="simulado"
# Se usar SMTP real, descomente e preencha:
# export EMAIL_MODO="smtp"
# export SMTP_HOST="smtp-relay.brevo.com"
# export SMTP_PORT="587"
# export SMTP_USUARIO="seu-usuario-smtp"
# export SMTP_REMETENTE="Combina <nao-responda@seudominio.com.br>"
# export SMTP_SEGURO="false"

./scripts/deploy/api.sh
```

Anote a URL impressa ao final (ex.: `https://combina-api-xxxx-uc.a.run.app`) e confira a saúde da API:

```bash
export API_URL_PUBLICA="https://combina-api-xxxx-uc.a.run.app"
curl -s "${API_URL_PUBLICA}/saude"
# Esperado: {"status":"ok"}
```

### Passo 8 — Publicar o Front no Firebase App Hosting

1. Edite `front/apphosting.yaml` substituindo os placeholders:
   - `API_URL_INTERNA`, `SOCKET_URL_PUBLICA` e `NEXT_PUBLIC_SOCKET_URL` → valor real de `API_URL_PUBLICA`;
   - `SITE_URL` → endereço real do seu backend App Hosting (`https://combina-front--<PROJETO>.us-central1.hosted.app`).
2. Crie o backend do App Hosting (uma vez) e conceda permissão ao segredo `COMBINA_INTERNO_SEGREDO`:

```bash
# Cria o backend conectado ao repositório GitHub (ou faça pelo Firebase Console → App Hosting)
firebase apphosting:backends:create \
  --project "${GCP_PROJECT_ID}" \
  --location "${GCP_REGION}"

# Libera leitura do segredo do Secret Manager para o backend do App Hosting
firebase apphosting:secrets:grantaccess COMBINA_INTERNO_SEGREDO \
  --project "${GCP_PROJECT_ID}" \
  --backend combina-front
```

3. Faça o deploy do App Hosting a partir do código local (ou faça push na branch conectada no GitHub):

```bash
firebase deploy --only apphosting --project "${GCP_PROJECT_ID}"
```

4. Se o domínio final gerado pelo App Hosting for diferente do `FRONT_URL` informado no Passo 7, atualize `FRONT_URL` na API (sem reconstruir a imagem):

```bash
export FRONT_URL="https://URL-REAL-DO-APPHOSTING.hosted.app"
gcloud run services update combina-api \
  --project="${GCP_PROJECT_ID}" \
  --region="${GCP_REGION}" \
  --update-env-vars="FRONT_URL=${FRONT_URL}"
```

> **Plano B (caso o Next.js 16 encontre algum bloqueio no App Hosting):** rode `./scripts/deploy/front-planob.sh` com `GCP_PROJECT_ID`, `API_URL_PUBLICA` e `SITE_URL="https://${GCP_PROJECT_ID}.web.app"`. O script publica `front/Dockerfile` no Cloud Run com `COOKIE_SESSAO_NOME=__session` e configura o rewrite do Firebase Hosting via `firebase.planob.json`. Atualize `FRONT_URL` da API para `https://${GCP_PROJECT_ID}.web.app`.

### Passo 9 — Criar primeiro admin ou rodar seed da apresentação

**Opção A — Banco limpo + primeiro administrador:**

```bash
(
  cd api
  DATABASE_URL="${DATABASE_URL}" \
  ADMIN_NOME="Seu Nome" \
  ADMIN_EMAIL="admin@seudominio.com.br" \
  ADMIN_SENHA="EscolhaUmaSenhaForte123!" \
  npm run admin:criar
)
```

**Opção B — Popular banco de produção com contas e cenários de demonstração:**

```bash
CONFIRMAR_SEED_PRODUCAO=SIM \
DATABASE_URL="${DATABASE_URL}" \
DIRECT_URL="${DIRECT_URL}" \
ARMAZENAMENTO="gcs" \
GCS_BUCKET="${GCS_BUCKET}" \
GCS_PREFIXO="uploads" \
SEED_SENHA="EscolhaUmaSenhaForte123!" \
./scripts/deploy/seed-producao.sh
```

*(Também pode rodar como Cloud Run Job com `MODO=job CONFIRMAR_SEED_PRODUCAO=SIM ./scripts/deploy/seed-producao.sh`, usando `COMBINA_SEED_SENHA` no Secret Manager.)*

Contas criadas pelo seed (todas com a senha informada em `SEED_SENHA`):
- Admin: `admin@demo.combina.local`
- Organizadores: `marina.alves@demo.combina.local`, `carlos.mendonca@demo.combina.local`, `juliana.costa@demo.combina.local`
- Fornecedor principal: `fornecedor001@demo.combina.local` (+ fornecedores `002` a `102`)

### Passo 10 — Modo demo (`DEMO_HABILITADA`) e Modo apresentação

- **Modo demo do Combina Agora:** fica **desligado por padrão em produção** (`DEMO_HABILITADA=false`, `AGORA_DEMO=0`). Mesmo que alguém informe `AGORA_DEMO=1` em produção, a API ignora por segurança.
- Para **ligar temporariamente** durante a apresentação ao vivo (fornecedores demo aceitando pedidos automaticamente em 3–8 s e avançando status):

```bash
gcloud run services update combina-api \
  --project="${GCP_PROJECT_ID}" \
  --region="${GCP_REGION}" \
  --update-env-vars="AGORA_DEMO=1,DEMO_HABILITADA=true"
```

- Ao terminar a apresentação, **desligue novamente**:

```bash
gcloud run services update combina-api \
  --project="${GCP_PROJECT_ID}" \
  --region="${GCP_REGION}" \
  --update-env-vars="AGORA_DEMO=0,DEMO_HABILITADA=false"
```

- **Turma de ~100 pessoas no mesmo Wi-Fi:** o script `scripts/deploy/api.sh` com `MODO_APRESENTACAO=1` já aplica `THROTTLE_GLOBAL_LIMITE=2000`, `THROTTLE_AUTH_IP_LIMITE=600` e `THROTTLE_INTERNO_FATOR=50` (combinado com `INTERNO_SEGREDO` compartilhado entre front e API).

---

## Tabela de variáveis de ambiente

### API (Cloud Run — `combina-api`)

| Variável | Origem | Valor em produção | Observação |
|---|---|---|---|
| `NODE_ENV` | Env | `production` | Obrigatória |
| `DATABASE_URL` | Secret (`COMBINA_DATABASE_URL`) | `postgresql://...-pooler.../neondb?sslmode=require` | Pooling + TLS |
| `DIRECT_URL` | Secret (`COMBINA_DIRECT_URL`) | `postgresql://.../neondb?sslmode=require` | Só nas migrations |
| `JWT_SECRET` | Secret (`COMBINA_JWT_SECRET`) | `openssl rand -base64 48` | Obrigatória |
| `JWT_EXPIRES_IN` | Env | `1d` | Padrão |
| `FRONT_URL` | Env | `https://...hosted.app` | Links de e-mail + CORS/WS |
| `CORS_ORIGENS_EXTRAS` | Env | `https://...web.app` (opcional) | Separadas por vírgula |
| `TRUST_PROXY` | Env | `cloudrun` | 1 salto confiável (GFE) |
| `ARMAZENAMENTO` | Env | `gcs` | `local` em dev; `gcs` no Cloud Run |
| `GCS_BUCKET` | Env | `<projeto>-combina-uploads` | Obrigatória se `gcs` |
| `GCS_PREFIXO` | Env | `uploads` | Opcional |
| `EMAIL_MODO` | Env | `simulado` ou `smtp` | Sem Mailpit em produção |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_REMETENTE` / `SMTP_SEGURO` / `SMTP_USUARIO` | Env | Dados do provedor | Obrigatórias se `smtp` |
| `SMTP_SENHA` | Secret (`COMBINA_SMTP_SENHA`) | Senha/API key SMTP | Se `SMTP_USUARIO` definido |
| `PAGAMENTO_MODO` | Env | `simulado` | MVP sem cobrança real |
| `INTERNO_SEGREDO` | Secret (`COMBINA_INTERNO_SEGREDO`) | `openssl rand -hex 24` | Mesmo valor no front |
| `THROTTLE_GLOBAL_LIMITE` / `THROTTLE_AUTH_IP_LIMITE` | Env | `2000` / `600` | Modo apresentação |
| `DEMO_HABILITADA` / `AGORA_DEMO` | Env | `false` / `0` | Desligado por padrão |
| `VAPID_PUBLICA` / `VAPID_ASSUNTO` / `VAPID_PRIVADA` | Env + Secret | Opcionais | Vazio desliga Web Push |

### Front (Firebase App Hosting — `front/apphosting.yaml`)

| Variável | Origem | Availability | Valor |
|---|---|---|---|
| `API_URL_INTERNA` | Env | `BUILD`, `RUNTIME` | `https://combina-api-....run.app` |
| `SOCKET_URL_PUBLICA` | Env | `BUILD`, `RUNTIME` | `https://combina-api-....run.app` |
| `NEXT_PUBLIC_SOCKET_URL` | Env | `BUILD`, `RUNTIME` | `https://combina-api-....run.app` |
| `SITE_URL` | Env | `BUILD`, `RUNTIME` | `https://combina-front--....hosted.app` |
| `COOKIE_SEGURO` | Env | `RUNTIME` | `true` |
| `COOKIE_SESSAO_NOME` | Env | `RUNTIME` | `sessao` (`__session` no Plano B) |
| `INTERNO_SEGREDO` | Secret (`COMBINA_INTERNO_SEGREDO`) | `RUNTIME` | Mesmo valor da API |

---

## Checklist de conferência pós-deploy

1. **Saúde da API e do Front:**
   ```bash
   curl -s "${API_URL_PUBLICA}/saude"        # {"status":"ok"}
   curl -s "${FRONT_URL}/api/saude"          # {"status":"ok"}
   ```
2. **Cabeçalhos de segurança e CSP:**
   ```bash
   curl -sI "${FRONT_URL}/auth/login" | grep -iE 'strict-transport|content-security-policy|x-content-type|referrer-policy'
   ```
   Confira se `connect-src` inclui `https://...run.app` e `wss://...run.app` e `img-src` inclui `https://tile.openstreetmap.org`.
3. **Sessão (cookie do BFF):** faça login em `${FRONT_URL}/auth/login`, recarregue a página e confirme que a sessão persiste (`Set-Cookie` com `HttpOnly; Secure; SameSite=Lax`).
4. **Upload no GCS:** envie uma foto de perfil ou foto de portfólio, recarregue e confirme que a imagem carrega em `/arquivos/...` e aparece no bucket (`gcloud storage ls "gs://${GCS_BUCKET}/uploads/**"`).
5. **Chat em tempo real (WebSocket):** abra a mesma conversa em dois navegadores diferentes e confirme a entrega instantânea e o status "Ao vivo".

---

## Alternativa de banco: Cloud SQL

Caso prefira manter o PostgreSQL dentro do próprio Google Cloud em vez do Neon (atenção: **Cloud SQL não tem camada gratuita permanente** — uma instância `db-f1-micro` custa cerca de US$ 10–15/mês se ficar ligada 24h):

1. Crie a instância PostgreSQL 16 em `us-central1`:
   ```bash
   gcloud services enable sqladmin.googleapis.com
   gcloud sql instances create combina-pg \
     --database-version=POSTGRES_16 \
     --tier=db-f1-micro \
     --region="${GCP_REGION}"
   gcloud sql databases create eventos --instance=combina-pg
   gcloud sql users create eventos --instance=combina-pg --password="TROQUE-POR-SENHA-FORTE"
   ```
2. Conceda `roles/cloudsql.client` à conta de serviço `combina-api-sa`.
3. No Cloud Run (`gcloud run deploy`), adicione `--add-cloudsql-instances="${GCP_PROJECT_ID}:${GCP_REGION}:combina-pg"` e monte `DATABASE_URL` usando o Unix socket (`/cloudsql/${GCP_PROJECT_ID}:${GCP_REGION}:combina-pg`):
   ```text
   postgresql://eventos:SENHA@localhost/eventos?host=/cloudsql/SEU-PROJETO:us-central1:combina-pg
   ```
4. Para rodar migrations localmente contra o Cloud SQL, use o **Cloud SQL Auth Proxy** na porta local e execute `./scripts/deploy/migrar.sh`.
