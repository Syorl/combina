# Tarefa f7-01 — Agenda do fornecedor e pacotes com preço

Executor: Antigravity

Branch: `tarefa/f7-01-agenda-pacotes`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-01-agenda-pacotes-relatorio.md`.

## Agenda
- Tabela `bloqueios_agenda` (perfilFornecedorId, data início/fim, motivo opcional, origem MANUAL|CONTRATACAO).
  Contratação com sinal pago bloqueia o dia automaticamente; cancelada libera.
- `GET/POST/DELETE /fornecedores/me/agenda` (só o dono; IDOR → 404) e `GET /fornecedores/:id/disponibilidade?mes=`
  (público: só dias livres/ocupados, nunca motivo nem cliente).
- Marketplace: filtro `data` esconde quem está ocupado nesse dia; solicitação para data ocupada → 409 com mensagem clara.

## Pacotes
- Tabela `pacotes` (perfilFornecedorId, nome, descricao, precoAPartirDe Decimal, convidadosMin/Max opcionais, itens
  inclusos (lista curta), ativo, ordem). CRUD em `/fornecedores/me/pacotes` (máx. 10, DTO com whitelist) e listagem
  pública na loja. Marketplace devolve `precoAPartirDe` (menor pacote ativo) e aceita filtro `precoMax`.
- Solicitação pode citar `pacoteId` (opcional, do mesmo fornecedor).

## Testes
Integração: bloqueio manual e automático, filtro por data, 409 em data ocupada, terceiro não mexe na agenda alheia,
CRUD de pacotes, `precoAPartirDe` e `precoMax`. `npm run build`, `npm test`, `npm run test:integration`
(`.../eventos_test`) passam. Atualize `seed:demo` com pacotes e alguns bloqueios.

## Paralelo
Outras tarefas da API rodam ao mesmo tempo em outras worktrees. No `schema.prisma` só acrescente modelos/campos **no fim** do arquivo (ou no fim do modelo), migration com timestamp próprio, e não altere módulos que a sua tarefa não cita. Banco de teste exclusivo: `.../eventos_test_f701`.
