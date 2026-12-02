# Combina

[![CI](https://github.com/Syorl/combina/actions/workflows/ci.yml/badge.svg)](https://github.com/Syorl/combina/actions/workflows/ci.yml)

O **Combina** é uma plataforma web para organizar eventos do pedido ao Dia D, conectando organizadores e fornecedores em um só lugar.
Além de busca por proximidade, comparação de propostas, contrato eletrônico, chat em tempo real e reputação nos dois sentidos, o app inclui o **Combina Agora** para pedidos imediatos e o **Link da Galera** para combinar em grupo.
O projeto adota arquitetura BFF em Next.js 16 sobre uma API NestJS 12 com PostgreSQL, WebSocket autenticado por ticket e deploy em nuvem com custo zero.

## Telas

| Busca de fornecedores (computador · tema claro) | Início do organizador (computador · tema escuro) |
|---|---|
| ![Busca de fornecedores no computador em tema claro](docs/redesign/f11-03b/busca-1280-claro.png) | ![Início do organizador no computador em tema escuro](docs/redesign/f11-03b/inicio-1280-escuro.png) |

| Combina Agora (celular · tema claro) | Pedidos do fornecedor (celular · tema escuro) |
|---|---|
| ![Combina Agora no celular em tema claro](docs/redesign/f11-03b/agora-375-claro.png) | ![Pedidos recebidos do fornecedor no celular em tema escuro](docs/redesign/f11-03c/solicitacoes-375-escuro.png) |

## Funcionalidades principais

- **Busca de fornecedores perto:** filtro por cidade, bairro (CEP ou localização do navegador, sem salvar endereço exato) e raio de atendimento, com lista, mapa (Leaflet/OpenStreetMap) e recomendações.
- **Orçamento → proposta → comparação → contrato:** solicitação dirigida, envio de propostas detalhadas, comparador lado a lado, contratação com sinal simulado, contrato eletrônico bilateral, cancelamento com regra de reembolso e pedido de mudança de data.
- **Chat em tempo real:** conversa dedicada por solicitação via WebSocket (Socket.IO) com anexos (imagem e PDF), caixa unificada, contagem de não lidas, arquivamento e modo "não perturbe".
- **Reputação nos dois sentidos:** avaliação bilateral após o evento ou pedido do Agora, com nota visível no topo, no perfil e nas solicitações (oculta até ambos avaliarem ou 14 dias; selo "Novo no Combina" abaixo de 3 avaliações).
- **Combina Agora e Link da Galera:** pedidos imediatos de fornecedores abertos hoje (busca em texto natural, ofertas relâmpago, calculadora de quantidades e acompanhamento ao vivo) e link compartilhável para a galera votar, confirmar presença e dividir a conta.
- **Combos e Moodboard:** pacotes combinados entre fornecedores parceiros e painel visual de referências por evento.
- **Dia D e gestão do evento:** orçamento com teto e gastos automáticos, checklist de tarefas, cronograma, lista de convidados com convite público/RSVP, check-in por QR Code, equipe colaborativa, ocorrências/substitutos e suporte PWA offline.
- **Painéis de fornecedor e admin:** agenda com bloqueios, pacotes, portfólio, cupons/fidelidade e métricas para fornecedores; aprovação, verificação, moderação de denúncias, monitoramento ao vivo do Agora e trilha de auditoria imutável para administradores.

## Stack

- **Front-end / BFF:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Leaflet, Socket.IO Client
- **API:** NestJS 12, Prisma 7 (`@prisma/adapter-pg`), Socket.IO 4, `class-validator`, `sharp`, PDFKit, Node 24
- **Banco de dados:** PostgreSQL 16
- **Infraestrutura e testes:** Docker, Docker Compose, Jest (unitários e integração), Playwright e `@axe-core/playwright` (e2e e acessibilidade WCAG 2.2 AA)

## Como rodar localmente (Docker Compose)

### 1. Configurar os arquivos `.env`

Copie os quatro modelos para seus respectivos `.env` (nenhum `.env` vai para o Git):

```bash
cp .env.example .env
cp api/.env.example api/.env
cp front/.env.example front/.env
cp database/.env.example database/.env
```

> No PowerShell (Windows), substitua `cp` por `Copy-Item`.

Antes de subir, edite `api/.env` e defina:
- `JWT_SECRET`: um segredo aleatório longo (ex.: `openssl rand -base64 48`);
- `SEED_SENHA`: uma senha de pelo menos 12 caracteres (usada apenas se você rodar a carga de dados de exemplo).

### 2. Subir os containers

```bash
docker compose up --build
```

Isso constrói e sobe três containers (`database`, `api` na porta `4000` e `front` na porta `3000`). No boot da API (`MIGRAR_NO_BOOT=1`), o container aplica automaticamente as migrations pendentes (`prisma migrate deploy`) e carrega os municípios do IBGE.

Verifique se tudo está de pé:
- Front-end: `http://localhost:3000`
- Saúde da API (testa o banco): `http://localhost:4000/saude` (ou `http://localhost:4000/health`)
- Keep-alive da API (sem banco): `http://localhost:4000/vivo`

Com `EMAIL_MODO=simulado` (padrão), links de recuperação de senha e e-mails aparecem em `docker compose logs api`.

### 3. Popular dados de exemplo (opcional)

Em outro terminal, com a stack rodando, carregue o cenário completo de demonstração (fornecedores, eventos, propostas, conversas e Combina Agora):

```bash
docker compose exec api npm run seed:demo
```

As contas de exemplo criadas usam **a senha definida na variável `SEED_SENHA` do seu `api/.env`**:

| Perfil | E-mail |
|---|---|
| Organizadora | `marina.alves@exemplo.combina.dev` |
| Organizador | `carlos.mendonca@exemplo.combina.dev` |
| Organizadora | `juliana.costa@exemplo.combina.dev` |
| Fornecedor | `fornecedor001@exemplo.combina.dev` *(até `fornecedor102@exemplo.combina.dev`)* |
| Administrador | `admin@exemplo.combina.dev` |

Se preferir o banco limpo apenas com um administrador (sem o seed de exemplo):

```bash
docker compose exec -e ADMIN_NOME="Administrador" -e ADMIN_EMAIL="admin@exemplo.combina.dev" -e ADMIN_SENHA="<sua-senha-forte>" api npm run admin:criar
```

### 4. Rodar testes

- **API (unitários):** `cd api && npm test`
- **API (integração, requer `docker compose --profile test up -d database-test`):** `cd api && npm run test:integration`
- **Front-end (lint e build):** `cd front && npm run lint && npm run build`
- **Ponta a ponta e acessibilidade (Playwright + axe-core em stack isolada):**

```bash
cd e2e
npm ci
npx playwright install chromium
npm run e2e
```

## Documentação

- [Resumo técnico da entrega (`docs/entrega.md`)](docs/entrega.md) — arquitetura, segurança, métricas de qualidade/testes, deploy e limitações conhecidas
- [Deploy grátis 24/7 sem cartão (`docs/deploy-gratis.md`)](docs/deploy-gratis.md) — roteiro executável usando Vercel, Render, Neon, Supabase Storage e UptimeRobot
- [Especificação funcional (`docs/especificacao.md`)](docs/especificacao.md) — regras de negócio e histórico de decisões do produto
- [Roteiro do vídeo de apresentação (`docs/apresentacao/roteiro-video.md`)](docs/apresentacao/roteiro-video.md) — fluxo completo da demonstração
