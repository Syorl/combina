# Protocolo de trabalho (coordenador + workers)

Este repositório é desenvolvido por agentes orquestrados no Orca (detalhes em `docs/orquestracao.md`):
- **Coordenador (Claude Opus)** planeja e revisa. Escreve os pedidos em `docs/tarefas/<id>.md`.
- **Workers** implementam o pedido e entregam um relatório curto:
  - **Antigravity**: regras de negócio da API.
  - **Sonnet (Claude Code)**: as áreas do Claude (segurança, front-end, Docker).
  - **OpusDesign (Claude Code, Opus)**: design e experiência do front — telas novas, sistema visual, animações e
    refinamento de UX em `front/`. Trabalha em tarefas separadas das do Sonnet (nunca as mesmas telas ao mesmo tempo).
  - **Argon (Antigravity, Gemini 4 Argon)**: ajuda o Sonnet no front (`front/`, service worker), em telas que não
    estejam com o Sonnet nem com o OpusDesign. Não mexe em auth, guards, Docker nem compose.

**Idioma: tudo em português do Brasil** — respostas no terminal, raciocínio exibido, relatórios, commits,
comentários e documentação. Só nomes técnicos (bibliotecas, comandos, APIs) ficam no original.

Cada pedido traz no topo `Executor:` e `Branch:`. Execute só pedidos endereçados a você.
Ao terminar, responda no terminal só `CONCLUÍDO <id>` ou `BLOQUEADO <id>: motivo`.

## Divisão de responsabilidades

| Área | Responsável |
|---|---|
| Segurança: auth, guards, permissões, segredos, revisão de segurança | Claude |
| Front-end (`front/`) | Claude |
| Docker: Dockerfiles, `docker-compose.yml`, `infra/` | Claude |
| Regras de negócio da API: módulos de domínio, schema/migrations, DTOs, testes | Antigravity |
| Documentação de domínio (`docs/especificacao.md`) | Antigravity |

O Antigravity **não altera** arquivos das áreas do Claude (`src/shared/guards/`, `src/modules/auth/`,
`src/shared/utils/senha.ts`/`token.ts`, `front/`, `Dockerfile`s, `docker-compose.yml`, `infra/`).
Se precisar de algo nelas (ex.: um guard novo, uma variável no compose), registre em "Dúvidas" no relatório.
Pode **usar** o que já existe (ex.: `@UseGuards(JwtAuthGuard, PerfisGuard)`).

## Ao receber "execute docs/tarefas/<id>.md"

1. Leia este arquivo e o pedido inteiro antes de mexer em qualquer coisa.
2. Crie a branch indicada no pedido a partir da `main` (`git switch -c <branch> main`). Nunca commite na `main`.
   Em pedido de correção (`<id>-correcoes.md`), continue na branch original da tarefa.
3. Implemente **só** o que o pedido descreve. Se algo estiver ambíguo ou exigir decisão de negócio,
   não invente: registre em "Dúvidas" no relatório e siga com o resto.
4. Antes de terminar, em `api/`, rode e faça passar:
   - `npm run build`
   - `npm test`
   - qualquer comando extra listado em "Pronto quando" no pedido
5. Faça commits pequenos na branch, com mensagem em português no formato `tipo: descrição`
   (`feat`, `fix`, `test`, `docs`, `chore`).
6. Escreva o relatório em `docs/tarefas/<id>-relatorio.md` (formato abaixo), commite e pare.
   Não faça merge nem push.

## Formato do relatório (máximo ~40 linhas)

```
# Relatório <id>
Branch: <nome>
Status: concluído | parcial | bloqueado

## Feito
- <item do pedido> → <arquivos principais>

## Verificação
- build: ok/falhou
- testes: <n> passando, <n> falhando
- extras: <comando> → <resultado>

## Desvios do pedido
- <o que foi feito diferente e por quê> (ou "nenhum")

## Dúvidas
- <decisões que ficaram para o Claude/usuário> (ou "nenhuma")
```

O relatório é o que o Claude lê primeiro; seja objetivo e não cole código nele.

## Convenções do código

- API em `api/`: NestJS 12 + Prisma 7 (adapter `pg`), TypeScript estrito, CommonJS com `module: nodenext`.
- Código, nomes e mensagens em **português** (ex.: `UsuariosRepository`, `buscarPorEmail`, `criadoEm`).
- Cada módulo em `src/modules/<nome>/{controller,dto,repository,service}` + `<nome>.module.ts`.
  Acesso ao banco só pelo repository; regra de negócio no service.
- Banco: tabelas e colunas em snake_case via `@@map`/`@map`; ids `uuid`; datas `Timestamptz(3)`.
  Toda mudança de schema vem com migration (`npx prisma migrate dev --name <nome>`). Nunca edite migration já commitada.
- DTOs validados com `class-validator`; o `ValidationPipe` global rejeita campos não declarados.
- Nunca confie em ids vindos do cliente para dono de recurso: use `request.usuario.id` do JWT.
- Testes unitários em `api/tests/unit/*.spec.ts`; integração em `api/tests/integration/`.
- Não adicione dependências sem necessidade clara; se adicionar, justifique em "Desvios do pedido".
- Nunca commite `.env`, segredos, `node_modules`, `dist` ou `src/generated`.

## Testes e2e (Playwright)

- Cada worker usa **a própria stack** de e2e: `cd e2e && npm run e2e` (ou `stack:subir` / `stack:descer`). O projeto do
  compose, as portas e a rede saem do nome da pasta da worktree (`e2e/scripts/ambiente.cjs`); o comando mostra no começo
  qual projeto e quais portas está usando. Detalhes e variáveis (`E2E_PROJETO`, `E2E_PORTA_FRONT`, `E2E_PORTA_API`,
  `E2E_SUBREDE`) em `e2e/README.md`.
- Nunca derrube, nem reutilize, a stack de outra worktree (`docker compose -p combina-e2e ...` na mão está proibido).
- Rode só os arquivos que importam para a sua tarefa; a suíte inteira consome muita memória.

