# Tarefa f1-02 — Ajustes de segurança pós-revisão (Fases 0 e 1)

Executor: Sonnet

Branch: `tarefa/f1-02-ajustes-seguranca`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f1-02-ajustes-seguranca-relatorio.md`.

## 1. Rate limit por IP real do usuário (prioridade)
Problema: com o front como BFF, todas as chamadas de auth chegam na API vindas do IP do container `front`.
O `ThrottlerGuard` (5/min nas rotas de auth) passa a contar **todos os usuários juntos**: um atacante errando
login 5 vezes bloqueia o login de todo mundo por 1 minuto.

Corrija sem abrir brecha de falsificação de IP:
- O front repassa o IP do cliente num header (ex.: `X-Forwarded-For`, a partir do header recebido pelo Next).
- A API só confia nesse header quando a requisição vem do front: configure `trust proxy` do Express de forma restrita
  (ex.: sub-rede da rede interna do compose, via variável `TRUST_PROXY`, padrão desligado) — **nunca** `true` genérico,
  porque a porta 4000 também está exposta no host.
- O throttler usa o IP resultante (`req.ip`). Requisições diretas na porta 4000 continuam limitadas pelo IP de origem.
- Teste de integração ou unitário que mostre: dois IPs diferentes via front não compartilham o limite; header forjado
  numa chamada direta (sem vir do proxy confiável) é ignorado.

## 2. Trava no banco de teste
`api/tests/integration/setup.ts` apaga todas as tabelas de `DATABASE_URL_TEST`. Recuse rodar se o nome do banco
na URL não contiver `test` (mensagem clara explicando o porquê).

## 3. Tipar `@Perfis`
`@Perfis(...)` aceita qualquer string. Tipar com `PerfilUsuario` (do client Prisma gerado) para erro de digitação
virar erro de compilação. Ajustar testes se necessário.

## Pronto quando
- `api/`: `npm run build`, `npm test`, `npm run test:integration` passam.
- `front/`: `npm run build` e `npm run lint` passam.
- `docker compose up --build -d` sobe tudo healthy e o login pelo navegador continua funcionando.
