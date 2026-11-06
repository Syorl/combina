# Tarefa f9-03 — Busca global (Ctrl+K) e atalhos

Executor: Sonnet

Branch: `tarefa/f9-03-busca-global-atalhos` (a partir da `main`; a busca no Agora entra quando as f8 forem juntadas — deixe o grupo "Agora" pronto atrás de uma checagem simples)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f9-03-busca-global-atalhos-relatorio.md`.

**Paleta de comandos**
- Abre com `Ctrl/⌘+K` e pelo ícone de lupa no topo (no celular, em tela cheia).
- Busca em:
  - fornecedores e itens do Agora;
  - meus eventos, pedidos e conversas;
  - páginas do app.
- Também executa ações rápidas: "Pra agora", "Novo evento", "Abrir loja (fornecedor)", "Alternar tema".
- Os resultados respeitam o perfil de quem busca (organizador, fornecedor ou admin).

**API**
- `GET /busca?q=` com resultados agrupados.
- Limite de 5 por grupo, `q` entre 2 e 60 caracteres e throttle.
- Só retorna o que o usuário pode ver.

**Front**
- Navegação por teclado (setas, Enter, Esc), destaque do termo buscado, recentes guardados no próprio navegador e animação com Motion.
- Acessível: role combobox/listbox.

**Atalhos**
- `g` depois `e` (eventos), `g` depois `a` (Agora), `g` depois `c` (conversas) e `?` para a lista de atalhos.
- Os atalhos ficam desligados enquanto a pessoa digita em um campo.

**Verificação**
- API: build, test e test:integration.
- Front: build e lint.
- E2E: Ctrl+K → buscar um fornecedor → Enter abre a loja.
