# Relatório f9-07-navegacao-estilo-ifood
Branch: tarefa/f9-07-navegacao-ifood
Status: concluído

## Feito
- Barra inferior (celular) por perfil, 5 itens, área segura, some ao rolar para baixo e volta ao subir, contadores → `components/layout/navegacao.tsx`, `estado-rodape.ts`, `pagina.tsx`
  - Organizador: Início · Agora · Busca · Pedidos (selo de conversas não lidas) · Perfil
  - Fornecedor: Início · Pedidos (`/fornecedor/agora`, contador da fila AGUARDANDO) · Serviços · Conversas · Perfil
  - Admin: Painel · Fila · Agora (`/admin/agora`) · Usuários · Mais (folha com todas as áreas) → `features/admin/navegacao-admin.tsx`, `app/admin/layout.tsx`
- Topo: computador com logo, bairro, navegação, busca no centro, sino, sacola e avatar; no Início do celular, "Seu evento em / Bairro ▾" + sino → `pagina.tsx`, `seletor-local.tsx`, `campo-busca.tsx`
- Início do organizador reorganizado: busca grande (abre a busca global), categorias redondas (Agora primeiro), banners (próximo evento, ofertas relâmpago, Agora), próximo passo, "Abertos agora perto de você", "Mais bem avaliados"/"Em destaque", "Seus favoritos", "Peça de novo", eventos e lista vertical de fornecedores → `features/inicio/inicio-organizador.tsx`, `components/ui/vitrine.tsx`
- Sacola: store única (localStorage, valida o que lê), barra flutuante acima da barra inferior, botão no topo do computador, painel lateral à direita, − / + e "Desfazer" → `features/sacola/*`
- `FolhaItem` (foto, descrição, quantidade, observação, "Adicionar • R$") pronta para o cardápio do Agora → `features/sacola/folha-item.tsx`
- `AcaoPrincipalFixa` (fixa embaixo no celular, no fluxo no computador; esconde a sacola) e `AbasSecao` (presas no topo + scroll-spy), aplicadas na loja (`organizador/marketplace/[id]`) → `components/ui/*`
- Pedidos do organizador: abas Em andamento / Histórico, status colorido, Acompanhar / Avaliar / Pedir de novo → `app/organizador/pedidos/page.tsx`
- Perfil (`/conta`) em lista com ícones: Meus dados, Endereços e bairros, Favoritos, Cupons, Notificações, Ajuda, atalhos e Sair
- Folha: `lado="direita"` e `voltarFecha` (o voltar do aparelho fecha; links dentro dela continuam navegando certo). Ligado na sacola, no item, na busca e no "Mais" do admin
- Toast com ação dura 5 s e fica acima da sacola

## Verificação
- build: ok · lint: ok (0 avisos) · tsc: ok
- e2e contra o meu front (1 worker): acesso 4/4 e admin-console 2/2 nos dois tamanhos; navegacao 3/3, navegacao-inferior 3/3 (topo, sacola, voltar) e aparência/tema no computador.
- Os timeouts de `networkidle` no computador (fluxo, dispositivos, push) vinham da pré-busca dos links para `/agora`, rota que ainda não existe e ficava pendurada. Corrigi com `lib/rotas-agora.ts` e conferi com a medição de rede (nenhuma requisição pendente em /painel, /conta/seguranca e /organizador/eventos/novo, em 375 e 1280). Esses specs não foram reexecutados depois da correção.
- A última rodada no celular foi invalidada: outro worker subiu a stack do e2e dele (mesmo projeto `combina-e2e` e portas) no meio da minha e recarregou a carga com outra senha. Não mexi na stack dele. Vale rodar `navegacao-inferior`, `fluxo`, `aparencia` e `push-indicacao-admin` de novo numa stack limpa.
- Screenshots 375 do Início e de Pedidos conferidos; o de 1280 do Início também.

