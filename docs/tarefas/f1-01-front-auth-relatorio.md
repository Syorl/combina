# Relatório f1-01-front-auth
Branch: tarefa/f1-01-front-auth
Status: concluído

## Feito
- Next.js 16.4.3 (App Router, TS estrito, Tailwind 4, `output: standalone`) → `front/`
- BFF: Server Actions chamam a API no servidor (`API_URL_INTERNA`) → `front/src/features/auth/actions.ts`, `front/src/lib/{api,sessao,config}.ts`
- Telas `/`, `/auth/{cadastro,login,esqueci-senha,redefinir-senha}`, `/painel` (valida cookie via `GET /auth/me`, botão Sair)
- Erros da API tratados em mensagens amigáveis (429, 5xx, 401, 409, 400); sem stack nem corpo bruto
- Dockerfile multi-stage `node:24-alpine`, não-root, healthcheck em `/api/saude`; `profiles` do `front` removido do compose; `.env.example` e README atualizados

## Verificação
- front: `npm run build` ok, `npm run lint` ok (0 avisos)
- api: build ok, testes passando
- compose: `database`, `api`, `front` healthy
- navegador (Playwright): cadastro → painel → sair → esqueci senha (link no log da api) → redefinir → login com senha nova → painel, tudo ok
- Cookie: `sessao` (`httpOnly`, `sameSite=lax`, `secure` em produção, `maxAge` lido do `exp` do JWT). `document.cookie` vazio, `localStorage`/`sessionStorage` vazios: o token não aparece no JS do navegador.

## Desvios do pedido
- `NEXT_PUBLIC_API_URL` removida (nenhum código do navegador usa a API).
- Adicionada dependência `server-only` (garante que lib de sessão/API não vá para o bundle do cliente).
- Variável opcional `COOKIE_SEGURO=false` para rodar produção em HTTP puro (documentada no README).
- Porta 4000 do host estava ocupada por outro projeto; testei a API em 4001 com override temporário (não commitado).
- Proteção de rota feita nas páginas (`obterUsuario`), não em middleware.

## Dúvidas
- nenhuma
