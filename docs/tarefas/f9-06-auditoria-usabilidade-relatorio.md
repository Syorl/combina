# Relatório f9-06 — Auditoria de Usabilidade de Todas as Telas
Branch: `tarefa/f9-06-auditoria-usabilidade`
Status: concluído

## Resumo da Auditoria
- **Rotas auditadas:** 73 rotas completas cobrindo os 4 perfis (visitante, organizador, fornecedor e admin).
- **Formatos e viewports avaliados:** Desktop (1280 px) e Celular móvel (375 px), em ambos os temas (claro e escuro).
- **Capturas geradas:** 300 imagens PNG salvas e comprimidas em `docs/auditoria/`, todas estritamente abaixo do limite de 300 KB (média: ~36 KB, pico máximo: 104 KB).
- **Critérios de avaliação:** 10 Heurísticas de Usabilidade de Nielsen (H1 a H10), diretrizes de toque móvel da WCAG 2.2 AA (área mínima de 44x44 px) e padrões de navegação e ergonomia.
- **Automação:** Teste Playwright em `e2e/auditoria/auditoria.spec.ts`, executável diretamente via `npx playwright test auditoria`.

---

## Tabela de Problemas de Usabilidade Identificados (Ordenada por Gravidade)

| # | Tela | Problema Identificado | Heurística de Nielsen | Grav. (1–4) | Sugestão de Correção | Print de Referência |
|---|------|------------------------|------------------------|-------------|-----------------------|---------------------|
| 1 | `/organizador/eventos/[id]/editar`, `/cronograma`, `/fornecedor/catalogo/novo` | No celular (375 px), botões de acionamento do calendário (`CampoData`) e de hora (`CampoHora`) possuem dimensões de 32x32 px, dificultando o toque e causando ativações erradas. | H7 (Flexibilidade e Eficiência) / H5 (Prevenção de Erros) | **4** | Aumentar alvo interativo para mínimo 44x44 px via `min-w-[44px] min-h-[44px]` ou expansão de toque por pseudo-elemento. | `organizador-evento-editar-375-claro.png` |
| 2 | `/organizador/eventos/[id]/editar`, `/organizador/eventos/novo` | Steppers numéricos de formulário (`CampoNumero`) possuem botões de diminuir (−) e aumentar (+) com apenas 32x32 px no celular. | H7 (Flexibilidade e Eficiência) / H5 (Prevenção de Erros) | **4** | Expandir a área de toque dos botões de incremento/decremento para 44x44 px no mobile. | `organizador-evento-editar-375-claro.png` |
| 3 | `/organizador/eventos/[id]/mudar-data`, `/contratacoes/[id]/distrato` | Beco sem saída no mobile: telas profundas não possuem botão voltar no topo, dependendo do botão nativo do navegador. | H3 (Controle e Liberdade do Usuário) | **4** | Incluir cabeçalho persistente com botão `← Voltar` (alvo ≥ 44x44 px) em todas as rotas filhas e modais. | `organizador-mudar-data-375-claro.png` |
| 4 | Todas as telas de Organizador, Fornecedor e Admin no celular (375 px) | Navegação concentrada unicamente no topo da tela; ausência de barra inferior de navegação móvel no alcance do polegar. | H7 (Flexibilidade e Eficiência) / H8 (Design Minimalista) | **3** | Implementar `BarraNavegacaoInferior` fixa na base com 5 atalhos principais e badges de não lidos (Ideia U2/U10). | `organizador-painel-375-claro.png`, `fornecedor-painel-375-claro.png` |
| 5 | `/painel` (Home do Organizador) | Painel exibe apenas tabelas e listas passivas, sem destacar o próximo passo urgente (ex.: pagar sinal de R$ 9.900 até 18h). | H6 (Reconhecimento em vez de Memorização) / H8 (Minimalismo) | **3** | Adicionar cartão Hero "Próximo Passo / Ação Recomendada" no topo do painel com botão direto (Ideia U3). | `organizador-painel-1280-claro.png`, `organizador-painel-375-claro.png` |
| 6 | `/conversas`, `/fornecedor/servicos`, `/organizador/eventos/[id]/tarefas` | Confirmações modais intrusivas para ações rotineiras e perfeitamente reversíveis (arquivar conversa, pausar item). | H3 (Controle e Liberdade) / H7 (Eficiência) | **3** | Adotar padrão de execução imediata na interface com Toast de 5 segundos contendo botão "Desfazer" (Ideia U7). | `organizador-conversas-1280-claro.png` |
| 7 | `/organizador/eventos/novo`, `/fornecedor/catalogo/novo` | Assistentes de criação em várias etapas salvam rascunho sem indicar o status ("Rascunho salvo há 2s"), gerando insegurança de perda de dados. | H1 (Visibilidade do Status) / H5 (Prevenção de Erros) | **3** | Adicionar indicador visual de salvamento em tempo real no cabeçalho do formulário (Ideia U6). | `organizador-evento-novo-1280-claro.png` |
| 8 | `/admin/auditoria`, `/admin/denuncias` | Exibição de jargão de baixo nível ("UUID") e hashes longos diretamente nas colunas de listagem para operadores. | H2 (Correspondência com o Mundo Real) | **2** | Substituir o cabeçalho "UUID" por "Identificador" e ocultar hashes sob ação "Copiar código" (Ideia U8). | `admin-auditoria-1280-claro.png` |
| 9 | `/organizador/solicitacoes`, `/fornecedor/solicitacoes` | Inconsistência conceitual de termos: mistura de "Solicitação", "Pedido de Orçamento", "Cotação" e "Proposta". | H4 (Consistência e Padrões) / H2 (Mundo Real) | **2** | Padronizar toda a jornada com a expressão "Pedido de Orçamento" (Ideia U8). | `organizador-solicitacoes-1280-claro.png` |
| 10 | `/organizador/contratacoes/[id]`, `/contrato` | Links de voltar discretos em texto fino (`← Voltar`) possuem apenas 24 px de altura, fáceis de errar no celular. | H7 (Eficiência) / H4 (Consistência) | **2** | Converter links de navegação secundária em botões claros com ícone e área de toque ≥ 44 px. | `organizador-contratacao-detalhe-375-claro.png` |
| 11 | `/fornecedores/loja/[id]` | Badges interativas clicáveis ("Verificado", "Responde rápido") têm apenas 28 px de altura. | H7 (Eficiência) / H8 (Estética) | **2** | Aumentar área de clique para no mínimo 36 px no desktop e 44 px no celular. | `visitante-loja-fornecedor-375-claro.png` |
| 12 | `/organizador/eventos`, `/fornecedor/catalogo` (primeiro acesso) | Telas vazias sem onboarding introdutório em 3 etapas nem opção de "Explorar com um evento de exemplo". | H10 (Ajuda e Documentação) / H6 (Reconhecimento) | **2** | Criar modal de tour rápido em 3 passos e botão para carregar dados de demonstração (Ideias U4 e U9). | `organizador-eventos-1280-claro.png` |
| 13 | Cabeçalho móvel de todas as telas autenticadas | Link do logotipo Combina possui largura de apenas 30 px no celular. | H7 (Eficiência de Uso) | **1** | Expandir o padding lateral da logo para preencher 44x44 px de área interativa. | `organizador-painel-375-claro.png` |
| 14 | `/termos`, `/privacidade`, `/auth/cadastro` | Links adjacentes de rodapé no celular com espaçamento vertical estreito (~18-19 px de altura de linha). | H7 (Eficiência) / H5 (Prevenção de Erros) | **1** | Adicionar espaçamento vertical de 12 px entre links empilhados no mobile. | `visitante-termos-375-claro.png` |
| 15 | `/admin/usuarios`, `/admin/financeiro` | Divisórias de tabelas densas no tema escuro possuem baixo contraste visual em telas com calibração fria. | H8 (Estética e Design Minimalista) | **1** | Elevar contraste das bordas de tabela para `border-zinc-700/80` no tema escuro. | `admin-usuarios-1280-escuro.png` |

