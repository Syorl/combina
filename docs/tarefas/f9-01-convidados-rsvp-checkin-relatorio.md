# Relatório f9-01-convidados-rsvp-checkin
Branch: tarefa/f9-01-convidados-rsvp-checkin
Status: concluído

## Feito
- Lista de convidados (nome, contato, grupo, acompanhantes, restrição), contadores, importação de texto/CSV (até 1000 linhas, só texto, erros por linha) → `api/src/modules/convidados/*` (novo módulo), migration `20261106000000_convidados_rsvp_checkin`, `front/src/app/organizador/eventos/[id]/convidados`
- Convite público `/convite/[codigo]` com Open Graph, `noindex` e `referrer: no-referrer`; endereço só depois de confirmar; vou/talvez/não vou, acompanhantes até o limite, restrição, .ics → `controller/convite-publico.controller.ts`, `front/src/app/convite/[codigo]/page.tsx`, `features/convidados/convite-publico.tsx`
- Link próprio por convidado: token de 32 bytes, só o hash SHA-256 fica em `tokens_convidado` (até 10 links válidos por convidado; gerar um novo não invalida o já enviado)
- Lembrete por e-mail com o modelo HTML novo `convite-evento` (layout da f7-30), um por convidado a cada 24 h, só para quem tem e-mail e não recusou
- Check-in: QR (link + token) na página de quem confirmou; tela de check-in com BarcodeDetector e busca por nome quando não houver; lista ao vivo (atualiza a cada 10 s); só no dia do evento (fuso de Brasília), só dono e equipe ativa; tem "desfazer" → `features/convidados/checkin.tsx`, `.../[id]/checkin`
- Integração: `GET /eventos/:id/orcamento` traz `convidados { estimados, confirmados, pessoasConfirmadas }`; bloco "Por pessoa" no orçamento; restrições enviadas no chat do buffet contratado (categoria BUFFET) com um clique
- Segurança: IDOR por evento em todas as rotas (testado), mass assignment barrado pelo DTO, throttle nas rotas públicas (60/30/10 por min) e em importar/lembretes/link; código do convite validado por pipe; nada de contato na resposta pública
- Abas Convidados e Check-in no evento (dono e equipe)

## Verificação
- api build: ok · api test: 404 passando (38 suítes)
- test:integration (banco eventos_test_f704): 412 passando, 1 falhando — `data-ocorrencias-substitutos` compara `toISOString().slice(0,10)` e falha quando UTC já virou o dia e Brasília não (rodou ~23h BRT); não mexe no meu código. Suíte nova `convidados-rsvp-checkin`: 11/11
- front lint: ok · front build: ok
- E2E (Playwright, 375 e 1280 px): o organizador cria e importa a lista → um convidado confirma pelo link (aparecem endereço e QR, OG ok, contato não aparece) → o membro da equipe faz check-in pela busca; sem rolagem horizontal

## Desvios do pedido
- Dependência nova no front: `qrcode` (+ `@types/qrcode`) para gerar o SVG do QR no servidor; não há gerador de QR no projeto
- `infra/nginx`: `Permissions-Policy` passou de `camera=()` para `camera=(self)`, senão a leitura do QR fica bloqueada em produção
- Calculadora (f8) ainda não existe na main: a integração foi só com o orçamento; quando a f8 entrar, ela pode ler `orcamento.convidados.pessoasConfirmadas`
- E2E rodou num banco próprio `eventos_test_f901`: outro worker recriou o schema do f704 no meio do teste

## Dúvidas
- A equipe vê a lista com contatos e faz check-in, mas não cria, edita nem remove convidados (só o dono). Confirmar se é isso mesmo
- Check-in aceita qualquer convidado da lista (também quem não confirmou e apareceu); a tela mostra o status
- O link individual é gerado na hora (o token não fica guardado). Por isso "Link do convite" sempre gera um novo, e os anteriores continuam valendo
