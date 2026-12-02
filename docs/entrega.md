# Documento de Entrega — Combina

Resumo técnico consolidado para avaliação da banca: arquitetura, controles de segurança, evidências de qualidade, estratégia de deploy gratuito e limitações conhecidas.

---

## 1. Arquitetura

O sistema segue o padrão **BFF (Backend for Frontend)**: o navegador conversa com o servidor Next.js (que guarda a sessão em cookie `HttpOnly` e faz proxy de arquivos e chamadas autenticadas à API) e abre conexão direta de WebSocket com a API usando apenas um ticket temporário de uso único.

```mermaid
flowchart LR
  Nav["Navegador (Web / PWA)"]
  Front["Front + BFF (Next.js 16)"]
  Api["API (NestJS 12)"]
  Ws["WebSocket (Socket.IO)"]
  Db[("PostgreSQL 16 (Prisma 7)")]
  St[("Storage Privado (Local / S3)")]
  Mon["UptimeRobot (GET /vivo · 5 min)"]

  Nav -->|"HTTPS + cookie HttpOnly"| Front
  Front -->|"HTTP interno + Bearer JWT + X-Combina-Interno"| Api
  Nav -.->|"WSS /socket.io + ticket único (60s)"| Ws
  Ws <--> Api
  Api --> Db
  Api --> St
  Mon -->|"Keep-alive sem banco"| Api
```

### Principais componentes
- **Front / BFF (`front/`):** Next.js 16 (App Router), Server Actions e rotas `/bff/*` e `/arquivos/*` que impedem o token JWT de chegar ao JavaScript do cliente.
- **API (`api/`):** NestJS 12 com módulos de domínio isolados (`controller` → `service` → `repository`), Prisma 7 (`@prisma/adapter-pg`), agendadores (`@nestjs/schedule`), Web Push e gateway Socket.IO.
- **Banco (`database/` + `api/prisma/`):** PostgreSQL 16 gerenciado por migrations versionadas no Prisma (`prisma migrate deploy` no boot quando `MIGRAR_NO_BOOT=1`).
- **Storage (`api/src/shared/armazenamento/`):** adaptador plugável (`local`, `s3` ou `gcs`), sempre em bucket privado; uploads são validados por conteúdo (magic bytes), reprocessados com `sharp` (sem metadados EXIF/GPS) e entregues em streaming pela API.

---

## 2. Segurança aplicada

| Camada | Mecanismo aplicado |
|---|---|
| **Sessão e BFF** | JWT armazenado exclusivamente no cookie `sessao` (`HttpOnly`, `SameSite=Lax`, `Secure` em produção). No WebSocket (Socket.IO), o BFF solicita um ticket de uso único com validade de 60 s (`POST /chat/ticket`), evitando exposição de JWT e cookies de terceiros. |
| **Autorização por perfil** | `JwtAuthGuard` + `PerfisGuard` (`@Perfis('ORGANIZADOR' \| 'FORNECEDOR' \| 'ADMIN')`). O cadastro público não permite criar `ADMIN`. Rotas de demonstração (`/demo`, `/dev/demo/*`, `AGORA_DEMO`) são bloqueadas em produção (`NODE_ENV=production`). |
| **Proteção contra IDOR e privacidade** | Identidade do dono do recurso sempre lida de `request.usuario.id` no JWT. Checagem de pertencimento antes de validar estado; respostas `404` uniformes para evitar enumeração de UUIDs; filtragem de avaliações ocultadas e proteção de endereço/dados pessoais no Agora (`privacidade-pedido.ts`). |
| **Rate limit** | `@nestjs/throttler` com limite por IP + conta (hash do e-mail) em `POST /auth/*`, teto por IP, limite global, `TRUST_PROXY` restrito (nunca `true`) e multiplicador interno autenticado pelo cabeçalho `X-Combina-Interno`. |
| **CSP e cabeçalhos HTTP** | `Content-Security-Policy` emitida em runtime por `front/src/proxy.ts` (incluindo origens `https://` e `wss://` do socket sem curingas), somada a `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` e validação estrita das origens de CORS/WS. |
| **Validação de entrada** | `ValidationPipe` global (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) com DTOs em `class-validator` e validação explícita de formato UUID nas rotas públicas e Open Graph. |
| **Auditoria** | Tabela `registros_auditoria` imutável (o banco recusa `UPDATE`/`DELETE`) registrando logins, ações administrativas, aceite de proposta, cancelamentos e alterações de equipe com ator, alvo e IP. |

