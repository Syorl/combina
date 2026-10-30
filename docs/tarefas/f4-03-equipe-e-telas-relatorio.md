# Relatório f4-03-equipe-e-telas
Branch: tarefa/f4-03-equipe-e-telas
Status: concluído

## Feito
- Migration `20261030180000_equipe_evento`: `membros_evento` (único por evento+usuário), `StatusMembro`, `Tarefa.responsavelId` (FK, SetNull), tipo `CONVITE_EQUIPE`. Linhas novas no `schema.prisma`: modelos no fim + relações em Evento/Usuario/Tarefa.
- API `api/src/modules/equipe/`: `POST /eventos/:id/equipe/convites` (202 com a mesma mensagem para e-mail existente, inexistente, o próprio dono e conta de outro perfil; notificação `CONVITE_EQUIPE` com link `/painel`), `GET /convites`, `POST /convites/:id/aceitar|recusar`, `GET /eventos/:id/equipe` (e-mails só para o dono), `DELETE /eventos/:id/equipe/:membroId`, `POST /eventos/:id/equipe/sair`, `GET /eventos/equipe`. Limite de 20 (convidados + ativos), reconvite depois de recusa/remoção.
- `EventosService.exigirAcessoEvento(usuarioId, eventoId, { escrita })` (dono ou membro ATIVO; senão 404; escrita bloqueada em evento cancelado) usado em tarefas e cronograma. Orçamento, gastos, solicitações, contratações, cancelamento e chat seguem só do dono.
- Tarefa: `responsavelId` (dono ou membro ativo; outro → 400; `null` limpa) mantendo o texto livre; projeção devolve o nome do responsável. Cronograma: membro vê o fornecedor e o serviço das contratações, não o texto da proposta.
- Front: abas no evento (Resumo, Orçamento, Tarefas, Cronograma, Equipe; membro só Tarefas e Cronograma), orçamento (teto, tetos por categoria, gasto/saldo com alerta de estouro, gastos CRUD), checklist de tarefas (status, prazo, responsável), cronograma (itens da contratação somente leitura), equipe (convite com mensagem genérica, lista, remover), painel com convites pendentes e "Eventos da equipe", "Sair da equipe". Dinheiro em BRL sem float.

## Verificação
- api: build ok; `npm test` 145 passando; `test:integration` 106 passando (17 novos em `equipe.spec.ts`: membro lê/escreve tarefas e cronograma; 404 em orçamento, gastos, evento, edição/cancelamento, solicitações, propostas, chat, contratações e cancelamento de contratação; convidado/recusado/removido → 404; mesma resposta para e-mail inexistente; terceiro não responde convite alheio; limite de 20; responsável inválido → 400)
- front: build e lint ok; compose healthy
- navegador (dois contextos): dono convida (mesma mensagem para e-mail com e sem conta) → membro vê o convite no painel e aceita → cria tarefa com responsável e conclui, vê o cronograma com a contratação marcada → orçamento, equipe, resumo e contratação por URL direta mostram "Página não encontrada" → dono vê a tarefa e remove o membro → membro perde o acesso. Dono: teto R$ 1.000 com contratação de R$ 4.500,50 mostra "Orçamento estourado em R$ 3.500,50"; gasto de R$ 1.234,56 soma no saldo.

## Desvios do pedido
- A rota `GET /eventos/equipe` está declarada no `EventosController` (antes de `:id`), delegando ao `EquipeService`, para não ser capturada por `:id`.
- Teste com override local não commitado (portas 3001/4001/5434, sub-rede 172.29.88.0/24, `COOKIE_SEGURO=false`).
- Corrigi na tela de gastos o deslocamento de um dia: a API devolve a data pura (`date`) à meia-noite UTC; passei a exibi-la em UTC.

## Dúvidas
- Páginas 404 do Next saem com HTTP 200 quando já há `loading.tsx` (a resposta começa antes do `notFound()`); o conteúdo é "Página não encontrada" e a API devolve 404 de verdade. Se quiser o status certo, remover os `loading.tsx` ou checar acesso em middleware.
- A lista da equipe expõe `usuarioId` dos membros ativos para o select de responsável (visível a dono e membros); não expõe e-mail a membros.
- Notificação `CONVITE_EQUIPE` aponta para `/painel` (onde estão os convites), como pedido.