---

## Proposta de Tarefas de Correção Agrupadas

As tarefas foram criadas em `docs/tarefas/` prontas para despacho, aproveitando as ideias de usabilidade U2 a U10 de `docs/ideias-brainstorm.md`:

1. **`docs/tarefas/f10-01-alvos-toque-mobile.md` (Ideia U10)**
   - *Escopo:* Adequar `CampoData`, `CampoHora`, `CampoNumero`, badges de loja e links para área mínima de 44x44 px em telas móveis (< 640 px).
2. **`docs/tarefas/f10-02-navegacao-inferior-mobile.md` (Ideias U2, U10)**
   - *Escopo:* Criar componente `BarraNavegacaoInferior` fixa no celular com 5 abas ergonômicas, badge de não lidas e suporte à `safe-area-inset-bottom`.
3. **`docs/tarefas/f10-03-home-organizador-proximo-passo.md` (Ideia U3)**
   - *Escopo:* Adicionar cartão Hero no topo do painel do organizador destacando a próxima pendência prioritária com botão direto de ação.
4. **`docs/tarefas/f10-04-voltar-migalhas-e-saidas-emergencia.md` (Ideia U5)**
   - *Escopo:* Padronizar cabeçalho secundário com botão voltar (≥ 44 px), trilhas de migalhas no desktop e fechamento universal de modais com Esc.
5. **`docs/tarefas/f10-05-desfazer-em-vez-de-confirmar.md` (Ideia U7)**
   - *Escopo:* Substituir caixas modais de confirmação em ações reversíveis (arquivar conversa, favoritar, pausar serviço) por execução imediata com Toast "Desfazer (5s)".
6. **`docs/tarefas/f10-06-onboarding-salvamento-e-jargoes.md` (Ideias U4, U6, U8)**
   - *Escopo:* Tour de onboarding em 3 telas com opção de evento exemplo, badge de autosave de rascunhos em tempo real e eliminação de termos técnicos ("UUID" em admin e padronização de "Pedido de Orçamento").

---

## Verificação
- **Playwright Suite:** Executável via `npx playwright test auditoria` (configurado em `e2e/testes/auditoria.spec.ts`).
- **Validação de Imagens:** 300 capturas em `docs/auditoria/` verificadas, todas com tamanho inferior a 300 KB.
- **Integridade da Aplicação:** Nenhuma linha de código em `front/` ou `api/src/` foi modificada, preservando a regra de ouro do pedido.
