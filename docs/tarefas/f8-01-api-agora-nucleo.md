# Tarefa f8-01 — API: Combina Agora (núcleo: cardápio, aberto agora, pedidos)

Executor: Antigravity

Branch: `tarefa/f8-01-api-agora-nucleo` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f8-01-api-agora-nucleo-relatorio.md`. **Só `api/`.**
Especificação completa: `docs/combina-agora.md`. Leia inteira: ela é o contrato com o front.

**Primeiro, num commit separado e cedo**, faça o schema. As tarefas f8-02 e f8-03 vão dar `git merge` nesta branch.

O schema Prisma + migration cobre **todos** os modelos do Agora da especificação:
- **Modelos:**
  - `DisponibilidadeAgora`
  - `ItemAgora`, com reservas (horários e vagas)
  - `PedidoAgora`, `ItemPedidoAgora`, `HistoricoPedidoAgora`
  - `ChamadoAgora`, `RespostaChamadoAgora`
  - `GrupoAgora`, `OpcaoGrupoAgora`, `ParticipanteGrupoAgora`
  - `AvaliacaoAgora`, `OfertaAgora`
- **Enums:** `CategoriaAgora`, `TipoItemAgora`, `ModoPedidoAgora`, `StatusPedidoAgora`, `StatusChamadoAgora` e as etiquetas.
- **Novos valores** em `TipoNotificacao`.
- **Novo campo** `demo Boolean @default(false)` em `PerfilFornecedor`.
- **Índices** nas FKs e nos filtros (status + fornecedor, expiraEm).

Ao commitar, escreva no relatório "SCHEMA PRONTO: <hash>".

Depois, implemente o módulo `agora` (núcleo).

**Fornecedor:**
- disponibilidade ("aberto agora");
- CRUD de itens, com foto;
- fila de pedidos: aceitar, recusar, avançar, cancelar;
- resumo do dia.

**Cliente:**
- `GET /agora/abertos`: distância por Haversine nos bairros, raio e a ordenação da especificação;
- cardápio;
- criar, listar, ver e cancelar pedido;
- `ultimo-repetivel`.

**Regras:**
- preço copiado do item no servidor e total calculado no servidor;
- estoque e vagas reservados ao aceitar, em transação;
- expiração em 10 min: cron a cada minuto + checagem preguiçosa na leitura;
- histórico de status;
- contador de cancelamentos em cima da hora;
- socket `agora:pedido`, notificações e push.

**Segurança:** siga o checklist do fim da especificação (IDOR, mass assignment, upload).

**Testes:**
- unitários das regras: transições inválidas, total, expiração, estoque nunca negativo;
- integração dos fluxos:
  - fornecedor abre → cliente pede → aceita → avança → conclui;
  - recusa;
  - expira;
  - IDOR por outro cliente ou outro fornecedor.

Banco de teste `.../eventos_test_f701`. `build`, `test` e `test:integration` precisam passar.
