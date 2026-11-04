# Tarefa f6-27 — Tela de Conversas, barra do celular com 5 abas e atalho evento → busca

Executor: Sonnet

Branch: `tarefa/f6-27-front-conversas` (a partir da `main` com a f6-25)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-27-front-conversas-relatorio.md`. **Só `front/`.**
Leia antes o relatório `f6-25-api-conversas-relatorio.md` (rotas `/conversas`, não lidas, arquivar, socket
`conversa:atualizada`).

## 1. Conversas (substitui a tela provisória da f6-26)
- Lista estilo WhatsApp/OLX: foto/logo da outra parte, nome, evento, prévia da última mensagem, hora relativa, selo de
  não lidas, ícone de silenciada; filtros Todas / Não lidas / Arquivadas; busca; paginação infinita.
- Tempo real pelo socket: a conversa sobe para o topo com a nova prévia e o selo atualiza sem recarregar.
- Computador: duas colunas (lista à esquerda, chat à direita, rota `/conversas/[solicitacaoId]`). Celular: lista →
  chat em tela cheia com voltar.
- Abrir a conversa marca como lida; arrastar o item (celular) ou menu (computador) para arquivar/silenciar.
- Selo com o total de não lidas na aba "Conversas" (barra superior e barra do celular) e no título da página.
- Estados vazios ilustrados ("Nenhuma conversa ainda — peça um orçamento"), carregando em esqueleto.

## 2. Barra de abas do celular: 5 abas (decisão do usuário)
**Início, Eventos, Buscar, Conversas, Conta.** Favoritos e Contratações vão para dentro de Conta (menu da conta e
página `/conta`, com atalhos visíveis no topo). Fornecedor: Início, Pedidos, Agenda/Contratações, Conversas, Conta (ajuste
o equivalente). Rótulos legíveis (≥ 11 px), alvos de toque ≥ 44 px. No computador a barra superior pode manter os
itens atuais + Conversas.

## 3. Atalho evento → busca (pendência da f6-23)
Na jornada/detalhe do evento, "Buscar fornecedores perto do evento" abre a busca com a cidade e o bairro do evento.

## Verificação
Front: build e lint. Navegador em 375 e 1280 px, claro e escuro: duas contas trocando mensagens (selo e ordem
atualizam em tempo real), arquivar, filtro não lidas, barra do celular; registre as telas conferidas.
