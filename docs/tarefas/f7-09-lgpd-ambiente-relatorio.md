# Relatório f7-09
Branch: tarefa/f7-09-lgpd-ambiente
Status: concluído

## Feito
- `/termos` e `/privacidade`: públicas, sumário lateral com âncoras, versão (1.0) e vigência (04/11/2026), aviso de projeto acadêmico e pagamentos simulados. A política cobre dados coletados, localização (coordenada não guardada; CEP e rua não guardados), finalidades e bases legais, compartilhamento organizador ↔ fornecedor, cookies (só essenciais e de preferência), retenção (exclusão anonimiza), direitos (links para exportar/excluir em `/conta`) e encarregado (placeholder) → `front/src/app/termos`, `app/privacidade`, `components/legal/*`, `lib/legal.ts`.
- Links nos rodapés (início, vitrines públicas e páginas legais), nas telas de acesso e no menu da conta.
- Cadastro: caixa obrigatória "Li e aceito os Termos de uso e a Política de privacidade" (validação no navegador e no servidor do front) → `features/auth/formularios.tsx`, `actions.ts`.
- Aviso de cookies informativo (vidro), dispensável e lembrado no aparelho → `components/ui/aviso-cookies.tsx`.
- Ambiente: `SITE_URL` (front) e `VAPID_PUBLICA`/`VAPID_PRIVADA`/`VAPID_ASSUNTO` (API, vazios = push desligado) em `docker-compose.yml` e `docker-compose.prod.yml`, com `.env.example` novo na raiz (e notas nos `.env.example` de api/front e no `.env.prod.example`).
- CI: o primeiro run no GitHub falhou só no job e2e (API e front passaram): `ubuntu-latest` agora é Ubuntu 26.04, que o Playwright 1.56 não suporta. Fixei os jobs em `ubuntu-24.04` em `.github/workflows/ci.yml`.

## Verificação
- build e lint do front: ok.
- `npm run e2e` (stack nova): 37 passando, 1 ignorado (avaliação só no 1280), 0 falhando. Testes novos: aceite obrigatório no cadastro (barra sem marcar, cria ao marcar), páginas legais (sumário/âncora, vigência, aviso acadêmico, conteúdo-chave) e aviso de cookies (dispensa e lembra).
- Navegador (375/1280, claro/escuro): `/privacidade` e `/auth/cadastro` conferidos por captura de tela.
- O ajuste do runner não foi reexecutado no GitHub (sem push nesta tarefa): conferir o próximo run.

## Desvios do pedido
- O texto dos documentos é um modelo escrito a partir do que o sistema faz; não passou por revisão jurídica.

## Dúvidas
- A API não guarda o aceite (nem a versão aceita) e rejeita campos desconhecidos no cadastro; por isso o aceite é conferido só no front. Para registrar versão e data do aceite, a API precisa de um campo novo (ex.: `aceiteVersao`, `aceiteEm`) no cadastro.
- Falta definir o e-mail real do encarregado (hoje placeholder em `front/src/lib/legal.ts`).
