# Relatório f3-03-front-fase3
Branch: tarefa/f3-03-front-fase3
Status: concluído

## Feito
- Cancelar contratação (organizador e fornecedor), só se ATIVA e antes do evento: motivo obrigatório; confirmação mostra o reembolso esperado (100% / 50% com `metadeDecimal` em BigInt, sem float; fornecedor: 100% + aviso de penalidade). Depois: status, quem cancelou, quando, motivo e pagamento REEMBOLSO → `front/src/features/contratacoes/{telas.tsx,actions.ts}`
- Cancelar evento com contratação ativa: 409 vira mensagem clara com orientação → `front/src/features/eventos/actions.ts`
- Avaliar (nota 1–5 por radios acessíveis por teclado + comentário) depois da data do evento, se ATIVA e ainda não avaliou; lista as avaliações dos dois lados → `form-avaliacao.tsx`, `telas.tsx`
- Marketplace: nota média, total e cancelamentos pelo fornecedor na lista e na página; avaliações paginadas na página (`?avaliacoes=`) → `app/organizador/marketplace/`
- Fornecedor vê a reputação do organizador no detalhe da solicitação
- Notificações: contador no cabeçalho de todas as páginas logadas (falha do contador não derruba a página); `/notificacoes` paginada, filtro só não lidas, marcar uma / todas; abrir marca como lida e só segue `link` se for caminho relativo (`/…`, sem `//`, sem `\` nem controle) → `app/notificacoes/`, `features/notificacoes/actions.ts`, `lib/formatar.ts`
- Links gerados pela API conferidos (`/fornecedor/perfil`, `/{organizador,fornecedor}/solicitacoes/:id`, `/{organizador,fornecedor}/contratacoes/:id`): todos existem.

## Verificação
- front: `npm run build` e `npm run lint` ok (0 avisos); api: build ok, 113 testes passando (sem mudanças na API)
- compose: `database`, `api`, `front` healthy
- navegador: organizador cancela com 100% (R$ 4.500,50 reembolsado); diálogo mostra 50% = R$ 2.250,25 quando faltam <7 dias; evento com contratação ativa → mensagem do 409; fornecedor cancela (100% + penalidade); evento passado ajustado via `psql`, avaliação pelos dois lados (nota 4 e 5); marketplace mostra "★ 5,0 (1 avaliação)" e "1 cancelamento pelo fornecedor"; contador 4 → 3 ao abrir uma notificação (segue o link) → zerou com "Marcar todas".
- helper de redirect testado: aceita `/painel`, recusa `//x`, `https://x`, `javascript:`, barra invertida e caracteres de controle.

## Desvios do pedido
- Testado com override local (portas 3001/4001, sub-rede 172.29.88.0/24, `COOKIE_SEGURO=false` por causa do cookie `Secure` em HTTP fora de localhost); nada disso foi commitado.
- A API limita login a 5/min por IP: para montar os dados de teste tive de esperar o limite zerar.

## Dúvidas
- `link` da notificação vem do cliente na Server Action (argumentos ligados são criptografados pelo Next); se alguém adulterar, o pior caso é um caminho interno do próprio site. Mais robusto seria um `GET /notificacoes/:id` na API para ler o link no servidor.
- Rejeitar proposta/solicitação não gera notificação para o fornecedor em alguns fluxos? Não verifiquei todos os tipos; só conferi os links.
