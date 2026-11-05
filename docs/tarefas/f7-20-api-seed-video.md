# Tarefa f7-20 — Selo na vitrine pública e carga de exemplo pronta para o vídeo

Executor: Antigravity

Branch: `tarefa/f7-20-api-seed-video` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-20-api-seed-video-relatorio.md`.

1. `/publico/fornecedores` e `/publico/fornecedores/:id` passam a devolver `respondeRapido` (mesmo cálculo das rotas
   logadas), como pedido no relatório da f7-15.
2. `seed:demo` com dados que deixem cada cena de `docs/apresentacao/roteiro-video.md` pronta para gravar, para a
   organizadora `marina.alves@exemplo.combina.dev` e o fornecedor `fornecedor001@exemplo.combina.dev`:
   - um evento futuro com 3 propostas **abertas** de fornecedores diferentes (para o comparador);
   - uma contratação com sinal pago e contrato aceito só pela organizadora (para mostrar o aceite do fornecedor);
   - conversas com mensagens recentes e algumas não lidas; notificações variadas;
   - métricas do fornecedor001 com 90 dias de visitas/pedidos/propostas (séries com cara real);
   - agenda com bloqueios manuais e por contratação; 3 pacotes; avaliações com comentários;
   - denúncias pendentes para a fila de moderação do admin e pedidos de verificação.
   Tudo idempotente (rodar de novo não duplica) e só fora de produção, como hoje.

Banco de teste `.../eventos_test`. `npm run build`, `npm test`, `npm run test:integration` passam; rode o
`seed:demo` duas vezes seguidas sem erro e registre os números no relatório.
