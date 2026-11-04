# Tarefa f7-09 — Termos, privacidade (LGPD), consentimento e ajustes de ambiente

Executor: Sonnet

Branch: `tarefa/f7-09-lgpd-ambiente`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f7-09-lgpd-ambiente-relatorio.md`.
O Combina é, por ora, trabalho de faculdade (sem pagamento real, sem domínio). Deixe isso claro nos textos.

## 1. Páginas legais
- `/termos` e `/privacidade` (públicas, boas de ler: sumário lateral, âncoras, data de vigência, versão). Conteúdo
  coerente com o que o sistema faz de fato (`docs/especificacao.md`): dados coletados, finalidades, bases legais,
  retenção, compartilhamento (fornecedor ↔ organizador), localização (não guardamos coordenadas), cookies
  (só essenciais + preferências), direitos do titular e como exercer (exportar dados e excluir conta já existem em
  `/conta`), contato do encarregado (placeholder). Aviso de projeto acadêmico e pagamentos simulados.
- Links no rodapé, no cadastro e no menu da conta.

## 2. Consentimento
- Cadastro: caixa "Li e aceito os Termos e a Política de Privacidade" obrigatória. Se a API não guardar a versão
  aceita, registre em "Dúvidas" (não mexa na API além das suas áreas).
- Aviso de cookies discreto (vidro), só informativo, já que usamos apenas essenciais/preferências; dispensável e
  lembrado no aparelho.

## 3. Ambiente
- `SITE_URL` no `docker-compose.yml` e `.env.example` (padrão `http://localhost:3000`), usado pelas vitrines/sitemap
  da f7-06.
- Placeholders `VAPID_PUBLICA`, `VAPID_PRIVADA`, `VAPID_ASSUNTO` no `.env.example` e repassados à API no compose
  (vazios = push desligado), para a f7-02.
- Confira o primeiro run do CI no GitHub (`gh run list --limit 3`, `gh run view`): se falhar, corrija o que for das suas
  áreas e descreva o resto no relatório.

## Verificação
Front: build e lint; `npm run e2e` continua verde (acrescente um teste para o aceite obrigatório no cadastro).
Navegador em 375 e 1280 px, claro e escuro.
