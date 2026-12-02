# Relatório f11-03c
Branch: tarefa/f11-03c-redesign-fornecedor
Status: concluído

## Feito
- Visual antigo fora da área do fornecedor: sombras de cartão trocadas por borda de 1 px; `ring` vira borda na `--cor-acao`; `bg-white` e `text-white` sobre a ação trocados por `combina-surface` e `combina-on-primary` (o modo escuro funciona); títulos e números em Bricolage (`font-display`); seta "→" do texto de mudança de data removida. Não havia vermelho fixo nem eyebrow em caixa alta na área.
- Financeiro → uma folha só, com "A receber" em destaque e os outros quatro valores calmos, separados por divisores (antes eram 5 cartões iguais).
- Pedidos de mudança de data → `ItemLista`/`Ingresso`; o canhoto mostra a data nova proposta.
- Agora (fila) → cada pedido virou um ingresso, com a hora em destaque no canhoto; o pedido que espera resposta fica com a borda na cor de ação. Interruptor "Estou aberto" e abas na cor maré, "Encerrados hoje" numa lista com divisores.
- Detalhe da solicitação → `Ingresso` com a data do evento e o `SeloNota` do organizador; as propostas enviadas viram uma lista com divisores.
- Avaliações → `SeloNota` em cada avaliação e lista com divisores; a estrela do resumo (`features/avaliacoes/indicadores.tsx`, compartilhado com a loja pública) passou a ser a serpentina.
- Meu perfil → folha com nome, região, `SeloNota` (pronto para `notaMedia`/`totalAvaliacoes` da f11-01: tipo opcional em `PerfilFornecedor`), status e o link "Ver a loja como o cliente vê".
- Combos → herói do combo em maré na área do fornecedor (regra nova `[data-perfil='fornecedor'] .combo-hero` acrescentada ao `globals.css`).
- Textos de estado vazio dizem o que fazer (financeiro, mudança de data, avaliações).
- Correção de bug achado nos prints: o campo Bairro do perfil mostrava "[object Object]", porque a API devolve `{ id, nome }`.
- Prints em `docs/redesign/f11-03c/`: 9 telas em 375 e 1280 px, claro e escuro. Sem rolagem horizontal em 375 px (verificado por script).

## Verificação
- build: ok
- lint: ok
- `tsc`: ok
- e2e (stack própria, `--workers=1`): não existem specs `fornecedor*` nem `agora-fornecedor*`. Rodei as que passam por `/fornecedor/`: `moodboard-combo`, `respostas-modelos`, `fluxo`, `dia-d` e `desfazer`. Resultado: 10 passando, 6 falhando e 6 que não rodaram, porque dependiam das que falharam. As falhas ficam fora deste diff:
  - `fluxo`, "organizador cria o evento": não acha o botão "Enviar solicitação", na tela do organizador.
  - `desfazer`, favoritos: não acha o botão "Remover … dos favoritos", também do organizador.
  - `dia-d`: o teste usa o contêiner fixo `combina-e2e-database-1`, e não o projeto da worktree.

## Desvios do pedido
- Mudei o mínimo em arquivos compartilhados:
  - `globals.css`: só acrescentei uma regra.
  - `types/dominio.ts`: dois campos opcionais e o tipo de `bairro`.
  - `features/avaliacoes/indicadores.tsx`: só a estrela.
- Não mexi em `components/ui` nem em `components/layout`.

## Dúvidas
- As 3 falhas de e2e listadas acima, nas telas do organizador e na infra do `dia-d`, devem ser vistas pela f11-03b ou pela f11-03a.
- Nos prints em página inteira, em 1280 px, o trilho fixo cobre o conteúdo. É só um artefato da captura: no viewport normal está certo.