### Auditorias de segurança executadas
- **Passada `f9-15`** ([relatório](tarefas/f9-15-revisao-seguranca-leva-relatorio.md)): revisão de segurança das entregas f8/f9 com criação da suíte `api/tests/integration/seguranca-leva-f8-f9.spec.ts`, proteção de privacidade no Combina Agora (`privacidade-pedido.ts`), endurecimento dos convites públicos e remoção da exposição de `usuarioId` em `/favoritos`.
- **Passada `f11-06`** ([relatório](tarefas/f11-06-relatorio.md)): auditoria final sobre toda a leva f11 com correção de **1 achado de severidade alta**, **7 de severidade média** e **2 de severidade baixa** (entre eles: filtragem de avaliações ocultadas em contratações e recomendações, resposta `404` uniforme na reputação, checagem de pertencimento antes do status na avaliação do Agora, validação de UUID nas rotas de loja/OG, limites em DTOs/cache e rejeição de `*` no CORS/WS), cobertos pela suíte `api/tests/unit/seguranca-f11-06.spec.ts`.
- **Correção adicional (`f11-05`)**: fechado IDOR identificado na divisão da conta de grupos do Combina Agora (ver [`docs/levantamento-entrega.md`](levantamento-entrega.md)).

---

## 3. Qualidade e testes

Os números abaixo vêm diretamente dos relatórios de verificação em `docs/tarefas/`:

| Camada | Resultado registrado | Referência |
|---|---|---|
| **Testes unitários (API · Jest)** | **621 passando, 0 falhando** (61 suítes) | [Relatório `f11-07`](tarefas/f11-07-relatorio.md) *(616 passando na [`f11-05a`](tarefas/f11-05a-relatorio.md) e [`f11-06`](tarefas/f11-06-relatorio.md))* |
| **Testes de integração (API · Jest + Postgres)** | **518 passando, 0 falhando** (51 suítes na rodada completa) | [Relatório `f11-05a`](tarefas/f11-05a-relatorio.md) *(+ revalidações de 42/42 na [`f11-06`](tarefas/f11-06-relatorio.md) e 57/57 de uploads na [`f11-07`](tarefas/f11-07-relatorio.md))* |
| **Testes e2e (Playwright)** | 1ª rodada completa: 107 passaram, 11 falharam, 4 pulados; todos os specs com falha corrigidos e revalidados em verde (`28/28` + `4/4` em `desfazer`, `admin-agora`/`moderacao-admin` validados na `f11-05b`; 2ª rodada completa simultânea interrompida por RAM da máquina — ver relatório) | [Relatório `f11-05c`](tarefas/f11-05c-relatorio.md) e [Relatório `f11-05b`](tarefas/f11-05b-relatorio.md) |
| **Acessibilidade automatizada (`@axe-core/playwright`)** | **10 passando, 0 falhando** (`desktop-1280` e `celular-375`, temas claro e escuro, **0 violações sérias ou críticas** WCAG 2.2 AA — de 19 causas-raiz sérias no baseline para 0) | [Relatório `f9-05`](tarefas/f9-05-qualidade-relatorio.md) |
| **Build e lint** | `api`: `npm run build` ok · `front`: `npm run lint` (0 erros/warnings) e `npm run build` ok · `docker build` + simulação S3 MinIO ok | [Relatório `f9-05`](tarefas/f9-05-qualidade-relatorio.md) e [Relatório `f11-07`](tarefas/f11-07-relatorio.md) |

### Lighthouse (mobile headless · build de produção)

Medições da rodada de polimento final ([relatório `f9-05`](tarefas/f9-05-qualidade-relatorio.md)):

