# Plataforma de Eventos — MVP

[![CI](https://github.com/Syorl/combina/actions/workflows/ci.yml/badge.svg)](https://github.com/Syorl/combina/actions/workflows/ci.yml)

Três containers independentes:

| Pasta | Container | Porta | Função |
|---|---|---|---|
| front/ | front | 3000 | Interface web (público, organizador, fornecedor, admin) |
| api/ | api | 4000 | Regras de negócio, autenticação, uploads |
| database/ | database | 5432 (interno) | PostgreSQL, migrations e seeds |

Fluxo central do MVP: evento → fornecedor → solicitação → proposta → contratação → cancelamento → avaliação.

## Rodar local
1. Copie cada `.env.example` para `.env` (em `api/.env`, troque `JWT_SECRET` por um valor aleatório)
2. `docker compose up --build`

Sobe `database`, `api` e `front`. Abra `http://localhost:3000`: cadastro, login, recuperação e redefinição de senha.
Com `EMAIL_MODO=simulado`, o link de recuperação aparece em `docker compose logs api`.

O front é um BFF (Next.js): o JWT fica só no cookie `sessao` (`httpOnly`, `sameSite=lax`, `secure` em produção),
nunca no JavaScript do navegador. O servidor do front fala com a API em `API_URL_INTERNA` (`http://api:4000`).
Para testar em produção via HTTP puro (sem HTTPS), defina `COOKIE_SEGURO=false` no ambiente do front.

Telas por perfil (após entrar, o `/painel` mostra o menu): organizador (`/organizador/eventos`, `/organizador/marketplace`,
`/organizador/contratacoes`), fornecedor (`/fornecedor/perfil`, `/fornecedor/servicos`, `/fornecedor/solicitacoes`,
`/fornecedor/contratacoes`) e admin (`/admin/fornecedores`). O cookie `Secure` só é aceito pelo navegador em `localhost` ou HTTPS;
para acessar por outro host em HTTP puro, defina `COOKIE_SEGURO=false` no ambiente do front.

A API aplica as migrations pendentes ao iniciar (`prisma migrate deploy`) e responde em
`GET http://localhost:4000/health`.

## Testes de ponta a ponta (Playwright)

Em `e2e/`, contra uma stack **isolada** (`e2e/docker-compose.e2e.yml`: projeto `combina-e2e`, portas 3300/4300, banco em memória e carga de exemplo própria; nunca toca no seu `docker compose` nem nos seus dados).

```
cd e2e
npm ci
npx playwright install chromium   # uma vez
npm run e2e                        # sobe a stack, carrega a carga, roda a suíte em 1280 e 375 px e derruba tudo
```

Iterando: `npm run stack:subir` (uma vez), `npm test` (quantas vezes quiser; `npx playwright test fluxo --project=desktop-1280`) e `npm run stack:descer`. Os segredos de teste são gerados em `e2e/.estado/` (fora do git). Com um Chromium já instalado: `E2E_CHROMIUM=/caminho/chrome npm test`. No GitHub, o workflow `.github/workflows/ci.yml` roda API (build, unitários, integração), front (lint, build) e e2e.

## API (NestJS + Prisma)

Stack: NestJS 12, Prisma 7 (adapter `pg`), Node 24.

- Schema: `api/prisma/schema.prisma`
- Migrations: `api/prisma/migrations/` (geradas pelo Prisma; a pasta `database/migrations/` não é usada pela API)

### Auth

| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| POST | `/auth/cadastro` | `nome`, `email`, `senha` (8–72), `perfil` (`ORGANIZADOR` \| `FORNECEDOR`) | 201 `{ accessToken, usuario }` · 409 e-mail já usado |
| POST | `/auth/login` | `email`, `senha` | 200 `{ accessToken, usuario }` · 401 |
| POST | `/auth/recuperar-senha` | `email` | 202 sempre (não revela se o e-mail existe) |
| POST | `/auth/redefinir-senha` | `token`, `novaSenha` | 204 · 400 link inválido/expirado |
| GET | `/auth/me` | — (`Authorization: Bearer <token>`) | 200 `usuario` · 401 |

- `ADMIN` não pode ser escolhido no cadastro público.
- O link de recuperação vale 30 minutos e só pode ser usado uma vez; pedir outro invalida o anterior.
- Com `EMAIL_MODO=simulado`, o e-mail de recuperação aparece em `docker compose logs api`.
- Rotas de auth limitadas a 5 requisições/minuto por IP.

### Autorização por perfil

`@UseGuards(JwtAuthGuard, PerfisGuard) @Perfis('ADMIN')` restringe a rota; perfil fora da lista → 403.
Rota sem `@Perfis` fica liberada (apenas autenticada, se usar `JwtAuthGuard`).

### Primeiro administrador

O cadastro público não cria `ADMIN`. Crie o primeiro com (senha de pelo menos 12 caracteres; idempotente):

```bash
docker compose exec -e ADMIN_NOME=... -e ADMIN_EMAIL=... -e ADMIN_SENHA=... api npm run admin:criar
```

### Banco de teste

```bash
docker compose --profile test up -d database-test
```

Use `DATABASE_URL_TEST=postgresql://eventos_test:eventos_test@localhost:5433/eventos_test`.
O banco não tem volume: os dados somem ao remover o container.

### Equipe do evento

O organizador (dono) convida por e-mail alguém que já tenha conta de organizador (`POST /eventos/:id/equipe/convites`; a resposta é a mesma exista a conta ou não).
O convidado aceita ou recusa em `/painel` (`GET /convites`, `POST /convites/:id/aceitar|recusar`). Membro ativo vê o evento e edita **tarefas e cronograma**;
orçamento, solicitações, contratações, pagamentos, cancelamento e chat continuam só do dono. Remover ou sair corta o acesso na hora (404). Limite: 20 membros por evento.

### Auditoria, e-mail e sessões

- **Auditoria** imutável (`registros_auditoria`; o banco recusa UPDATE e DELETE). Registra logins (ok e falha, com o e-mail só como hash), cadastro, recuperação e troca de senha,
  ações do admin, aceite de proposta, cancelamentos e mudanças de equipe, sempre com ator, alvo e IP; nunca senha, token ou texto de mensagem. Consulta: `GET /admin/auditoria`
  (só ADMIN; filtros `acao`, `atorId`, `de`, `ate`). Para novas ações: `AuditoriaService.registrar(...)` (ver o comentário da classe; `ADMIN_DENUNCIA_DECIDIDA` já existe).
- **E-mail:** `EMAIL_MODO=simulado` (padrão, escreve no log) ou `smtp` com `SMTP_HOST`, `SMTP_PORT`, `SMTP_USUARIO`, `SMTP_SENHA`, `SMTP_REMETENTE`, `SMTP_SEGURO` (veja `api/.env.example`).
  Timeouts curtos; erro de envio fica só no log e a recuperação de senha segue respondendo 202.
- **Sessões:** trocar ou redefinir a senha derruba os tokens anteriores (`POST /auth/alterar-senha` devolve uma sessão nova). O admin bloqueia/desbloqueia contas
  (`POST /admin/usuarios/:id/bloquear|desbloquear`, `GET /admin/usuarios`): conta bloqueada não loga (mensagem genérica), perde a sessão e o fornecedor some do marketplace.
- `THROTTLE_AUTH_LIMITE` (opcional, padrão 5/min) relaxa o limite das rotas de auth em testes; em produção o máximo é 100.
- **Rate limit (turma na mesma rede):** nas rotas `POST /auth/*` o limite (`THROTTLE_AUTH_LIMITE`, 5/min) vale por **IP + conta** (e-mail normalizado, só o hash fica na memória), com teto por IP de `THROTTLE_AUTH_IP_LIMITE` (60/min); o geral é `THROTTLE_GLOBAL_LIMITE` (100/min por IP). O servidor do front se identifica com `INTERNO_SEGREDO` (cabeçalho `X-Combina-Interno`) e tem o limite das rotas multiplicado por `THROTTLE_INTERNO_FATOR` (50). Valores para apresentação: `docs/deploy.md`.

### Deploy de produção

VPS Linux com Docker: `docker-compose.prod.yml` (só o nginx publica 80/443), HTTPS com Let's Encrypt, backup diário do banco e guia completo em
[`docs/deploy.md`](docs/deploy.md). Configuração em `.env.prod` (modelo em `.env.prod.example`, nunca no git).

### Portfólio e upload de imagens

O fornecedor envia até 30 fotos (`POST /fornecedores/portfolio`, multipart, até 5 MB). O tipo é conferido pelo **conteúdo** (JPG/PNG/WebP), a imagem é reprocessada com `sharp`
(sem EXIF/GPS, máx. 1920×1080, WebP + miniatura de 400 px) e guardada com nome UUID no volume `uploads` (`UPLOADS_DIR`, padrão `./uploads`). Só aparecem na loja pública as fotos com descrição
(texto alternativo) de fornecedor aprovado. Os arquivos saem por `GET /arquivos/portfolio/:uuid.webp`; no navegador, tudo passa pelo front (`/bff/portfolio` e `/arquivos/portfolio/...`),
então o token nunca vai ao JavaScript. Gestão em `/fornecedor/portfolio`.

### Localização e mapa

O organizador escolhe a cidade pelo seletor do cabeçalho (`/localizacao`): **Usar minha localização** (Geolocation do navegador, só depois do clique; a coordenada vai ao servidor só para achar a cidade e não é guardada) ou busca com autocomplete. A escolha vira o cookie `local_ibge` (código IBGE) e é o filtro padrão do marketplace, ordenado por distância ("a X km"); "Ver todas as cidades" ignora o filtro.
Fornecedor e evento informam a cidade por autocomplete (`municipioId`); o fornecedor também informa bairro (opcional) e raio de atendimento (1–500 km). Os mapas usam Leaflet com tiles do OpenStreetMap (atribuição visível, sem chave de API): marcam só o **centro da cidade** e o círculo do raio, nunca endereço.

### Chat em tempo real

Uma conversa por solicitação (organizador dono do evento e fornecedor destinatário), nas páginas da solicitação e da contratação.
O navegador conecta no WebSocket (socket.io) da API com um **ticket de uso único (60 s)** pedido por Server Action; o JWT nunca sai do servidor do front.
Variáveis: `SOCKET_URL_PUBLICA` no front (endereço público do socket; padrão do exemplo `http://localhost:4000`; vazio = mesma origem atrás de proxy)
e `FRONT_URL` na API (única origem aceita no socket). Em produção, use um proxy com upgrade de WebSocket: veja `infra/nginx/templates/default.conf.template` e `docs/deploy.md`.
Fallback sem socket: `GET/POST /solicitacoes/:id/mensagens` e `POST /solicitacoes/:id/mensagens/lidas`.

### Desenvolvimento sem Docker (em `api/`)

```bash
npm install
npx prisma dev            # Postgres local; use a URL TCP exibida como DATABASE_URL no .env
npx prisma migrate dev    # aplica/cria migrations
npm run start:dev
npm test
```
