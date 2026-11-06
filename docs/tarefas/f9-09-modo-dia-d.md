# Tarefa f9-09 — Modo Dia D (central do evento no dia)

Executor: Antigravity

Branch: `tarefa/f9-09-modo-dia-d` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-09-modo-dia-d-relatorio.md`. API e front.
Ideia N1 de `docs/ideias-brainstorm.md`.

No dia do evento (e na véspera, a partir das 18h), a página do evento ganha o botão **"Modo Dia D"** em `/organizador/eventos/[id]/dia-d`. Ele abre uma tela de controle pensada para o celular.

## O que a tela mostra

- **Relógio e próximo marco:** usa o cronograma (`ItemCronograma`) que já existe. Exemplo: "Buffet chega em 25 min".
- **Fornecedores contratados em cartões:**
  - status: a caminho / chegou / montando / pronto / finalizado;
  - botão de ligar (`tel:`) e de abrir o chat;
  - o horário combinado.
- **Check-in do fornecedor:**
  - o fornecedor tem o mesmo botão na tela da contratação dele ("Cheguei", "Montagem concluída", "Finalizei");
  - o organizador vê a mudança ao vivo, por socket.
- **Checklist do dia:** as tarefas do evento que vencem hoje, com marcar como feito.
- **Ocorrência rápida:** um botão "Algo deu errado" que abre a ocorrência que já existe, pré-preenchida com o fornecedor.
- **Convidados:** se a f9-01 já estiver na `main`, mostra confirmados e quantos já fizeram check-in.

## API

- Modelo `StatusDiaDFornecedor`: contratação, status, quando e quem. Guarde o histórico.
- Quem altera o status: só o fornecedor da contratação ou o organizador/equipe do evento.
- **Só funciona no dia do evento** (fuso America/Sao_Paulo, de -6 h a +12 h do dia).
- Notificação ao organizador quando o fornecedor faz check-in.

## Segurança

- IDOR em todas as rotas: só as partes da contratação ou do evento.
- Validação dos status por transição: não pode voltar de "finalizado".

## Visual

- Celular primeiro, fontes grandes e alto contraste.
- Vidro e tokens do Combina, claro e escuro.
- Sem controles nativos.

## Verificação

- API: build, test e test:integration (banco `.../eventos_test_f701`).
- Front: build e lint.
- E2E: no dia do evento, com relógio falso, o fornecedor faz check-in e o organizador vê. Testar em 375 px.
- **A memória do PC está apertada:** rode só os e2e novos.
