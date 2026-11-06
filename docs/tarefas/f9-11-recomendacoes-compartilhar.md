# Tarefa f9-11 — Recomendações e cartões para compartilhar

Executor: Antigravity3

Branch: `tarefa/f9-11-recomendacoes-compartilhar` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-11-recomendacoes-compartilhar-relatorio.md`. API e front.
Ideias N7 e N10 de `docs/ideias-brainstorm.md`.

## Recomendações (sem IA externa)

- **"Quem contratou X também contratou Y":** coocorrência de categorias e fornecedores nas contratações e nos pedidos do Agora concluídos, no mesmo bairro ou cidade, nos últimos 180 dias.
  - Pode ser uma consulta agregada com cache de 10 min.
  - Aparece na loja do fornecedor, na tela do evento ("Complete seu evento: falta Bebidas e Decoração") e no fim de um pedido do Agora ("Que tal gelo?").
- **"Peça de novo" e "Seus favoritos perto":** na home do organizador, se a f9-07 já estiver na `main`. Se não estiver, coloque numa seção simples.
- **Regras:**
  - nunca recomendar fornecedor suspenso, pendente ou com selo de muitos cancelamentos;
  - sem dados de outros usuários na resposta, só fornecedores e categorias.

## Cartões para compartilhar (Open Graph)

- Imagem OG gerada pelo app (`next/og`, `ImageResponse`) para:
  - a loja do fornecedor (nome, nota, categoria, capa);
  - o cardápio do Agora;
  - o convite da galera (sem nomes de participantes);
  - o convite do evento (f9-01, se já estiver na `main`).
- Botão **"Compartilhar"** nessas telas: Web Share API, com cópia do link como alternativa.
- Sem dados pessoais nas imagens.

## Verificação

- API: build, test e test:integration (banco `.../eventos_test_f703`).
- Front: build e lint.
- E2E:
  - a loja mostra "quem contratou também contratou";
  - a rota da imagem OG responde `image/png`.
- **A memória do PC está apertada:** rode só os e2e novos.
