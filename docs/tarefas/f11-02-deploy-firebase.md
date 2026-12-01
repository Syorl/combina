# Tarefa f11-02 — Preparar o deploy do MVP no Firebase / Google Cloud

Executor: Argon (Gemini 4 Neon)
Branch: `tarefa/f11-02-deploy-firebase` (a partir da `main`)
Siga o `AGENTS.md`. Relatório em `docs/tarefas/f11-02-deploy-firebase-relatorio.md`.

**Não faça deploy, não faça login e não crie recursos na nuvem.** Deixe tudo pronto para o coordenador rodar os comandos com a conta do usuário. Nunca commite segredos.

## Arquitetura alvo (custo zero ou quase zero, para uma turma de 100 pessoas)

- **Front (Next.js 16 com BFF):** Firebase App Hosting, com o arquivo `front/apphosting.yaml`.
  - Configure as variáveis de ambiente e os segredos pelo Cloud Secret Manager, citando só os nomes.
  - Confira se o Next 16 roda no App Hosting. Se não rodar, faça o plano B: o front no Cloud Run a partir do `front/Dockerfile`, com o Firebase Hosting fazendo rewrite para o serviço.
- **API (NestJS + Socket.IO):** Cloud Run, a partir do `api/Dockerfile`.
  - Configuração: min-instances 0, session affinity e timeout de 3600 s para o WebSocket do chat.
  - Faça um `cloudbuild.yaml` ou um script `scripts/deploy/api.sh`.
- **Banco:** PostgreSQL gerenciado e externo, com as migrations do Prisma rodadas por `prisma migrate deploy` num job ou script.
  - Padrão: Neon, no plano grátis. Deixe o Cloud SQL documentado como alternativa.
  - Escreva o `DATABASE_URL` com `sslmode=require` e pooling.
- **Uploads (portfólio, anexos do chat, fotos):** hoje vão para um volume local, que é efêmero no Cloud Run.
  - Crie um adaptador de armazenamento com duas implementações, escolhidas pela variável `ARMAZENAMENTO=local|gcs`: o disco local, que continua sendo o padrão no dev, e o Cloud Storage do Firebase/GCS.
  - A validação de tipo e tamanho que já existe não muda.
  - Faça testes unitários do adaptador.
- **E-mail:** em produção, sem o mailpit. Use um provedor por SMTP, configurado por variáveis de ambiente, ou desligue o envio com log.
- **CORS, cookies e URLs:** o domínio é `*.web.app` / `*.hosted.app` e a API em `*.run.app`. Confira:
  - os cookies do BFF (SameSite, Secure);
  - o `trust proxy`;
  - a origem do WebSocket;
  - o CSP.
- **Seed da apresentação:** um script que popula o banco de produção com as contas de demo. O modo demo fica desligado por padrão em produção, e o `DEMO_HABILITADA` também é documentado.

## Entregáveis

- `firebase.json`, `.firebaserc.example`, `front/apphosting.yaml`, os scripts em `scripts/deploy/`.
- `docs/deploy-firebase.md`: o passo a passo numerado, com os comandos exatos (`firebase login`, `gcloud run deploy`…) e as variáveis.
  - Marque os passos que exigem a conta do usuário: plano Blaze, cartão e login.
- Health check `/saude` na API, se ainda não existir.

## Verificação

- **API:** build, `npm test` e `npm run test:integration`, com o banco `.../eventos_test_argon`.
- **Front:** build e lint.
- **Docker:** `docker build` das duas imagens.
- **Adaptador local:** suba a stack com `ARMAZENAMENTO=local` e confira que o upload continua funcionando.

## Atualização do coordenador (01/12, 21h)

O usuário **ainda não tem projeto no Firebase**. Quem vai criar o projeto, vinculá-lo e fazer o deploy é o **Antigravity do usuário**, depois. Por isso o `docs/deploy-firebase.md` precisa servir como **roteiro executável por um agente de IA**:
- **Passo 0:** pré-requisitos.
  - Instalar `firebase-tools` e `gcloud`.
  - Fazer `firebase login` e `gcloud auth login`; o usuário confirma no navegador.
  - Criar o projeto (`firebase projects:create`).
  - Ativar o plano Blaze, que pede confirmação do usuário no console, e criar um alerta de orçamento.
  - Ativar as APIs necessárias: Cloud Run, Artifact Registry, Secret Manager, Cloud Build, Storage e App Hosting.
- **Comandos:** cada passo traz o comando exato, o que conferir na saída e o que fazer se der erro.
- **Banco:** use o Neon grátis como padrão. O usuário cria a conta, e o agente pede a connection string.
- **Segredos:** gerar com `openssl rand` e gravar com `gcloud secrets create`. Nunca em arquivo commitado.
- **Smoke test final:** login, criação de evento, pedido no Agora, chat e upload de foto. Diga o que verificar em cada um.
- **Rollback e custos:** como desfazer tudo e como evitar cobrança.
