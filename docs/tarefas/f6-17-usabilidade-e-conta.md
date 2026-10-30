# Tarefa f6-17 — Usabilidade, recursos visuais e gestão completa da conta

Executor: Sonnet

Branch: `tarefa/f6-17-usabilidade-e-conta` (a partir da `main` com a f6-16)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-17-usabilidade-e-conta-relatorio.md`.
Feedback do usuário (dono do produto): "ainda falta usabilidade e recursos visuais"; "o usuário não tem uma gestão tão
boa na conta dele"; gosta de **popups** e **botões arredondados**. Telas de referência: `Conta.dc.html`,
`WebConta.dc.html`, `Estados*.dc.html`, e o restante de `docs/design/combina/`.

Antes de implementar, **use as skills de UX disponíveis** para auditar o front atual e guiar as mudanças:
`vectorlab-ux-skills:ux-audit` (primeiro), depois as específicas que o audit apontar (`forms`, `errors`,
`empty-states`, `loaders`, `icon-buttons`, `labels`, `verbs`, `page-patterns`, `surfaces`, `motion`) e
`design-skills:design-critique`. Resuma no relatório os 10 achados mais importantes e o que foi feito em cada um.

## 1. Linguagem visual
- **Botões em pílula** (`rounded-full`) em todo o produto: primário, secundário, escuro, texto e de ícone (círculo);
  chips e filtros também em pílula; campos com raio grande (16 px). Estados claros: hover, pressionado, carregando
  (spinner dentro do botão, sem mudar largura), desabilitado com motivo.
- **Popups bem feitos** (`<dialog>`/folha existentes): confirmações, "tem certeza?", formulários curtos (editar campo,
  responder, avaliar, motivo), boas-vindas na primeira entrada (tour de 3–4 passos dispensável), e **toasts** de sucesso
  e erro com ação "Desfazer" quando fizer sentido. Popups nunca para coisas longas (vão para página).
- Ícones em toda ação e item de menu (traço, consistente), avatares com iniciais coloridas, ilustrações nos estados
  vazios, contadores e selos visuais (novo, pendente, pago).

## 2. Usabilidade
- Menu da conta em popup a partir do avatar (perfil, configurações, ajuda, instalar app, sair).
- Formulários: validação ao sair do campo, mensagens que dizem como resolver, máscaras (telefone, CPF/CNPJ se houver,
  moeda), salvar sem perder dados ao voltar, atalhos (Enter envia, Esc fecha).
- Busca global no topo (fornecedores, eventos, contratações) com sugestões.
- Navegação: breadcrumbs no computador, botão voltar consistente no celular, "continuar de onde parou" no Início.

## 3. Gestão da conta (`/conta`, com seções como no design)
- **Perfil**: foto (upload pelo mesmo pipeline seguro do portfólio: magic bytes, sharp, sem EXIF; até 2 MB), nome,
  telefone, bio/descrição curta. **E-mail**: troca com confirmação por link enviado ao e-mail novo (o atual continua até
  confirmar). **Senha**: alterar (já existe).
- **Segurança**: sessões ativas (dispositivo/navegador e IP mascarado, última atividade), encerrar uma ou todas as
  outras (usar a `versaoSessao` existente; registrar sessões no login sem guardar o token em claro); histórico de
  acessos recentes do próprio usuário (a partir da auditoria).
- **Notificações**: preferências por tipo (dentro da plataforma / e-mail) e silenciar chat por conversa.
- **Privacidade**: exportar dados e excluir conta (já existem na API), com popups claros.
- **Pagamentos** (organizador): créditos disponíveis e histórico de recibos; (fornecedor): atalho para o financeiro.

Perfil (nome/telefone/bio), preferências de notificação, silenciar conversa, recibos e créditos vêm da API do
Antigravity (`f6-18-api-conta-preferencias`; faça `git merge main` quando o relatório dele aparecer).
A parte de API que é **sua** (segurança e upload): foto de perfil, troca de e-mail e sessões.
Siga o padrão dos módulos existentes, com testes de integração (troca de e-mail não sequestra conta, sessão de outro
usuário → 404, upload malicioso recusado). Banco de teste só seu (`eventos_test_sonnet`).

## 4. Pendências da f6-14/f6-16 (a API da f6-15 e da f6-18 já está na `main`)
- Admin: usar `GET /ocorrencias/:id` (agora liberado ao admin) e o histórico/valor congelado da fila.
- Fornecedor: listar pedidos de mudança de data por `GET /fornecedores/pedidos-mudanca-data` (e o detalhe por id),
  em vez das notificações; "Minhas ocorrências" por `GET /ocorrencias`.
- Após confirmar a mudança de data, mostrar o sucesso (hoje a mensagem some com o formulário).

## Verificação
API: build, `npm test`, `npm run test:integration`. Front: build e lint. Stack local com `seed:demo`, celular e
computador: descreva no relatório o antes/depois das telas principais.
