# Tarefa f7-23 — API do admin: ficha 360, qualidade, configurações, comunicados, catálogo, LGPD e saúde

Executor: Antigravity

Branch: `tarefa/f7-23-api-admin-gestao` (a partir da `main`; roda em paralelo com a f7-22)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-23-api-admin-gestao-relatorio.md`.
Base: itens 4 a 10 de `docs/admin-levantamento.md`. Tudo só ADMIN, auditado quando altera algo.

1. **Ficha 360**: `GET /admin/usuarios/:id/ficha` e `GET /admin/fornecedores/:id/ficha` (conta, eventos/contratações,
   avaliações dadas/recebidas, denúncias, ocorrências, sessões ativas, auditoria recente) + `POST
   /admin/usuarios/:id/encerrar-sessoes`.
2. **Qualidade**: `GET /admin/fornecedores/qualidade?ordem=&alerta=` (nota, taxa/tempo de resposta, cancelamentos,
   ocorrências, inatividade, alertas).
3. **Configurações**: tabela `configuracoes_plataforma` (chave, valor JSON validado por esquema, atualizadoPor/Em).
   `GET/PUT /admin/configuracoes` para % do sinal, prazos, crédito da indicação etc.; as regras de negócio passam a
   ler daí (com cache curto e padrão = valores atuais). Validação de faixas (ex.: sinal 30–50%).
4. **Comunicados**: `POST /admin/comunicados` (público: todos/fornecedores/organizadores; título, texto curto, link
   relativo; agora ou agendado), entrega como notificação interna + push respeitando preferências; histórico e
   `DELETE` de agendado.
5. **Catálogo**: categorias (ativa, ordem, ícone) e destaques da página inicial (fornecedores escolhidos, ordem,
   validade) — `GET/PUT`; a vitrine pública e o marketplace respeitam categoria inativa.
6. **LGPD**: registrar pedidos de exportação/exclusão (já existem as ações na conta) e `GET /admin/lgpd` com prazo
   (15 dias) e status.
7. **Saúde**: `GET /admin/saude` — banco (latência), e-mail, push (VAPID configurado?), geocodificação, última execução
   e resultado de cada cron (registre isso numa tabela `execucoes_rotina`), últimos erros (só mensagem/rota/hora, sem
   dados pessoais).

## Paralelo
No `schema.prisma` só acrescente no fim; migration com timestamp próprio; não mexa em módulos da f7-22. Banco de
teste `.../eventos_test_f703`.

## Testes
Integração: só admin, auditoria nas alterações, configuração fora da faixa → 400 e regra de negócio usando o valor
novo, comunicado entregue só ao público certo e respeitando preferências, categoria inativa some da vitrine.
build/test/test:integration passam.
