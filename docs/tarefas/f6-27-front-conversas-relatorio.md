# Relatório f6-27
Branch: tarefa/f6-27-front-conversas
Status: concluído

## Feito
- Tela de Conversas (substitui a provisória): lista com avatar, nome, evento, prévia, hora relativa, selo de não lidas e ícone de silenciada; filtros Todas / Não lidas / Arquivadas; busca (300 ms); rolagem infinita por cursor; esqueleto, vazio ilustrado e erro com "Tentar de novo" → `features/conversas/lista-conversas.tsx`, `actions.ts`.
- Tempo real: uma conexão por aba (`ao-vivo.ts`) escuta `conversa:atualizada`; a conversa sobe ao topo com a nova prévia e o selo muda sem recarregar; o total é recalculado no servidor (agrupado em 300 ms).
- Computador: duas colunas (lista + chat em `/conversas/[solicitacaoId]`); celular: lista → chat em tela cheia com voltar → `features/conversas/shell.tsx`, `app/conversas/**`. Abrir a conversa marca como lida (`POST /conversas/:id/lida`).
- Arquivar/desarquivar e silenciar pelo menu (⋯) e, no celular, arrastando o item para a esquerda (Motion), com "Desfazer".
- Selo do total de não lidas na aba Conversas (barra superior e do celular) e no título da página, por `ConversasAoVivo`/`SeloNaoLidas` → `components/layout/conversas-ao-vivo.tsx`, `navegacao.tsx`, `pagina.tsx`.
- Barra do celular com 5 abas: organizador Início, Eventos, Buscar, Conversas, Conta; fornecedor Início, Pedidos, Agenda, Conversas, Conta (fonte 11 px, alvo 48 px). Favoritos/Contratações (e Minha loja/Serviços/Contratações do fornecedor) foram para o menu da conta e para o topo de `/conta`. Barra superior do computador mantém os itens + Conversas. Admin inalterado.
- Atalho evento → busca: botão "Buscar fornecedores perto do evento" abre `/organizador/marketplace?eventoId=…` com cidade e bairro do evento (só o dono do evento; a paginação e os filtros mantêm o `eventoId`).

## Verificação
- build e lint: ok. API não alterada.
- Navegador (375 e 1280 px, claro e escuro), duas contas (organizador e fornecedor) conversando: conversa sobe ao topo com a prévia, selo no item/aba/título, filtro Não lidas, abrir zera o selo, mensagem na conversa aberta não gera selo, arquivar → Arquivadas → desarquivar (menu), barra do celular com 5 abas, evento → busca.
- Não conferido: o arraste para arquivar com toque real (só o menu foi exercitado); os avatares aparecem quebrados no ambiente de teste (sem pasta de uploads).

## Desvios do pedido
- Hora relativa e "agora" são calculadas ao carregar/atualizar a lista, sem relógio que avance sozinho.
- Fornecedor: a aba "Agenda" ficou no lugar de "Agenda/Contratações"; Contratações está em Conta.

## Dúvidas
- nenhuma