| Página | Performance (Antes → Depois) | Acessibilidade (Antes → Depois) | Boas práticas (Antes → Depois) | SEO (Antes → Depois) | LCP / TBT (Depois) |
|---|---:|---:|---:|---:|---|
| Home (`/`) | 97 → **99** | 88 → **100** | 100 → **100** | 100 → **100** | 1,4 s / 30 ms |
| Combina Agora (`/agora`) | 68 → **100** | 91 → **100** | 92 → **100** | 100 → **100** | 1,2 s / 50 ms |
| Cardápio (`/agora/fornecedores/<id>`) | 100 → **100** | 90 → **100** | 92 → **100** | 100 → **100** | 1,1 s / 30 ms |
| Convite Agora (`/agora/convite/<cod>`) | 100 → **100** | 88 → **100** | 100 → **100** | 100 → **100** | 1,1 s / 30 ms |
| Convite Evento (`/convite/<cod>`) | 100 → **100** | 88 → **100** | 100 → **100** | 63 → **63*** | 1,1 s / 50 ms |

*\* `/convite/[codigo]` mantém `robots: noindex, nofollow` intencional por privacidade do convite pessoal do evento.*

---

## 4. Estratégia de deploy (custo zero, sem cartão)

A publicação em nuvem foi desenhada para rodar **24/7 sem cadastrar cartão de crédito em nenhum provedor** (o roteiro inicial com Firebase App Hosting / Cloud Run foi mantido apenas como referência histórica porque o plano Blaze exige cartão):

| Camada | Serviço (plano grátis) | Papel e motivo da escolha |
|---|---|---|
| **Front / BFF** | **Vercel Hobby** | Suporte nativo a Next.js 16 (Root Directory `front`), HTTPS automático e cookies `HttpOnly; Secure; SameSite=Lax` sem exigir cartão. |
| **API + WebSocket** | **Render Free** | Executa `api/Dockerfile` via Blueprint `render.yaml` (512 MB RAM, `NODE_OPTIONS=--max-old-space-size=320`, `TRUST_PROXY=render`) com suporte a WebSocket (Socket.IO) e cota mensal sem cartão. |
| **PostgreSQL** | **Neon Free** | Banco gerenciado com conexão *pooled* (`DATABASE_URL`) para a aplicação e conexão direta (`DIRECT_URL`) para `prisma migrate deploy`, sem cartão. |
| **Uploads privados** | **Supabase Storage Free** | Bucket estritamente privado acessado pela API via protocolo S3 (`ARMAZENAMENTO=s3`, streaming), mantendo validação de magic bytes e permissões no servidor, sem cartão. |
| **Keep-alive / Monitor** | **UptimeRobot Free** | Monitor HTTP chamando `GET /vivo` a cada 5 minutos para evitar a hibernação da API no Render Free sem tocar no banco (permitindo que o Neon suspenda quando ocioso). |

O passo a passo executável completo está em [`docs/deploy-gratis.md`](deploy-gratis.md).

---

## 5. Limitações conhecidas

1. **Pagamento simulado:** a plataforma opera com `PAGAMENTO_MODO=simulado`; o fluxo de sinal, saldo e reembolso registra os estados e regras de negócio completos no banco, mas não há integração com gateway real de pagamentos (Pix/cartão).
2. **Alertas remanescentes do `npm audit --omit=dev` (explicados no [relatório `f11-06`](tarefas/f11-06-relatorio.md)):**
   - Em `front/`: **0 vulnerabilidades**.
   - Em `api/`: permanecem 4 alertas de severidade alta: 3 em `nodemailer` (`<=10.1.3`, cuja correção exige atualização major breaking para `10.6.2`; por padrão o envio de e-mail roda em `EMAIL_MODO=simulado`) e 1 em `effect` (`<=3.22.0`, dependência transitiva da CLI/configuração `@prisma/config` via `prisma@7.10.1`, não exposta a entradas de usuário e cujo `npm audit fix --force` forçaria downgrade breaking para `prisma@6.12.0`).
3. **Hibernação no Render Free:** no plano gratuito, o Render suspende a API após ~15 minutos sem tráfego HTTP; para manter a resposta imediata durante uso contínuo ou apresentação, a API depende do ping periódico do UptimeRobot em `GET /vivo` (sem consultas ao banco).
