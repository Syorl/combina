# Tarefa f1-01 — Esqueleto do front + telas de autenticação

Executor: Sonnet

Branch: `tarefa/f1-01-front-auth`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f1-01-front-auth-relatorio.md`.

## Objetivo
`docker compose up --build` sobe os três containers e o usuário consegue se cadastrar, entrar,
recuperar e redefinir a senha pelo navegador em `http://localhost:3000`.

## Stack
- Next.js estável mais recente (App Router, TypeScript estrito, `src/`), Tailwind CSS.
- Sem biblioteca de componentes pesada nem gerenciador de estado; formulários com Server Actions.
- Mantenha a estrutura de pastas que já existe em `front/src` (`app/auth`, `components`, `features/auth`, `lib`, `services`, `types`...).

## Segurança (obrigatório)
- **O JWT nunca vai para o JavaScript do navegador.** O front funciona como BFF: Server Actions / Route Handlers
  chamam a API pelo servidor e guardam o token num cookie `httpOnly`, `sameSite=lax`, `secure` em produção,
  com expiração alinhada ao `JWT_EXPIRES_IN`. Nada de `localStorage`/`sessionStorage`.
- URL da API: `API_URL_INTERNA` (servidor, ex.: `http://api:4000` no compose). Remova o uso de
  `NEXT_PUBLIC_API_URL` se nenhum código do navegador precisar dele.
- Rotas autenticadas protegidas no servidor (middleware ou layout que valida o cookie chamando `GET /auth/me`).
- Mensagens de erro da API exibidas de forma amigável; nunca mostrar stack ou corpo bruto.

## Telas (em português)
- `/auth/cadastro`: nome, e-mail, senha, perfil (Organizador / Fornecedor). Sucesso → entra e vai para `/painel`.
- `/auth/login`: e-mail e senha. Sucesso → `/painel`.
- `/auth/esqueci-senha`: e-mail → mostra sempre a mensagem genérica que a API devolve.
- `/auth/redefinir-senha?token=...`: nova senha + confirmação → sucesso leva ao login com aviso.
- `/painel`: protegida; mostra nome, e-mail e perfil (de `/auth/me`) e botão Sair (apaga o cookie).
- `/`: página inicial simples com links para entrar/cadastrar.
- Acessível: labels nos campos, foco visível, estados de carregando/erro, funciona em largura de celular.

## Docker
- `front/Dockerfile` multi-stage com `node:24-alpine`, `output: 'standalone'`, usuário não-root, `EXPOSE 3000`, healthcheck.
- `docker-compose.yml`: remova o `profiles: ["front"]` do serviço `front`; `depends_on` da api com `service_healthy` (já existe).
- `front/.env.example` com `API_URL_INTERNA=http://api:4000`; atualize o README (seção "Rodar local").
- O link de recuperação enviado pela API já aponta para `FRONT_URL/auth/redefinir-senha?token=...`.

## Fora do escopo
Telas de domínio (eventos, fornecedores etc.), alterações na API (se precisar de algo nela, registre em "Dúvidas").

## Pronto quando
- `npm run build` e `npm run lint` passam em `front/`; `npm run build` e `npm test` continuam passando em `api/`.
- `docker compose up --build -d` sobe `database`, `api` e `front` healthy.
- Fluxo testado no navegador (pode usar o Playwright do MCP_DOCKER ou manual): cadastro → painel → sair → login →
  esqueci a senha (link no `docker compose logs api`) → redefinir → login com a senha nova.
- Relatório indica o cookie usado e confirma que o token não aparece no JS do navegador.
