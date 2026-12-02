# Relatório f10-04-voltar-migalhas-e-saidas-emergencia
Branch: tarefa/f10-04-voltar-migalhas
Status: concluído

## Feito
- `CabecalhoSecundario` (celular, < 768 px): ← com alvo de 44×44 que sobe um nível, título truncado (aparece com fade quando o h1 sai da tela, para não repetir o nome) e ação opcional à direita. Fica preso no topo e toma o lugar do cabeçalho global nas páginas secundárias; a barra inferior continua → `components/layout/cabecalho-secundario.tsx`, `globals.css`
- Vale para toda página com `Pagina` a dois níveis ou mais do Início (detalhes, edições, subtelas), pela `Trilha`. A `Pagina` ganhou `trilha` (nomes dos níveis de cima e rótulo curto) e `acaoTopo` → `components/layout/trilha.tsx`, `pagina.tsx`
- Migalhas no computador com nomes reais: "Início › Meus eventos › Casamento › Orçamento". Nomes vêm da página (subpáginas de evento passam o nome do evento) ou ficam lembrados na sessão ao abrir um detalhe. Nós intermediários são links com alvo de 44 px e foco visível. Rótulos novos: convidados, check-in, cupons, agora, pedidos, grupos, Dia D → subpáginas em `app/organizador/eventos/[id]/*`
- Cardápio do Agora (não usa `Pagina`): cabeçalho secundário no celular e "Abertos perto" com alvo de 44 px no computador.
- Links de voltar finos (24 px) das telas de contratação e contrato viraram botão `LinkVoltar` (ícone e 44 px) → `components/ui/blocos.tsx`, `features/contratacoes/*`
- Saídas de emergência: hook `useVoltarFecha`. O voltar do aparelho/navegador fecha o diálogo sem sair da tela nem perder a sessão. Com dois diálogos empilhados fecha só o de cima, e links dentro do diálogo desfazem a entrada antes de navegar → `components/ui/voltar-fecha.ts`
  - Ligado por padrão em toda `Folha` (Esc, fundo, ✕ de 44 px e arraste já existiam).
  - Também na busca global (✕ de 44 px agora também no computador; escolher um resultado navega sem deixar entrada), na galeria do portfólio e no visualizador de foto do chat.

## Verificação
- build: ok · lint: ok · tsc: ok (depois de dois `git merge origin/main`, sem conflitos; Next 16.4.6)
- e2e (stack `combina-e2e-opus3` desta worktree, só `voltar-migalhas.spec.ts`, 1 worker, três rodadas): os 4 testes × 2 tamanhos passaram em alguma rodada com o código final.
  - Corrigi um erro do teste: o ✕ era medido no meio da animação de entrada (43,7 px); agora o teste espera a medida assentar.
  - As outras falhas foram de infraestrutura, não de tela: login voltando para `/auth/login`, campo sem resposta e `ERR_CONNECTION_RESET` no primeiro acesso logo depois da stack subir, com pouca memória livre.
  - Na última rodada, só no computador: 3/4 (a falha foi esse `ERR_CONNECTION_RESET`). O mesmo teste passou no computador na primeira rodada.
- Antes da pausa rodei voltar-migalhas, aparencia, navegacao, navegacao-inferior, acesso, popup-acesso, fluxo e agora com 1 worker. O log se perdeu na pausa; o coordenador informou que passou.
- `npm test` não existe em `front/` (só build e lint); rodei os dois.

## Desvios do pedido
- O título no cabeçalho secundário só aparece quando o h1 da página rola para fora, para não repetir o nome logo abaixo.
- Dia D (tela cheia própria, com voltar próprio) e conversa (já tinha ← de 44 px) ficaram como estavam.
- `aparencia.spec`: espera o histórico assentar depois do Esc antes de recarregar, porque o menu da conta agora tem "voltar fecha".

## Dúvidas
- nenhuma (o aviso de segurança do Next 16.4.3 sumiu com o merge da main no 16.4.6 + `npm install`; não rodei o `next upgrade` sugerido).