## Desvios do pedido
- Fornecedor: "Pedidos" aponta para `/fornecedor/agora` e acende também em propostas/contratações; os pedidos de orçamento ficam no Perfil e no Início.
- Organizador: Conversas saiu da barra do celular (continua no topo do computador e no Perfil); o selo de não lidas fica em "Pedidos".
- "Desfazer" da sacola aparece dentro do painel (a folha é modal e deixa o toast inerte).
- `voltarFecha` é opcional na Folha (padrão desligado) para não quebrar folhas que já são rota (`@modal`) nem as das outras tarefas. Fica fora do menu da conta: o `history.back()` ao fechar com Esc disputava com um recarregamento logo em seguida (spec de aparência).
- Links para rotas do Agora sem pré-busca (`prefetchAgora`) até f8-04/f8-05/f9-04 chegarem; dá para remover na integração.
- Não troquei os botões de todas as telas para `AcaoPrincipalFixa` (telas do Agora e outras estão com outros workers); só a loja.

## Dúvidas
- "Cupons" fica como "Em breve" até a f9-02 criar a rota.
- Integração: o cardápio do Agora (f8-04) deve chamar `adicionarNaSacola` / usar `FolhaItem` e `AcaoPrincipalFixa`; o carrinho por fornecedor em sessionStorage da f8-04 pode ser trocado pela sacola única. Ícone `raio` foi adicionado igual ao da f8-04/f8-05 (mesma linha).
- `/admin/agora` e `/agora` ainda não existem na `main` (chegam com f9-04 e f8-04).
- As stacks de e2e dos workers usam o mesmo nome de projeto e as mesmas portas; rodando ao mesmo tempo, uma derruba a outra.

## Correções (f9-07-correcoes)
- `git merge main`: conflitos em `painel/page.tsx`, `navegacao.tsx`, `pagina.tsx` e `busca-global.tsx`. Fiquei com a navegação nova e mantive das outras tarefas: Agora e admin do Agora nos menus, Cupons (admin e fornecedor) e a paleta da f9-03 (`BuscaGlobal perfil`, agora também no admin), que abre pela busca grande e pelo campo do topo. Ícones `raio`/`relogio` deduplicados.
- Sacola única no cardápio do Agora: o + abre a `FolhaItem`, − / + ajusta, reserva com horário vai para a sacola, "Revisar e pedir" é `AcaoPrincipalFixa` no celular, observações vão no pedido. O "Repetir o último" usa a sacola (com Desfazer). `carrinho.ts` removido. O cupom continua no "Finalizar pedido", e o "Continuar o pedido" da sacola abre direto essa revisão (`?finalizar=1`).
- Removidos `prefetchAgora`/`lib/rotas-agora.ts`; `AGORA_PRONTO = true`, ícone `raio`, item "Pra agora" da busca vai para `/agora/fornecedores/:id`.
- Cupons no Perfil: organizador → `/conta/cupons` (nova, `GET /cupons/meus`), fornecedor → `/fornecedor/cupons`, admin → `/admin/cupons`.
- Chamado do Agora: o botão principal passou a ser `AcaoPrincipalFixa`.
- Verificação: build e lint ok. E2E na stack própria `combina-e2e-opus3` (portas 3310/4310, sub-rede 172.29.79.0/24, override fora do repo): 23 passando — fluxo 8/8, aparencia 4/4, navegacao 6/6 e navegacao-inferior 5/6.
- Três falhas eram dos testes e foram corrigidas:
  - `agora.spec` (nos dois tamanhos) procurava o cartão antigo "Pra agora" do Início; agora entra pela categoria "Agora".
  - O teste de rolagem da barra no celular usava uma página curta demais, e no fim dela a barra volta de propósito.
  - A nova rodada desses dois specs foi encerrada pelo sistema por falta de memória antes de começar. **Falta rodar `agora` e `navegacao-inferior` de novo.**
