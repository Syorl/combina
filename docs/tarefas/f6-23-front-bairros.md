# Tarefa f6-23 — Front dos bairros, fonte das imagens do seed e silenciar

Executor: Sonnet

Branch: `tarefa/f6-23-front-bairros` (a partir da `main` com a f6-21)
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-23-front-bairros-relatorio.md`.
A API de bairros (f6-21) já está na `main`: leia o relatório `f6-21-bairros-relatorio.md` antes de começar.

## 1. Bairros no front (estilo OLX)
- **Fornecedor** (cadastro e edição da loja): campo **CEP** com máscara → preenche cidade e bairro
  (`GET /localidades/cep/:cep`); o bairro pode ser trocado por autocomplete. O logradouro só ajuda a preencher e
  **não é enviado nem guardado**.
- **Busca / marketplace**: seletor de localização com cidade + bairro (autocomplete em `GET /localidades/bairros`),
  "usar minha localização" sugere o bairro mais próximo (`/localidades/proxima`), filtro `bairroId`, distância e
  "Bairro, Cidade" nos cartões, na loja e no mapa (centro do bairro, nunca ponto exato).
- **Evento**: bairro opcional no formulário, usado como ponto de partida da busca a partir do evento.
- Estados de carregando/erro/CEP não encontrado; tudo acessível por teclado; claro e escuro.

## 2. Fonte das imagens do `seed:demo`
O `seed:demo` dentro do container da API falha com "Fontconfig error" ao gerar imagens (alpine sem fontes).
Instale `fontconfig` e uma fonte (ex.: `apk add --no-cache fontconfig ttf-dejavu`) na imagem da API, só no estágio
final, sem aumentar além do necessário. Confirme rodando
`docker compose exec -T -e NODE_ENV=development api npm run seed:demo` sem o erro.

## 3. Silenciar conversa
A f6-19 (`silenciada` em `GET /solicitacoes/:id` e `/mensagens`) está na `main`: confirme que o botão abre no
estado real e alterna corretamente.

## Verificação
Front: build e lint. API (se mexer): build, `npm test`, `npm run test:integration` (banco `eventos_test_sonnet`).
Navegador em 375 e 1280 px, claro e escuro: liste no relatório as telas conferidas.
