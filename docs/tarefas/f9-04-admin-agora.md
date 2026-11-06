# Tarefa f9-04 — Admin: painel do Combina Agora

Executor: Antigravity3

Branch: `tarefa/f9-04-admin-agora` (a partir da `main`; faça `git merge` de `tarefa/f8-01-api-agora-nucleo` e `tarefa/f8-03-api-agora-extras` já no início, e de `tarefa/f8-02-api-agora-grupo` quando tiver relatório)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-04-admin-agora-relatorio.md`. API e front.

Esta é a seção **Agora** no console do admin.

**Ao vivo**
- Fornecedores abertos agora.
- Pedidos de hoje, separados por status.
- Pedidos aguardando há mais de 5 minutos, em alerta.
- Chamados em andamento.
- A tela atualiza por socket.

**Métricas**
- Pedidos por hora do dia.
- Tempo médio de aceite.
- Taxa de recusa, expiração e cancelamento em cima da hora.
- Categorias mais pedidas.
- Mapa de calor por bairro (grade de bairros com intensidade, em SVG, sem mapa externo).

**Qualidade**
- Fornecedores com muitas recusas ou expirações, com os botões "advertir" e "pausar Agora".
- Avaliações de itens denunciadas, com a opção de ocultar.
- Ofertas relâmpago ativas, com a opção de encerrar.

**Exportação e registro**
- Exportação em CSV, usando o `escaparCampoCsv` já existente.
- Toda ação do admin vai para a auditoria (`RegistroAuditoria`).

**Segurança**
- Apenas o perfil ADMIN.
- Pausar o Agora de um fornecedor fecha a disponibilidade dele e avisa o fornecedor.

**Verificação**
- API: build, test e test:integration.
- Front: build e lint.
- E2E: o admin vê um pedido ao vivo e pausa um fornecedor.
