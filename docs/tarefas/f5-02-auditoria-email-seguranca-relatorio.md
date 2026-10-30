# Relatório f5-02-auditoria-email-seguranca
Branch: tarefa/f5-02-auditoria-email-seguranca
Status: concluído

## Feito
- Migration `20261030200000_auditoria_sessao_bloqueio`: enum `AcaoAuditoria`, tabela `registros_auditoria` (índices em criadoEm, atorId+criadoEm, acao+criadoEm; sem FK para o ator, assim registra login falho e sobrevive a qualquer mudança em usuários), `Usuario.versaoSessao`, `bloqueadoEm`, `motivoBloqueio`. No `schema.prisma`: modelos no fim, três campos em `Usuario` e nenhuma relação nova.
- **Auditoria** `api/src/modules/auditoria/`: `AuditoriaService.registrar` (nunca lança; erro vai para o log) e `registrarEm(tx, …)` (dentro de transações: aceite de proposta e cancelamento de contratação). IP vem de um `AsyncLocalStorage` preenchido por middleware (respeita `trust proxy`). `sanearDetalhes` descarta chaves de senha/token/hash/texto/mensagem, só aceita valores simples, corta strings e limita o tamanho. `GET /admin/auditoria` (ADMIN; paginado; `acao`, `atorId`, `de`, `ate`; devolve `atorNome`).
- Registrado: login ok/falha (e-mail só como SHA-256; motivo real `senha_incorreta|conta_inexistente|conta_bloqueada` fica só na auditoria), cadastro, pedido e conclusão de recuperação, troca de senha, aprovar/rejeitar/suspender fornecedor, bloqueio/desbloqueio, aceite de proposta, cancelamento de contratação e de evento, convite/aceite/recusa/remoção/saída de equipe. `ADMIN_DENUNCIA_DECIDIDA` já existe no enum e o `registrar` está documentado no comentário da classe e no README, pronto para a f5-01.
- **Imutabilidade no banco: trigger** `BEFORE UPDATE OR DELETE` por linha que levanta exceção. Escolhi trigger em vez de role sem permissão: a role exigiria um usuário de banco separado e complicaria o `migrate deploy`, que roda como dono; o trigger protege contra bug ou injeção na aplicação. `TRUNCATE` não dispara trigger de linha, então a limpeza dos testes segue funcionando. Limite honesto: o dono do banco pode remover o trigger (ação de infraestrutura).
- **E-mail SMTP** (`nodemailer`, dependência nova): `EMAIL_MODO=simulado|smtp`, `SMTP_HOST/PORT/USUARIO/SENHA/REMETENTE/SEGURO`; validação na inicialização (modo, obrigatórias, porta, usuário e senha juntos, `SMTP_SEGURO` booleano); timeouts de 5 s (conexão/greeting) e 10 s (socket); transporte reaproveitado; erro de envio não vaza (recuperação segue em 202). `.env.example` e README atualizados.
- **Sessões:** `versaoSessao` no JWT (`v`), conferida no `JwtAuthGuard` (uma consulta por requisição; também recusa conta inexistente ou bloqueada). Redefinir/alterar senha e bloquear incrementam a versão. Novo `POST /auth/alterar-senha` (a "troca de senha" pedida não existia): confere a senha atual, derruba os outros tokens e devolve sessão nova. Socket: o ticket só vale para conta não bloqueada, a versão é guardada na conexão e cada evento (`entrar`, `enviar`, `lidas`) rechecada; sessão caída desconecta.
- **Bloqueio** `modules/usuarios`: `GET /admin/usuarios` (busca por nome/e-mail; sem hash), `POST /admin/usuarios/:id/bloquear|desbloquear` (motivo obrigatório; não bloqueia a si mesmo nem outro ADMIN). Bloqueada não loga (mesma mensagem 401), perde a sessão e o fornecedor some da lista e da página pública do marketplace.
- `THROTTLE_AUTH_LIMITE` (padrão 5): lido a cada requisição; validado na inicialização (inteiro ≥ 1; > 100 recusado com `NODE_ENV=production`).

## Verificação
- api: build ok; `npm test` 155 passando; `test:integration` 120 passando (14 novos em `auditoria-seguranca.spec.ts`: login falho sem senha nem e-mail em claro, UPDATE/DELETE bloqueados e TRUNCATE ok, token antigo 401 após redefinir e após alterar senha, bloqueado não loga/perde sessão/some do marketplace/volta ao desbloquear, não-admin 403, SMTP com transporte mockado e falha sem vazamento, filtros e paginação)
- `docker compose up --build -d` healthy (9 migrations aplicadas); login pelo navegador ok com `EMAIL_MODO=simulado`; `GET /admin/auditoria` mostra IP real e ator; `DELETE` direto no psql recusado pelo trigger.
- Override local não commitado (portas 3001/4001/5434, sub-rede 172.29.88.0/24, `COOKIE_SEGURO=false`).

## Desvios do pedido
- Adicionei `POST /auth/alterar-senha` e `AlterarSenhaDto` (sem isso não havia "troca de senha" para auditar nem para invalidar sessões). A tela fica para a f5-03.
- `FornecedoresService.aprovar/rejeitar/suspender` ganharam `adminId` como último parâmetro **opcional** (assim a f5-01 pode continuar chamando `suspender(id, motivo)`; sem `adminId` o registro sai sem ator).
- `JwtAuthGuard` passou a depender de `PrismaService` (global).

## Dúvidas
- Custo: a checagem de sessão faz 1 consulta por requisição autenticada; se pesar, cachear versão/bloqueio por poucos segundos (com o trade-off de atraso na queda da sessão).
- Mensagens de chat para quem está com o socket aberto e já bloqueado ainda são entregues até o próximo evento dele; a conexão só cai quando ele emite algo ou reconecta.
- O motivo de bloqueio vai para `detalhes` da auditoria (texto do admin, truncado em 200 caracteres).
