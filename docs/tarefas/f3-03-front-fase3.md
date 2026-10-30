# Tarefa f3-03 — Telas da Fase 3: cancelamento, avaliações e notificações

Executor: Sonnet

Branch: `tarefa/f3-03-front-fase3`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f3-03-front-fase3-relatorio.md`.
Rotas da API nos relatórios `f3-01-*` e `f3-02-*` e em `api/src/modules/{cancelamentos,avaliacoes,notificacoes}`.
Mesmo padrão da f2-03 (BFF, Server Actions, `lib/servidor.ts`, formatação BRL sem float).

## Telas
- **Cancelar contratação** (organizador e fornecedor), no detalhe da contratação, só se ATIVA e antes do evento:
  motivo obrigatório e confirmação que mostra o reembolso esperado pela regra (100%/50% para o organizador conforme
  faltem 7 dias ou mais; 100% quando o fornecedor cancela, avisando que conta como penalidade). O valor exibido é só
  informativo; o que vale é o que a API devolver. Depois, mostrar status, quem cancelou, motivo e o pagamento REEMBOLSO.
- Cancelar evento com contratação ativa: mostrar a mensagem do 409 de forma clara.
- **Avaliar** no detalhe da contratação, depois da data do evento e se não cancelada: nota 1–5 (acessível por teclado)
  e comentário opcional; mostrar as avaliações já feitas pelos dois lados.
- **Marketplace**: nota média, total de avaliações e cancelamentos pelo fornecedor na lista e na página; lista paginada
  de avaliações na página do fornecedor.
- Fornecedor, no detalhe da solicitação: nota média do organizador.
- **Notificações**: contador de não lidas no cabeçalho do painel (todas as páginas logadas), página `/notificacoes`
  (paginada, filtro só não lidas, marcar uma, marcar todas). Ao abrir uma notificação, marca como lida e segue o `link`
  **somente se for caminho relativo começando com `/` e sem `//`** (senão, fica na lista) — proteção contra redirect aberto.
- Conferir se os links gerados pela API (`api/src/modules/*/service/*.ts`, chamadas a `notificar`) apontam para páginas
  que existem; se algum não existir, crie a página ou registre em "Dúvidas".

## Verificação
- `front/`: `npm run build` e `npm run lint`; `api/`: build e `npm test` sem mudanças quebrando.
- `docker compose up --build -d` healthy. Navegador: cancelar pelos dois lados e ver o reembolso; avaliar
  (ajuste a data do evento no banco para o passado com `docker compose exec database psql ...`); notificações aparecendo
  e o contador zerando após "marcar todas".
- Se precisar de portas ou sub-rede alternativas, use override local não commitado (como na f2-03).

## Fora do escopo
Mudanças de regra na API (registre em "Dúvidas"), e-mail, tempo real.
