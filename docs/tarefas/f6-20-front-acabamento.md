# Tarefa f6-20 — Acabamento do front (pendências da f6-17)

Executor: Sonnet

Branch: `tarefa/f6-20-front-acabamento`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-20-front-acabamento-relatorio.md`.
Pendências listadas no relatório `f6-17-usabilidade-e-conta-relatorio.md`. **Só `front/`** (o Antigravity faz em
paralelo a f6-19: `silenciada` na API; faça `git merge main` quando o relatório dela aparecer).

## Escopo
1. **Verificação visual primeiro** (pendência mais importante): abrir no navegador, em 375 e 1280 px, as telas da f6-17
   (menu da conta, busca global, boas-vindas, `/conta` e subpáginas) e corrigir o que estiver quebrado.
2. **Popups** para editar campo, responder (avaliação, ocorrência, pedido), avaliar e informar motivo (recusar,
   cancelar, rejeitar), usando a folha existente; páginas continuam para fluxos longos.
3. Navegação: breadcrumbs no computador, botão voltar consistente no celular, "continuar de onde parou" no Início
   (último evento/contratação/conversa aberta, guardado só no aparelho), atalho de teclado para a busca global (`/`).
4. Formulários: máscaras de telefone em todos os formulários e de moeda (BRL, sem float); não perder o que foi
   digitado ao voltar (rascunho local por formulário, limpo ao enviar).
5. Ícones em todos os itens de menu e ações; ilustrações em todos os estados vazios restantes.
6. Silenciar conversa: botão mostra o estado real usando `silenciada` da API (f6-19).

## Verificação
`front/`: build e lint. Stack local com `seed:demo`: registre no relatório cada tela conferida no navegador (celular e
computador) e o que foi corrigido.
