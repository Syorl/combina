# Tarefa f9-08 — Fornecedor: respostas rápidas no chat e modelos de proposta

Executor: Argon (Antigravity com Gemini 3.8 Flash)

Branch: `tarefa/f9-08-respostas-rapidas` (a partir da `main`)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-08-respostas-rapidas-relatorio.md`. API e front.
Ideia N8 de `docs/ideias-brainstorm.md`.

## Respostas rápidas

- O fornecedor salva até 30 respostas, cada uma com um título de até 40 caracteres e um texto de até 1000.
- Variáveis no texto: `{nome}` (primeiro nome do organizador), `{evento}`, `{data}`, `{convidados}`.
- **A substituição das variáveis acontece no servidor e o resultado sai como texto puro, sem HTML.**
- No chat do fornecedor, o botão ⚡ abre a lista com busca. Escolher uma resposta preenche o campo, e o fornecedor pode editar antes de enviar.
- No celular, a lista aparece numa `Folha`.
- Também dá para digitar `/` no começo do campo para filtrar as respostas.
- O seed cria 4 respostas de exemplo para cada fornecedor do seed: "Obrigado pelo contato", "Disponibilidade", "Formas de pagamento" e "Pedir mais detalhes".

## Modelos de proposta

- O fornecedor salva até 20 modelos. Cada modelo tem nome, itens inclusos, valor base, % de sinal, validade em dias e observações.
- Na tela de enviar proposta, a opção "Usar modelo" preenche o formulário, e o fornecedor pode ajustar antes de enviar.
- A opção "Salvar como modelo" na própria tela de proposta.

## Segurança

- Tudo é do próprio fornecedor: o id do perfil vem do token, nunca do corpo da requisição.
- Proteger contra IDOR nas rotas `:id`.
- Validar todos os campos.

## Verificação

- API: build, test e test:integration (banco `.../eventos_test_f704`).
- Front: build e lint.
- E2E: o fornecedor usa uma resposta rápida no chat e um modelo numa proposta.
- **Atenção:** a memória do PC está apertada. Rode só os e2e novos, e não a suíte inteira.
