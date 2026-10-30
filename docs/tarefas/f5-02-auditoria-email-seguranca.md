# Tarefa f5-02 — Auditoria, e-mail SMTP e reforços de autenticação

Executor: Sonnet

Branch: `tarefa/f5-02-auditoria-email-seguranca`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f5-02-auditoria-email-seguranca-relatorio.md`.
Leia `docs/especificacao.md` (decisões 12 e 14). O Antigravity faz denúncias/moderação em paralelo noutra branch:
no `schema.prisma` só acrescente no fim (e o mínimo de linhas de relação).

## 1. Auditoria (`modules/auditoria`)
- `RegistroAuditoria` (`registros_auditoria`): acao (enum), atorId (opcional, ex.: login falho), alvoTipo, alvoId,
  ip, detalhes (JSON pequeno, **sem senha, token, hash ou texto de mensagem**), criadoEm. Índices em (criadoEm),
  (atorId, criadoEm), (acao, criadoEm).
- Imutável: só INSERT pela aplicação. Garanta também no banco (trigger que recusa UPDATE/DELETE, ou role sem permissão
  — escolha e justifique; a limpeza de testes precisa continuar funcionando).
- Registrar: login ok e falho (e-mail tentado só como hash ou mascarado), cadastro, pedido e conclusão de recuperação
  de senha, troca de senha, ações do admin (aprovar/rejeitar/suspender fornecedor; as decisões de denúncia entram
  quando a f5-01 chegar — deixe o `AuditoriaService.registrar` pronto e documentado), aceite de proposta, cancelamento
  de contratação e de evento, convite/aceite/remoção/saída de equipe.
- Falha ao gravar auditoria não pode derrubar a ação do usuário (logar o erro), exceto onde já houver transação.
- `GET /admin/auditoria` (só ADMIN; paginado; filtros acao, atorId, período).

## 2. E-mail por SMTP
- `MailService` com `EMAIL_MODO=simulado|smtp`; SMTP por `SMTP_HOST`, `SMTP_PORT`, `SMTP_USUARIO`, `SMTP_SENHA`,
  `SMTP_REMETENTE`, `SMTP_SEGURO` (TLS). Com `smtp`, validar as variáveis na inicialização. Timeout curto; erro de
  envio não vaza para o usuário (recuperação de senha continua respondendo 202). Atualize `.env.example` e README.

## 3. Reforços de autenticação
- **Invalidar JWT após troca/redefinição de senha:** ex.: `Usuario.versaoSessao` (int) no payload, conferida no
  `JwtAuthGuard` e no handshake do socket (ticket só para sessão válida).
- **Bloqueio de conta pelo admin:** `Usuario.bloqueadoEm` + `POST /admin/usuarios/:id/bloquear|desbloquear` (motivo;
  não pode bloquear a si mesmo nem outro ADMIN); conta bloqueada não loga (mesma mensagem genérica do login errado),
  sessões existentes caem (versão de sessão) e o fornecedor bloqueado some do marketplace. `GET /admin/usuarios`
  (paginado, busca por nome/e-mail).
- `THROTTLE_AUTH_LIMITE` opcional (padrão 5/min) para relaxar só em testes; recuse valor acima de 100 se
  `NODE_ENV=production`.

## 4. Testes
Integração: login falho gera registro sem a senha; UPDATE/DELETE direto na tabela de auditoria falha; token antigo
→ 401 após redefinir senha; bloqueado não loga e perde a sessão; não-admin → 403 nas rotas novas; SMTP com transporte
mockado (sem rede).

## Fora do escopo
Denúncias/moderação, `front/` (as telas vêm na f5-03), deploy.

## Pronto quando
`api/`: build, `npm test`, `npm run test:integration`. `docker compose up --build -d` healthy e login pelo navegador
funcionando (com `EMAIL_MODO=simulado`).
