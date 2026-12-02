# Tarefa f11-03b/c/d — redesign, fase B: aplicar o "Convite de festa" tela por tela

A fase A (f11-03a, já na `main`) trocou a base:
- tokens e cor por perfil (`data-perfil` → `--cor-acao`);
- fontes Bricolage e Instrument;
- o trilho lateral e a barra com o botão "Agora";
- os componentes `components/ui`, incluindo `Ingresso` e `SeloNota`.

Antes de começar, leia `docs/tarefas/f11-03a-redesign-base-visual.md` e veja os prints em `docs/redesign/fase-a/`.

Agora cada área passa tela por tela. Siga o `AGENTS.md`. **Só front.** Use a skill `frontend-design`. O relatório vai em `docs/tarefas/<id>-relatorio.md`.

## O que fazer em cada tela da sua área

1. **Tirar o visual antigo:**
   - o vermelho hardcoded (`#d9381e`, `bg-red-*`, `text-red-*` usados como marca, `combina-primary` onde a ação devia seguir o perfil);
   - os cinzas neutros;
   - as sombras cinzas nos cartões;
   - as setas "→" em botões;
   - os eyebrows em CAIXA ALTA.
2. **Hierarquia nova:**
   - título da página em Bricolage;
   - uma ação principal clara por tela, na `--cor-acao`;
   - o resto calmo.
   - Não deixe todos os blocos como cartões iguais: use folhas, listas e divisores conforme o conteúdo.
3. **`Ingresso`** em toda lista ou cartão que tenha **data de evento**: eventos, solicitações, propostas, contratações, pedidos do Agora, convites.
4. **`SeloNota`** onde aparece uma pessoa ou loja avaliada. A f11-01 está chegando com a reputação; se o dado ainda não existir na resposta, deixe o componente pronto para receber.
5. **Estados:** vazio, carregando e erro com o estilo novo e textos que dizem o que fazer.
6. **Celular primeiro:** em 375 px, sem rolagem horizontal e com alvos de 44 px.
7. **Não quebrar o e2e:** mantenha os textos e papéis acessíveis que os testes usam. Se mudar um texto, ajuste o teste.

## Áreas

| id | Área | Rotas | Executor |
|---|---|---|---|
| f11-03b | Cliente/organizador | `/organizador/*`, `/agora/(cliente)/*`, `/eventos/*`, `/conversas`, `/notificacoes`, `/conta/*` | Claude (worktree Antigravity2) |
| f11-03c | Fornecedor | `/fornecedor/*`, incluindo `/fornecedor/agora` e `/fornecedor/combos` | Claude (worktree OpusDesign) |
| f11-03d | Público, auth e admin | `/` deslogada, `/fornecedores/*` (vitrine e loja), `/convite/*`, `/agora/convite/*`, `/auth/*`, `/demo`, `/termos`, `/privacidade`, `/admin/*` (só tirar o vermelho e alinhar, sem reinventar) | Neon (worktree Argon), depois da f11-02 |

A branch é `tarefa/<id>-redesign-<area>`, a partir da `main`. Faça `git merge origin/main` antes de terminar, porque as outras áreas mexem em componentes compartilhados.

**Arquivos compartilhados** (`globals.css`, `components/ui/*`, `components/layout/*`): só acrescente; não renomeie nem apague. Se precisar mudar um componente base, mude o mínimo e cite no relatório.

## Verificação

- Front: build e lint.
- **Prints** em 375 e 1280 px, claro e escuro, das telas principais da sua área, em `docs/redesign/<id>/`.
  - Pode adaptar o spec de prints da fase A.
  - Confira contraste e foco nos prints.
- **E2E** da sua área na sua stack, com um worker só e só as specs da área:
  - **f11-03b:** `fluxo`, `agora*`, `convidados*`, `navegacao*`;
  - **f11-03c:** `fornecedor*`, `agora-fornecedor*`;
  - **f11-03d:** `publico*`, `acesso*`, `admin*`.
