# Combina Agora — especificação (contrato comum das tarefas f8-*)

"Combina Agora" é o modo **pra agora / pra hoje** do Combina, no estilo iFood: o fornecedor publica um **cardápio de
pronta entrega** (itens que consegue entregar ou servir hoje), liga o botão **"Estou aberto agora"** e recebe pedidos com
contagem regressiva. O cliente monta um carrinho de um fornecedor, ou manda um **pedido aberto** para vários ("o primeiro
que aceitar leva"), e pode chamar a galera por um **link** para votar e confirmar presença.

Escopo de faculdade: **sem pagamento real** (pagamento é simulado/registro) e sem domínio. Nada aqui mexe no fluxo de
eventos/contratações existente; o Agora é paralelo e mais leve.

## Conceitos

- **Subcategoria "Combina Agora" do fornecedor**: qualquer fornecedor APROVADO pode ativar. Fica em `/fornecedor/agora`.
- **Item de pronta entrega** (`ItemAgora`): nome, descrição, preço, unidade ("un", "pizza grande", "fardo 12 latas",
  "pessoa"), foto opcional, categoria do Agora, tempo de preparo (min), estoque do dia (opcional; nulo = sem limite),
  ativo. Tipo `PRODUTO` (entrega/retirada) ou `RESERVA` (mesa/lugar em bar ou restaurante: tem `horarios` do dia e
  `vagasPorHorario` em pessoas).
- **Categorias do Agora** (enum `CategoriaAgora`): `COMIDA`, `BEBIDA`, `GELO_CARVAO`, `SOM_LUZ`, `DOCES_BOLO`,
  `RESERVA_BAR`, `UTILIDADES`, `OUTROS`.
- **Estado do fornecedor no Agora** (`DisponibilidadeAgora`, 1:1 com `PerfilFornecedor`): `aberto` (bool),
  `abertoAte` (timestamp; ao passar, conta como fechado), `raioKm` (1–30), `capacidadePedidosSimultaneos` (1–20),
  `entrega` e `retirada` (bools), `taxaEntrega` (decimal, pode ser 0), `pedidoMinimo` (decimal opcional).
  "Aberto agora" = `aberto && abertoAte > agora && fornecedor APROVADO && pedidos em andamento < capacidade`.
- **Pedido Agora** (`PedidoAgora`): do cliente (qualquer usuário logado ORGANIZADOR) para **um** fornecedor, com itens
  (`ItemPedidoAgora`: itemId, quantidade, preço unitário **copiado no momento do pedido**, observação), `modo`
  (`ENTREGA` | `RETIRADA` | `RESERVA`), endereço/bairro (entrega), horário desejado, nº de pessoas, observação, total
  calculado no servidor (itens + taxa de entrega). **Nunca** confiar em preço/total vindo do cliente.
- **Ciclo do pedido** (`StatusPedidoAgora`):
  `AGUARDANDO` → (fornecedor aceita em até **10 min**) `ACEITO` → `PREPARANDO` → `A_CAMINHO` (entrega) ou
  `PRONTO` (retirada/reserva) → `CONCLUIDO`.
  Saídas: `RECUSADO` (fornecedor, com motivo), `EXPIRADO` (10 min sem resposta — job/cron a cada minuto e também
  verificação preguiçosa na leitura), `CANCELADO` (cliente, só enquanto `AGUARDANDO`; ou qualquer lado depois, com
  motivo, contando como cancelamento em cima da hora). Cada transição grava `historico` (status, quando, quem).
  Estoque e vagas: reservados ao **aceitar** (transação com checagem — não pode ficar negativo), devolvidos se cancelar.
- **Pedido aberto** (`ChamadoAgora`, "o primeiro que aceitar leva"): o cliente descreve o que quer (texto + categorias +
  pessoas + horário + bairro + orçamento máximo opcional) e escolhe de 2 a 8 fornecedores abertos. Cada fornecedor
  responde **"aceito por R$ X"** (com prazo de 10 min). A **primeira aceitação dentro do orçamento** fecha o chamado
  (transação com lock otimista: só uma vence) e vira um `PedidoAgora` `ACEITO` com um item livre (descrição + valor).
  Os outros recebem "já foi atendido". Sem aceite em 10 min → `EXPIRADO`.
- **Link da galera** (`GrupoAgora`): o organizador cria a partir de um pedido/chamado ou sozinho (com 2–4 opções de
  fornecedor para votar). Gera um **código de convite aleatório** (≥ 128 bits, URL-safe). Convidados **sem conta**
  entram com só um apelido (2–40 caracteres) e recebem um token de participante (cookie httpOnly assinado pelo BFF).
  Podem: votar numa opção (1 voto por participante, pode trocar até o prazo), marcar "vou / não vou / talvez", dizer
  preferência (texto curto até 80 caracteres, ex.: "cerveja", "sem glúten"). Prazo da votação (5–60 min). O app sugere
  quantidades pelo nº de confirmados (calculadora). O link não mostra e-mail, telefone ou endereço completo de ninguém —
  só apelidos, bairro e horário.
- **Divisão da conta** (controle, sem pagamento real): total do pedido ÷ confirmados (ou valores manuais); marcar
  quem já acertou. **Happy hour da empresa**: flag `empresa` no grupo com `limitePorPessoa` opcional e nome da empresa;
  gera um **resumo para reembolso** (página imprimível/PDF pelo navegador: data, local, fornecedor, itens, total,
  participantes confirmados).
- **Avaliação de 10 segundos**: após `CONCLUIDO`, cada lado dá 1–5 estrelas + até 3 etiquetas de uma lista fixa
  (cliente→fornecedor: `PONTUAL`, `GELADA`, `QUENTINHA`, `BEM_EMBALADO`, `ATENDIMENTO_TOP`, `CAPRICHADO`;
  fornecedor→cliente: `EDUCADO`, `PONTUAL_NA_RETIRADA`, `ENDERECO_CERTO`, `PAGOU_CERTINHO`) e comentário opcional
  (até 280). Duplo-cego igual às avaliações atuais (revela quando os dois avaliam ou após 72 h). **Entra na nota média**
  do fornecedor e na reputação do organizador já exibidas no app (somar com as avaliações de contratação).
- **Selos**: `RESPONDE_RAPIDO` (mediana de tempo de aceite < 5 min nos últimos 20 pedidos/chamados, mínimo 5),
  `SUPER_FORNECEDOR` (nota ≥ 4,8 com ≥ 10 avaliações e < 5% de cancelamento pelo fornecedor nos últimos 90 dias),
  `ORGANIZADOR_CONFIAVEL` (nota ≥ 4,7 com ≥ 5 avaliações e nenhum cancelamento em cima da hora em 90 dias).
  Calculados na leitura (ou cache curto); expostos no fornecedor/organizador.
- **Penalidade por sumir**: cancelamento depois de `ACEITO` conta como "em cima da hora" para quem cancelou e aparece
  na reputação (contador nos últimos 90 dias).
- **Ordem da lista "abertos perto"**: distância (centro do bairro do fornecedor × bairro informado, Haversine; sem
  bairro → mesma cidade) dentro do raio do fornecedor, depois selo `RESPONDE_RAPIDO`, nota média, menor tempo de preparo.
- **Combos prontos** (fixos no código, sem banco): "Resenha em casa", "Happy hour da firma", "Aniversário surpresa hoje",
  "Churrasco de última hora", "Noite de jogo". Cada um tem ícone, categorias sugeridas e regra da calculadora.
- **Calculadora de quantidades** (pura, sem banco): por pessoas e horas → pizzas (1 grande para 3 pessoas), latas
  (3 por pessoa nas 2 primeiras horas + 1 por hora extra), gelo (1 saco de 5 kg para cada 20 latas), carne (400 g por
  pessoa), carvão (1 kg para cada 1 kg de carne), refrigerante (600 ml por pessoa). Retorna lista editável.
- **Pedido por frase**: `"pizza e cerveja pra 8, aqui em casa, em 1 hora"` → extrai pessoas, categorias, horário
  relativo/absoluto e modo, com **regras/regex em PT-BR** (sem IA externa). Sempre devolve um rascunho para confirmar.
  Voz no front usa a Web Speech API do navegador quando existir (só transcreve para o mesmo campo de texto).
- **Oferta relâmpago**: fornecedor aberto cria oferta (título até 60, descrição até 200, item opcional, preço
  promocional ou % de desconto, mínimo de pessoas opcional, válida por 15 min–4 h). Aparece no topo do Agora para quem
  está no raio. Máximo 3 ofertas ativas por fornecedor.
- **Repetir o último**: endpoint devolve o último pedido concluído do cliente com itens ainda ativos/preços atuais.
- **Modo demo** (apresentação): variável `AGORA_DEMO=1` **e** `NODE_ENV !== 'production'`. Fornecedores com
  `demo=true` no seed aceitam automaticamente em 3–8 s, avançam o status a cada ~10 s e respondem chamados com preço.
  Nunca liga em produção (verificação no boot com log de aviso).

## Tempo real e notificações

- Socket (o mesmo do chat): eventos `agora:pedido` (novo/atualizado) para o fornecedor e o cliente,
  `agora:chamado`, `agora:grupo` (votos/confirmações) para o organizador e participantes do grupo.
- Notificações (enum `TipoNotificacao` novos): `AGORA_PEDIDO_RECEBIDO`, `AGORA_PEDIDO_ATUALIZADO`,
  `AGORA_CHAMADO_RECEBIDO`, `AGORA_CHAMADO_ATENDIDO`, `AGORA_OFERTA_PERTO` (opcional, respeita preferências).
  Push web já existe — usar para o fornecedor receber pedido com o app fechado.

## API (prefixo `/agora`) — contrato para o front

Fornecedor (perfil FORNECEDOR, sempre o **próprio** perfil — nunca aceitar `perfilFornecedorId` do corpo):
- `GET/PUT /agora/fornecedor/disponibilidade` — estado acima; `PUT` com `{ aberto, abertoAte?, raioKm, capacidade…, entrega, retirada, taxaEntrega, pedidoMinimo? }`.
- `GET/POST /agora/fornecedor/itens`, `PATCH/DELETE /agora/fornecedor/itens/:id`, `POST /agora/fornecedor/itens/:id/foto` (multipart, mesmas regras de imagem do portfólio: magic bytes, tamanho, re-encode).
- `GET /agora/fornecedor/pedidos?status=` — fila (ordenada: aguardando primeiro, com `expiraEm`).
- `POST /agora/fornecedor/pedidos/:id/aceitar | recusar {motivo} | avancar | cancelar {motivo}`.
- `GET /agora/fornecedor/chamados` e `POST /agora/fornecedor/chamados/:id/responder { valor }`.
- `GET/POST /agora/fornecedor/ofertas`, `DELETE /agora/fornecedor/ofertas/:id`.
- `GET /agora/fornecedor/resumo` — pedidos de hoje, faturamento simulado do dia, tempo médio de aceite, selos.

Cliente (perfil ORGANIZADOR):
- `GET /agora/abertos?bairroId=&municipioId=&categoria=&modo=&busca=` — fornecedores abertos agora (distância, nota, selos, tempo de preparo, taxa, pedido mínimo, `fechaEm`).
- `GET /agora/fornecedores/:id/cardapio` — itens ativos + reservas com vagas do dia.
- `GET /agora/ofertas?bairroId=&municipioId=` — ofertas relâmpago no raio.
- `GET /agora/combos` e `POST /agora/calcular { pessoas, horas, combo? }`.
- `POST /agora/interpretar { texto }` — rascunho a partir da frase.
- `POST /agora/pedidos` — `{ perfilFornecedorId, itens:[{itemId, quantidade, observacao?}], modo, bairroId?, endereco?, horario?, pessoas?, observacao? }`; validações: fornecedor aberto, itens dele e ativos, estoque/vagas, pedido mínimo, endereço dentro do raio.
- `GET /agora/pedidos` (meus), `GET /agora/pedidos/:id` (só as partes), `POST /agora/pedidos/:id/cancelar`.
- `GET /agora/pedidos/ultimo-repetivel`.
- `POST /agora/chamados`, `GET /agora/chamados/:id`, `POST /agora/chamados/:id/cancelar`.
- `POST /agora/pedidos/:id/avaliar { nota, etiquetas[], comentario? }` (as duas partes; papel inferido do usuário).

Grupo / galera:
- `POST /agora/grupos` (organizador) — `{ titulo, pedidoId?, chamadoId?, opcoes?: perfilFornecedorId[] (2–4), prazoVotacaoMin, empresa?, nomeEmpresa?, limitePorPessoa? }` → `{ id, codigo }`.
- `GET /agora/grupos/:id` (organizador: tudo, incluindo divisão).
- `PATCH /agora/grupos/:id/divisao` — valores manuais e quem acertou.
- `GET /agora/grupos/:id/resumo-reembolso` (organizador; dados do resumo).
- **Públicos** (sem login, com throttle por IP mais rígido): `GET /agora/convite/:codigo` (dados mínimos),
  `POST /agora/convite/:codigo/entrar { apelido }` → `{ tokenParticipante }`, e com `X-Participante: <token>`:
  `POST /agora/convite/:codigo/voto { opcao }`, `POST /agora/convite/:codigo/presenca { resposta, preferencia? }`.
  Token de participante: aleatório, guardado como hash, vale só para aquele grupo, expira 48 h após o prazo.

Todas as respostas em JSON com valores monetários como string decimal (`"49.90"`), datas ISO. Erros no padrão atual.

## Segurança (checklist do revisor)

IDOR em todo `:id` (pedido, chamado, grupo, item, oferta — só as partes/dono); preço e total sempre do servidor;
transações com checagem de estoque/vagas e de "primeiro aceite vence"; sem mass assignment (DTOs com whitelist);
rotas públicas do convite com throttle, sem PII, código e token longos e aleatórios, token guardado com hash; modo demo
impossível em produção; upload de foto pelas regras existentes; nada de HTML do usuário renderizado sem escape.
