# Relatório f7-17 — Aguentar a turma de 100 pessoas na mesma rede

Branch `tarefa/f7-17-turma-100` (a partir da `main`, com a f7-10 e depois `git merge main` com os itens 5 a 7).

## O que foi feito
1. **Auth por IP + conta** (`api/src/shared/guards/throttler-turma.guard.ts`, `ThrottlerTurmaGuard`, guard global no lugar do `ThrottlerGuard`).
   Em `POST /auth/*` o limite de 5/min (`THROTTLE_AUTH_LIMITE`) vale por **IP + e-mail normalizado** (minúsculo, sem espaços); sem e-mail no corpo usa o token do corpo
   (redefinir senha) ou o da sessão. Tudo vira hash SHA-256: nenhum e-mail fica na chave do limitador nem em log. Um segundo limitador `auth-ip` dá o teto por IP só nessas rotas
   (`THROTTLE_AUTH_IP_LIMITE`, padrão 60/min). Colegas na mesma rede não se afetam; quem erra a senha de uma conta continua limitado.
2. **Limite global configurável**: `THROTTLE_GLOBAL_LIMITE` (padrão 100/min por IP), validado na inicialização junto com os outros (`validarLimitesTurma`).
   Valores de apresentação: 2000 (global) e 600 (auth por IP) — `docs/deploy.md`, "Modo apresentação". Socket do chat segue fora (o guard foi corrigido para o contexto WebSocket, sem cabeçalhos HTTP).
3. **Teste de carga**: `e2e/carga/turma.mjs` (Node puro, sem dependência nova): 100 usuários do mesmo IP × 5 rodadas — login, início, cidade, loja, `/auth/me`, conversas, não lidas, ler e enviar mensagem.
4. **Testes**: `api/tests/unit/throttler-turma.spec.ts` (mesmo IP com e-mails diferentes passa; mesmo e-mail com caixa/espaços é limitado; teto por IP; logado tem balde por pessoa e token falso cai no IP; segredo interno; contexto sem cabeçalhos; validação de env).
5. **Identidade do front** (rotas públicas): o servidor do front manda `X-Combina-Interno: <INTERNO_SEGREDO>` (comparação em tempo constante). Com o segredo válido a API usa o balde `front-interno` e multiplica o limite da rota por `THROTTLE_INTERNO_FATOR` (50). Sem `INTERNO_SEGREDO` configurado o recurso fica desligado; o nginx só repassa `X-Forwarded-For`/`Host`, então o cabeçalho vindo da internet não chega à API. Segredo mínimo de 16 caracteres.
6. **Cadastro com `?indicacao=`**: `PaginaAcesso` → `PopupAcesso` → `FormCadastro` (campo oculto) → `cadastrar` envia `codigoIndicacao` (só `[A-Za-z0-9]{3,20}`; a API valida de novo).
7. **e2e verde** (ver abaixo).

Além do pedido (necessário para a turma de verdade):
- **Rotas logadas por pessoa, não por IP**: com o JWT válido o balde é `u:<id>` (conversas, chat, favoritos…); sem isso 100 logados no mesmo Wi-Fi dividiriam 60/min de `/conversas`. Token com assinatura inválida cai no balde do IP (não ganha balde novo).
- **nginx de produção também bloqueava a turma** (30 r/s e 10 r/m por IP em `/auth/`): os limites viraram variáveis (`NGINX_LIMITE_GERAL`, `NGINX_BURST_GERAL`, `NGINX_LIMITE_AUTH`, `NGINX_BURST_AUTH`, `NGINX_CONEXOES`) com os mesmos padrões de antes.
- Compose (dev, prod e e2e), `.env.prod.example`, `api/.env.example`, `README.md` e `docs/deploy.md` atualizados. O compose do e2e sobe em "modo apresentação".

## Resultado do teste de carga (stack do e2e no Docker Desktop do Windows, modo apresentação)
`node carga/turma.mjs`: 100 usuários × 5 rodadas, mesmo IP, 45 s, 3130 pedidos (~70/s).
- **Erros: 0** — nenhum 429, nenhum 5xx/falha de rede.
- Antes de ajustar: com os limites padrão a turma foi bloqueada (40 logins em 429 por causa do teto de 60/min por IP, e `/publico/*` em 429); por isso o "modo apresentação" é obrigatório para apresentar.
- p95 por rota: login 3,0 s (100 logins em rajada, bcrypt) · início 2,7 s · cidade 2,7 s · loja 2,3 s (renderização no servidor, 500 pedidos cada) · `/auth/me` 107 ms · conversas 74 ms · não lidas 60 ms · enviar mensagem 31 ms.
- Pico por container: front 377 MB · api 285 MB · banco 119 MB (CPU baixa na amostragem de 3 s; o gargalo é o front renderizando e o bcrypt do login).
- **Recomendação de servidor**: 2 vCPU e 4 GB de RAM atendem a turma com folga (soma dos picos ≈ 0,8 GB + sistema); 1 vCPU funciona, mas o p95 de login e das páginas renderizadas sobe. Ligar o modo apresentação (`docs/deploy.md`). O limite é o front (SSR); não há cache por página de visitante além do ISR de 10 min das rotas públicas.

## Verificação
- API: `npm run build` ok; `npm test` 304 passam. `npm run test:integration` **não rodei** (as suítes de integração têm erros de tipo e falhas herdadas, f7-14, fora desta tarefa).
- Front: `npm run lint` e `npm run build` ok.
- e2e: `npm run e2e` → **56 passam, 2 pulados** (o teste de escrita da moderação só roda no desktop), nenhuma falha.
  - Corrigidos: `fluxo.spec` (data e cidade do assistente: a página atualiza após salvar o rascunho e pode zerar o campo nos primeiros milissegundos; o teste repete até assentar), `moderacao-admin.spec` (usava helpers que não existiam em `base.ts`: `CONTAS`, `API`, `chamarApi`, `SEM_WCAG`; adicionados, WCAG automático segue desligado por não haver axe-core, e a contratação da avaliação é descoberta pela API em vez de um id fixo), `push-indicacao-admin.spec` (clique no rótulo do interruptor, o input é `sr-only`), "visitante favorita" (agora sem `skip`, a vitrine pública tem dados) e novo teste do `?indicacao=`.
  - Bug real achado no caminho e corrigido: `CoracaoFavorito` ignorava a atualização do servidor depois de concluir o favorito do visitante (continuava como "Favoritar").
  - Bug meu corrigido: o guard quebrava no WebSocket do chat (sem `headers`); coberto por teste.
- Não feito: navegador manual em 375/1280 px, claro/escuro (nada de visual novo nesta tarefa além do formulário de cadastro).

## Observações para a revisão
- Segurança: o segredo interno nunca vai ao navegador (só `process.env` do servidor do front); `INTERNO_SEGREDO` vazio = recurso desligado; o multiplicador só vale com o cabeçalho correto. Sem e-mail em log/chave. Chave por conta só em `POST /auth/*`.
- Risco conhecido: o teto por IP de auth (60/min por padrão) é intencionalmente baixo fora da apresentação.
- Dica: `E2E_MANTER=1` mantém a stack; use `e2e/node_modules/.bin/playwright` (o `npx` de fora baixa outro Chromium).
