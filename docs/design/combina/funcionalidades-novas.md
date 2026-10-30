# Combina — Especificação de Funcionalidades Novas do Design

Este documento detalha todas as funcionalidades identificadas no design aprovado do **Combina** (`docs/design/combina/`) que **não existem** ou que **sofrem alterações substanciais** em relação à API atual.

---

## 1. Favoritos e Comparador de Fornecedores

### Telas onde aparece
- Mobile: `Favoritos.dc.html`, `Fornecedor.dc.html`
- Desktop: `WebFavoritos.dc.html`, `WebFornecedor.dc.html`

### Dados e campos
- `favoritoId`: UUID
- `usuarioId`: UUID do organizador
- `fornecedorId`: UUID do fornecedor
- `eventoId`: UUID opcional (permite vincular fornecedor favorito a um evento específico)
- `criadoEm`: Timestamp

### Regras deduzidas do design
- O organizador pode salvar fornecedores com 1 toque no ícone de coração.
- Permite selecionar até **3 fornecedores** da mesma categoria para comparação lado a lado.
- Ação em lote: botão para "Pedir proposta para os 3 selecionados" disparando solicitações com o mesmo briefing de uma só vez.
- Remoção conta com feedback via toast de desfazer (Undo) por 5 segundos.

### O que muda no que já existe
- Na API atual não existe tabela de favoritos.
- Criar novo model `Favorito` no Prisma e endpoints `GET /favoritos`, `POST /favoritos` e `DELETE /favoritos/:id`.

### Pergunta em aberto
- **Q01:** *O favorito deve ser vinculado ao usuário geral ou a um evento específico?*
  - **Recomendação:** Vincular à conta do usuário (`usuarioId`), com um campo opcional `eventoId`. Se informado, filtra favoritos por evento no painel do evento; se omitido, exibe na lista geral do organizador.

### Riscos de segurança
- **Dono do recurso:** Garantir que o organizador só liste e remova seus próprios favoritos através de `request.usuario.id`.
- **Valores/Limites:** Limitar taxa de requisições na criação de favoritos e no pedido em lote para evitar spam a fornecedores.

---

## 2. Comparador de Propostas

### Telas onde aparece
- Mobile: `Propostas.dc.html`
- Desktop: `WebComparar.dc.html`

### Dados e campos
- Comparação matricial com linhas estruturadas:
  - Preço total (R$)
  - Sinal para reservar (% e R$)
  - Valor restante e data limite de vencimento
  - Itens inclusos (lista de strings)
  - Itens não inclusos (lista de strings)
  - Disponibilidade na data (Livre / Sob consulta)
  - Logística (deslocamento e montagem inclusos/adicionais)
  - Reputação (nota média e cancelamentos nos últimos 90 dias)
  - Política de cancelamento (regras de reembolso)
  - Validade da proposta (data limite)

### Regras deduzidas do design
- Compara até **3 propostas** recebidas para a mesma solicitação ou categoria.
- Toggle funcional: **"Esconder o que é igual nas três propostas"** (filtra linhas onde todos os valores dos 3 fornecedores são idênticos).
- Identificação visual automática de "Menor preço", "Mais flexível" e versão atualizada ("Nova versão (v2)").

### O que muda no que já existe
- Atualmente a API possui apenas `GET /solicitacoes/:id/propostas`, retornando lista simples.
- Necessário endpoint agregador `GET /solicitacoes/:id/comparar?propostaIds=uuid1,uuid2,uuid3` para retornar dados normalizados de comparação.

### Pergunta em aberto
- **Q02:** *A comparação deve ser gerada no front-end ou agregada via backend?*
  - **Recomendação:** O backend fornece as propostas completas via `GET /solicitacoes/:id/propostas` (ou endpoint de comparação) e o front-end executa a filtragem visual do toggle "Esconder iguais", evitando tráfego desnecessário.

### Riscos de segurança
- **Isolamento de eventos:** O usuário só pode comparar propostas de solicitações que pertencem a eventos onde ele é organizador ou membro com permissão.
- **Vazamento entre fornecedores:** Fornecedores não podem ter acesso ao comparador nem visualizar propostas concorrentes.

---

## 3. Pedir Proposta (Campos Novos)

### Telas onde aparece
- Mobile: `Solicitar.dc.html`
- Desktop: `WebSolicitar.dc.html`

### Dados e campos
- `eventoId`: UUID (selecionado no topo)
- `faixaOrcamentoMin`: Decimal (ex.: R$ 4.000)
- `faixaOrcamentoMax`: Decimal (ex.: R$ 6.000)
- `descricaoRequisitos`: Texto de **10 a 500 caracteres**
- `arquivosAnexos`: Lista de até **3 anexos** (JPG, PNG ou PDF, máx. 5 MB cada)
- Metadados do evento herdados: data, número de convidados, tipo do evento, local/cidade

### Regras deduzidas do design
- Ao selecionar um evento previamente cadastrado, dados de data, tipo e convidados são preenchidos automaticamente.
- Se o evento estiver marcado como `semData`, o pedido indica data estimada ou período.
- Validação estrita: texto do pedido exige **mínimo de 10 caracteres**.
- **Privacidade do local:** O endereço exato do evento **não** é enviado ao fornecedor nesta etapa; apenas bairro/cidade e faixa de convidados.

### O que muda no que já existe
- `Solicitacao` no Prisma possui apenas `mensagem`, `dataEvento`, `numeroConvidados`.
- Adicionar colunas `faixaOrcamentoMin`, `faixaOrcamentoMax`, `anexosUrls` (ou tabela de anexos).

### Pergunta em aberto
- **Q03:** *O anexo pode ser enviado antes da criação da solicitação ou no mesmo payload?*
  - **Recomendação:** Upload prévio via endpoint autenticado de mídia com chave temporária (`POST /anexos/upload`), associando as URLs validadas ao corpo do `POST /solicitacoes`.

### Riscos de segurança
- **Upload:** Validar MIME types permitidos (`image/jpeg`, `image/png`, `application/pdf`), sanitizar nome de arquivo e checar tamanho máximo rígido de 5 MB por arquivo.
- **Dados sensíveis:** Bloquear padrões de dados bancários/senhas e alertar no envio de números de telefone e e-mails no texto livre para preservar a segurança da negociação.

---

## 4. Criação de Evento em 5 Etapas (Wizard)

### Telas onde aparece
- Mobile: `Evento1.dc.html`, `CriarEvento.dc.html`, `Evento3.dc.html`, `Evento4.dc.html`, `Evento5.dc.html`
- Desktop: `WebCriarEvento.dc.html` (painel unificado em stepper)

### Dados e campos
- **Etapa 1 (Identidade):** Nome do evento (3 a 60 chars), Tipo do evento (Casamento, Aniversário, Corporativo, Formatura, Batizado/Infantil, Outro), Objetivo/Descrição (até 200 chars).
- **Etapa 2 (Planejamento):** Toggle `semDataDefinida` (booleano), `dataEvento` (opcional se sem data), Horário de início e término, Faixa de convidados (min 10, max 2000, com seletores rápidos: <50, 50-150, 150-300, 300+), Local/Cidade + Bairro, Orçamento total previsto (ex.: R$ 60.000).
- **Etapa 3 (Necessidades):** Checklist com **10 categorias essenciais** (Espaço, Buffet, Decoração, Foto & Vídeo, Música & DJ, Bar & Drinks, Doces & Bolo, Assessoria, Iluminação & Som, Beleza/Vestuário) com cálculo de estimativa proporcional de orçamento.
- **Etapa 4 (Equipe):** Convite de membros por e-mail com 4 papéis distintos: `coorganizador`, `financeiro`, `responsavel_fornecedor`, `visualizador`.
- **Etapa 5 (Revisão):** Resumo com confirmação e publicação do evento.

### Regras deduzidas do design
- Eventos podem ser criados sem data fixada inicialmente (`semData = true`).
- A divisão inicial do orçamento sugere percentuais padrão por categoria selecionada.
- O organizador pode salvar como rascunho em qualquer etapa e retomar.

### O que muda no que já existe
- `Evento` na API atual exige `data` obrigatória no DTO `CriarEventoDto`. Tornar `data` opcional quando `semData = true`.
- Adicionar campo `tipoEvento` e `semData` no model `Evento`.
- Suportar os 4 novos papéis no enum `PapelMembroEvento`.

### Pergunta em aberto
- **Q04:** *Como tratar validações de agendamento se o evento não tiver data?*
  - **Recomendação:** Bloquear pagamento de sinal e contratação definitiva de fornecedores com agenda bloqueada enquanto a data final do evento não for definida.

### Riscos de segurança
- **Dono do evento:** O criador é automaticamente associado como `proprietario` (ou `coorganizador` líder) com permissão irrevogável de exclusão.
- **Convites:** Evitar envio abusivo de e-mails de convite com rate limit por IP/usuário.

---

## 5. Dashboard do Evento

### Telas onde aparece
- Mobile: `Dashboard.dc.html`
- Desktop: `WebDashboard.dc.html`

### Dados e campos
- Contagem regressiva de dias (`diasRestantes` ou indicação de data pendente).
- Status geral do evento (Planejamento, Em andamento, Concluído, Cancelado).
- Resumo orçamentário em 3 blocos:
  1. **Pago** (sinais e parcelas liquidadas)
  2. **Contratado / A pagar** (saldo devedor já acordado em contratos)
  3. **Livre** (orçamento total - comprometido)
- Barra de progresso dos serviços essenciais (ex.: "3 de 10 contratados").
- Tarefas urgentes com prazo nos próximos 7 dias.

### Regras deduzidas do design
- Quando um sinal é pago, o valor total do contrato é transferido automaticamente do orçamento livre para "Contratado", e o sinal pago entra em "Pago".
- Alertas de pré-reservas próximas de expirar (cronômetro de 48h) aparecem em destaque no topo do dashboard.

### O que muda no que já existe
- Atualmente os módulos `orcamento`, `tarefas` e `eventos` são desacoplados.
- Criar endpoint agregador de alta performance `GET /eventos/:id/dashboard` para compilar o resumo em uma única chamada.

### Pergunta em aberto
- **Q05:** *O dashboard deve recalcular valores em tempo real ou manter snapshot?*
  - **Recomendação:** O repository calcula em tempo real usando queries agregadas (`_sum`, `count`), garantindo integridade financeira sem snapshots desatualizados.

### Riscos de segurança
- **Controle de Acesso:** Usuários com papel `visualizador` visualizam status e serviços, mas não visualizam detalhes bancários nem executam pagamentos.

---

## 6. Pagamento de Sinal e Pré-Reserva de 48h

### Telas onde aparece
- Mobile: `Pagamento.dc.html`, `Propostas.dc.html`, `Financeiro.dc.html`
- Desktop: `WebPagamento.dc.html`, `WebComparar.dc.html`, `WebFinanceiro.dc.html`

### Dados e campos
- `propostaId`: UUID
- `valorTotal`: Decimal (ex.: R$ 7.200)
- `percentualSinal`: Inteiro (ex.: 30% a 50%, padrão 40% = R$ 2.880)
- `valorSinal`: Decimal
- `saldoRestante`: Decimal (R$ 4.320)
- `vencimentoSaldo`: Data limite (exatamente **30 dias antes do evento**)
- `tempoPreReservaRestante`: Contagem regressiva a partir do aceite (máximo **48 horas**)
- Forma de pagamento: `PIX` (simulado com aprovação imediata) ou `CARTAO_CREDITO` (simulado com 16 dígitos, MM/AA, CVV).
- Recibo / Comprovante: Número com máscara `CMB-XXXXXX` (ex.: `CMB-000412`).

### Regras deduzidas do design
- **Substituição do pagamento total por sinal:** Ao aceitar uma proposta, o organizador **não paga o valor total**, mas sim o sinal definido pelo fornecedor na proposta.
- **Pré-reserva de 48 horas:** O aceite da proposta gera uma pré-reserva temporária na agenda do fornecedor. Se o sinal não for pago em até 48 horas, a pré-reserva expira automaticamente e a data é liberada para outros clientes.
- **Custódia Combina:** O valor do sinal pago fica sob custódia da plataforma e só é liberado para repasse ao fornecedor conforme a política de segurança.
- **Saldo restante:** O restante do contrato (ex.: 60%) deve ser quitado em parcela única ou parcelas até **30 dias antes da data do evento**.
- **Cancelamento e Reembolso:**
  - Se o fornecedor cancelar: **100% do sinal reembolsado** ao organizador em até 5 dias úteis + devolução das taxas.
  - Se o organizador cancelar com antecedência superior a 60 dias: retenção parcial conforme política declarada na proposta (ex.: 50% do sinal).

### O que muda no que já existe
- O módulo `contratacoes` e `propostas` assumia pagamento integral ou sem sinal fracionado.
- Adicionar campos `percentualSinal`, `valorSinal`, `saldoRestante`, `dataVencimentoSaldo`, `preReservaExpiraEm` no model `Proposta` e `Contratacao`.
- Criar endpoint `POST /propostas/:id/pagar-sinal` que valida a expiração das 48h, registra o pagamento do sinal e efetiva a contratação.

### Perguntas em aberto
- **Q06:** *Como o saldo restante de 60% será cobrado 30 dias antes do evento?*
  - **Recomendação:** A plataforma emite uma notificação automática 35 dias antes do evento com link direto para o pagamento do saldo restante via Pix ou Cartão de crédito. Caso vença sem pagamento, entra em processo de aviso ao fornecedor e renegociação.
- **Q07:** *Qual job expira a pré-reserva após 48 horas?*
  - **Recomendação:** Um cron job periódico no backend (`@nestjs/schedule`) executado a cada 10 minutos para marcar pré-reservas vencidas como `EXPIRADA` e liberar a data na agenda do fornecedor.

### Riscos de segurança
- **Valores e Fraude:** O valor do sinal deve ser recalculado no backend com base no valor da proposta salva no banco, nunca confiando no valor enviado pelo payload HTTP do frontend.
- **Idempotência:** Chave de idempotência no pagamento do sinal para evitar duplicidade de cobrança em cliques duplos.

---

## 7. Contratação Confirmada e Liberação de Endereço

### Telas onde aparece
- Mobile: `Contratado.dc.html`
- Desktop: `WebPagamento.dc.html` (aba/painel de confirmação)

### Dados e campos
- Número do comprovante: `CMB-XXXXXX`
- Data de confirmação
- Nome do serviço e fornecedor
- Forma de pagamento e valor pago
- Cronograma de quitação do restante

### Regras deduzidas do design
- A confirmação do pagamento do sinal desencadeia 4 efeitos automáticos no sistema:
  1. **Confirmação definitiva da agenda:** Data bloqueada como contratada no calendário do fornecedor.
  2. **Ajuste orçamentário:** O valor total é migrado para "Contratado" no orçamento do evento.
  3. **Liberação do endereço completo:** O endereço exato (rua, número, complemento) é revelado ao fornecedor contratado no painel dele.
  4. **Encerramento automático de concorrentes:** Todas as outras propostas abertas de outros fornecedores para aquela mesma categoria/solicitação são automaticamente recusadas/encerradas, com envio de notificação cordial.

### O que muda no que já existe
- Criar trigger/transação no service de contratações para orquestrar as 4 ações atômicas.

### Pergunta em aberto
- **Q08:** *Se o evento tiver mais de um fornecedor para a mesma categoria (ex.: 2 fotógrafos), como evitar o encerramento automático do segundo?*
  - **Recomendação:** O encerramento automático deve ser atrelado ao `solicitacaoId`. Se o organizador abriu solicitações separadas ("Fotógrafo Principal" e "Segundo Fotógrafo"), a contratação de uma não afeta a outra.

### Riscos de segurança
- **Vazamento de endereço:** O endereço completo do evento deve ser protegido por máscara no controller até que o status da contratação seja `CONFIRMADA` ou `SINAL_PAGO`.

---

## 8. Mudar a Data do Evento

### Telas onde aparece
- Mobile: `AlterarData.dc.html`
- Desktop: `WebAlterarData.dc.html`

### Dados e campos
- `eventoId`: UUID
- `dataAtual`: Data
- `novaDataProposta`: Data futura
- Tabela de respostas dos fornecedores contratados:
  - `fornecedorId`: UUID
  - `situacao`: `PENDENTE`, `CONFIRMADO`, `INDISPONIVEL`
  - `custoAdicional`: Decimal (ex.: R$ 0,00 ou +R$ 900,00)
  - `dataResposta`: Timestamp
- `aceitaCustoExtra`: Booleano (checkbox explícito do organizador)

### Regras deduzidas do design
- O organizador seleciona a nova data proposta e dispara o pedido aos fornecedores já contratados.
- Cada fornecedor contratado responde pelo seu painel se está livre na nova data e se há custo adicional de deslocamento/agenda.
- **Condições para a mudança definitiva:**
  1. Todos os fornecedores contratados devem responder.
  2. Se houver custo adicional, o organizador deve marcar explicitamente o aceite do valor.
  3. Se algum fornecedor estiver indisponível, o organizador escolhe entre cancelar aquele serviço específico ou buscar data alternativa.
  4. O botão "Confirmar nova data" só é habilitado após resolução de todas as pendências.

### O que muda no que já existe
- Não existe suporte a solicitação multipartidária de mudança de data na API atual.
- Criar model `SolicitacaoMudancaData` e tabela filha `RespostaMudancaDataFornecedor`.
- Endpoints: `POST /eventos/:id/solicitar-alteracao-data`, `POST /fornecedores/pedidos-mudanca-data/:id/responder`, `POST /eventos/:id/confirmar-alteracao-data`.

### Pergunta em aberto
- **Q09:** *Qual é o prazo limite para os fornecedores responderem ao pedido de mudança de data?*
  - **Recomendação:** Estipular prazo de **72 horas**. Se um fornecedor não responder em 72h, a plataforma envia alerta de urgência e permite ao organizador prosseguir ou contatar suporte.

### Riscos de segurança
- **Consistência Atômica:** A alteração de data precisa rodar em transação serializada no Prisma (`prisma.$transaction`) para garantir que todas as agendas dos fornecedores sejam atualizadas simultaneamente sem race conditions.

---

## 9. Fornecedor Cancelou e Substituição Urgente

### Telas onde aparece
- Mobile: `Cancelamento.dc.html`
- Desktop: `WebFornecedorCancelou.dc.html`

### Dados e campos
- Dados do cancelamento: data, motivo, valor do sinal pago
- Dados do estorno: estorno integral (100%), taxa da plataforma devolvida
- Crédito de compensação: **R$ 100 de bônus** na conta do organizador
- Prazos: Pix em até 1 dia útil; Cartão em até 5 dias úteis (ou próxima fatura)
- Lista de substitutos compatíveis:
  - Fornecedores da mesma categoria e região com agenda livre na data do evento
  - Comparativo de preço com o fornecedor original (ex.: "R$ 300 a menos", "R$ 600 a mais")
  - Checkbox para incluir fornecedor no pedido de proposta urgente

### Regras deduzidas do design
- O cancelamento unilateral pelo fornecedor gera penalidade na reputação dele (registro de cancelamento nas métricas públicas).
- O organizador recebe reembolso total automático sem multas.
- O organizador pode selecionar múltiplos substitutos com 1 clique e disparar um "Pedido urgente de proposta" reutilizando os dados originais do evento.

### O que muda no que já existe
- Na API atual, cancelamento gera apenas cancelamento no banco sem automação de busca de substitutos nem crédito de compensação.
- Criar endpoint `POST /contratacoes/:id/pedir-substitutos` e serviço de recomendação rápida por categoria e data livre.

### Pergunta em aberto
- **Q10:** *O crédito de compensação de R$ 100 deve ser abatido em qualquer serviço futuro ou restrito ao mesmo evento?*
  - **Recomendação:** Crédito concedido como voucher no saldo da carteira do organizador (`saldoCredito`), utilizável no pagamento do sinal de qualquer fornecedor na plataforma em até 12 meses.

### Riscos de segurança
- **Prevenção de Abuso:** O crédito de compensação só é emitido se a contratação já tiver o sinal devidamente compensado e se o cancelamento for comprovadamente iniciado pelo fornecedor.

---

## 10. Ocorrências e Disputas Contratuais

### Telas onde aparece
- Mobile: `Ocorrencia.dc.html`, `AcompanharOcorrencia.dc.html`
- Desktop: `WebOcorrencias.dc.html`, `WebAdminFila.dc.html`

### Dados e campos
- Protocolo: Formato `OC-XXXX` (ex.: `OC-0213`)
- Tipo da ocorrência (5 categorias):
  1. `ATRASO`: Não cumpriu o horário combinado
  2. `NAO_COMPARECEU`: Fornecedor não apareceu no evento
  3. `SERVICO_INCOMPLETO`: Faltaram itens do contrato
  4. `QUALIDADE_DIVERGENTE`: Diferente do acordado
  5. `COBRANCA_INDEVIDA`: Exigência de valor fora do contrato
- Descrição detalhada: **10 a 600 caracteres**
- Evidências: até **3 arquivos** (JPG, PNG ou PDF, máx. 5 MB cada)
- Linha do tempo:
  - Abertura da ocorrência
  - Notificação do fornecedor e prazo de resposta (3 dias)
  - Resposta do fornecedor com evidências
  - Análise da moderação
  - Decisão final e resolução financeira

### Regras deduzidas do design
- **Congelamento do valor em custódia:** Assim que a ocorrência é aberta, o repasse financeiro do contrato é imediatamente congelado até a decisão final da moderação.
- O fornecedor é notificado e tem direito ao contraditório, podendo anexar sua versão dos fatos e arquivos.
- A moderação analisa a proposta original, o histórico de mensagens no chat interno e os arquivos anexados por ambas as partes.
- **Possíveis decisões da moderação:**
  1. *Liberar valor integral ao fornecedor* (ocorrência improcedente).
  2. *Reembolso integral ao organizador* (falha grave comprovada / não comparecimento).
  3. *Acordo parcial* (reembolso proporcional, ex.: 30% devolvido ao organizador e 70% repassado ao fornecedor).

### O que muda no que já existe
- A API atual possui apenas denúncias genéricas (`Denuncia`), sem vínculo financeiro, sem fluxo de ocorrência contratual nem custódia.
- Criar model `Ocorrencia`, `EvidenciaOcorrencia`, `HistoricoOcorrencia`.
- Endpoints: `POST /contratacoes/:id/ocorrencias`, `GET /ocorrencias/:id`, `POST /ocorrencias/:id/resposta`, `POST /admin/ocorrencias/:id/decidir`.

### Perguntas em aberto
- **Q11:** *Até quantos dias após a data do evento o organizador pode abrir ocorrência?*
  - **Recomendação:** Prazo máximo de **7 dias corridos** após a data do evento para abertura de ocorrência com retenção de repasse. Após esse prazo, o repasse ao fornecedor é liberado automaticamente.
- **Q12:** *O fornecedor também pode abrir ocorrência contra o organizador (ex.: quebra de equipamentos, calote)?*
  - **Recomendação:** Sim, o model deve permitir que o autor da ocorrência (`abertoPor`) seja tanto o organizador quanto o fornecedor do contrato.

### Riscos de segurança
- **Controle de recurso:** Apenas as partes contratantes podem visualizar ou interagir na ocorrência.
- **Integridade dos fundos:** Travamento pessimista de saldo no banco (`SELECT FOR UPDATE`) para impedir saque ou repasse enquanto houver ocorrência pendente.

---

## 11. Avaliação por 5 Critérios e Revelação Simultânea (Double-Blind)

### Telas onde aparece
- Mobile: `Avaliar.dc.html`, `AvaliacoesRecebidas.dc.html`
- Desktop: `WebAvaliar.dc.html`, `WebAvaliacoesRecebidas.dc.html`

### Dados e campos
- 5 critérios objetivos (notas de 1 a 5 estrelas cada):
  1. `qualidade`: Qualidade técnica e execução do serviço
  2. `pontualidade`: Chegada no horário e cumprimento do cronograma
  3. `comunicacao`: Clareza e rapidez nas respostas e alinhamentos
  4. `cumpriuProposta`: Fidelidade aos itens e escopo combinados
  5. `custoBeneficio`: Percepção de valor em relação ao preço pago
- Comentário opcional: até **500 caracteres**
- Avaliação bilateral: Fornecedor também avalia o organizador (pontualidade, clareza, ambiente).

### Regras deduzidas do design
- **Revelação simultânea (Double-Blind):** A avaliação enviada fica **oculta** até que a outra parte também envie a sua avaliação, OU até que expire o prazo limite de **14 dias** (o que ocorrer primeiro).
- Isso impede retaliação na nota (uma parte dar nota ruim porque viu que a outra deu nota ruim).
- Após as duas avaliações serem submetidas ou após 14 dias, as notas e comentários tornam-se públicos simultaneamente no perfil do fornecedor e na reputação do organizador.

### O que muda no que já existe
- Model `Avaliacao` na API atual possui nota única de 1 a 5 (`nota`) e é publicada imediatamente.
- Adicionar colunas `notaQualidade`, `notaPontualidade`, `notaComunicacao`, `notaCumprimento`, `notaCustoBeneficio` (inteiros 1 a 5).
- Adicionar campos `ocultaAte` (timestamp) e `revelada` (booleano).
- Ajustar cálculo da média geral do fornecedor para só computar avaliações onde `revelada = true`.

### Pergunta em aberto
- **Q13:** *Como disparar a revelação automática caso a outra parte não avalie em 14 dias?*
  - **Recomendação:** O cron job diário do backend atualiza registros onde `revelada = false` e `ocultaAte <= NOW()`, marcando como `revelada = true` e recalculando as notas médias dos fornecedores envolvidos.

### Riscos de segurança
- **Vazamento da avaliação oculta:** Os endpoints públicos `GET /fornecedores/:id/avaliacoes` devem filtrar estritamente `WHERE revelada = true`. Mesmo o autor da avaliação oculta não pode visualizar a nota da outra parte antes da liberação.

---

## 12. Selo Verificado do Fornecedor

### Telas onde aparece
- Mobile: `Verificacao.dc.html`, `FornecedorPainel.dc.html`
- Desktop: `WebVerificacao.dc.html`, `WebMinhaLoja.dc.html`, `WebAdminFila.dc.html`

### Dados e campos
- Checklist com **4 etapas obrigatórias**:
  1. **Identidade (CNPJ):** Conferência de CNPJ válido (ativo na Receita Federal). O CNPJ nunca é exibido publicamente no perfil.
  2. **Telefone:** Confirmação por envio de SMS / WhatsApp com código de verificação de 6 dígitos.
  3. **Comprovante de Endereço:** Upload de conta de consumo (água, luz, internet) dos últimos **90 dias**, arquivo PDF/JPG/PNG de até 5 MB.
  4. **Portfólio Qualificado:** Mínimo de **3 fotos com descrição acessível (alt text)** cadastradas na loja.
- Status da verificação: `NAO_INICIADO`, `EM_ANALISE`, `APROVADO`, `REJEITADO` (com motivo explicativo).
- SLA de análise: moderação analisa em até **3 dias úteis**.

### Regras deduzidas do design
- O selo "Verificado" aparece no perfil da loja e nos cards de busca.
- Usuários na busca podem filtrar resultados por "Somente verificados".
- Se algum documento vencer ou o fornecedor apagar as fotos do portfólio ficando com menos de 3, o selo é suspenso com aviso prévio.

### O que muda no que já existe
- Model `PerfilFornecedor` tem apenas status `PENDENTE`, `APROVADO`, `REJEITADO`.
- Criar model `VerificacaoFornecedor` contendo status de cada um dos 4 pilares, URLs dos comprovantes e data de expiração/revisão.
- Endpoints: `GET /fornecedores/verificacao`, `POST /fornecedores/verificacao/telefone/enviar-codigo`, `POST /fornecedores/verificacao/telefone/validar-codigo`, `POST /fornecedores/verificacao/comprovante-endereco`.

### Pergunta em aberto
- **Q14:** *O envio de SMS real requer serviço externo (ex.: Twilio/Zenvia). Como tratar no ambiente de desenvolvimento?*
  - **Recomendação:** Em ambiente `NODE_ENV !== 'production'`, o código de validação é fixo ou impresso no console/log da API (mock de verificação). Em produção, integra com gateway de SMS.

### Riscos de segurança
- **Privacidade de Documentos:** Documentos de comprovante de endereço e dados fiscais do fornecedor devem ser armazenados em bucket privado e acessíveis **apenas** por administradores/moderadores logados.

---

## 13. Financeiro do Fornecedor

### Telas onde aparece
- Mobile: `Financeiro.dc.html`
- Desktop: `WebFinanceiro.dc.html`

### Dados e campos
- 4 cartões de métricas no topo:
  - **Recebido:** Total já liberado e repassado para a conta bancária
  - **A receber:** Sinais pagos em custódia + parcelas futuras de eventos confirmados
  - **Total contratado:** Soma do volume financeiro bruto em contratos ativos
  - **Em pré-reserva:** Volume financeiro de propostas aceitas aguardando sinal nas 48h
- Lista de repasses futuros detalhados com data de liberação prevista, nome do evento e status (`Liberado`, `Aguardando evento`, `Em custódia`, `Congelado por ocorrência`).
- Cadastro de chave Pix / conta bancária para recebimento.

### Regras deduzidas do design
- Fornecedores acompanham exatamente o valor líquido que entrará na conta bancária.
- Transparência total sobre bloqueios preventivos decorrentes de ocorrências em aberto.

### O que muda no que já existe
- Não existe módulo financeiro do fornecedor na API atual.
- Criar endpoint `GET /fornecedores/financeiro` e `GET /fornecedores/financeiro/extrato`.

### Pergunta em aberto
- **Q15:** *Quando ocorre a liberação financeira ao fornecedor: imediatamente após o pagamento do sinal ou após o término do evento?*
  - **Recomendação:** Conforme especificação de custódia da plataforma: 50% do sinal é liberado para despesas de pré-produção do fornecedor 30 dias antes do evento; o restante do contrato é repassado 2 dias úteis após a data do evento (desde que não haja ocorrência aberta).

### Riscos de segurança
- **Acesso Estrito:** Apenas o próprio fornecedor autenticado pode ver seus dados financeiros (`WHERE fornecedor.usuarioId = request.usuario.id`).
- **Validação de chave Pix:** Sanitizar e validar formato da chave Pix cadastrada.

---

## 14. Métricas do Fornecedor e Selo Excelência

### Telas onde aparece
- Mobile: `Metricas.dc.html`
- Desktop: `WebMetricas.dc.html`

### Dados e campos
- Janela de apuração: **Últimos 90 dias** (ex.: "30 jul a 28 out").
- Indicadores principais:
  - Total de solicitações recebidas
  - Taxa de resposta a solicitações (%)
  - Tempo médio de resposta (horas e minutos)
  - Propostas aceitas e taxa de conversão (%)
  - Total de visualizações da página da loja
  - Número de cancelamentos realizados pelo próprio fornecedor
- Gráfico e tabela de solicitações por mês (ex.: Agosto, Setembro, Outubro).
- Funil de conversão: Visualizações (1.240) → Solicitações (38) → Propostas enviadas (31) → Contratações (13).
- **Selo Excelência (5 critérios obrigatórios para manter o selo):**
  1. Nota média geral igual ou superior a **4,8**
  2. Responder **90% ou mais** das solicitações recebidas
  3. Tempo médio de resposta inferior a **2 horas**
  4. **0 cancelamentos** realizados pelo fornecedor nos últimos 90 dias
  5. Mínimo de **10 contratações concluídas** nos últimos 90 dias

### Regras deduzidas do design
- O Selo Excelência é conferido de forma 100% automatizada e revisado a cada **90 dias**.
- Se algum critério deixar de ser cumprido, o fornecedor recebe um aviso prévio no painel com prazo para recuperação antes da remoção do selo.

### O que muda no que já existe
- Não existe cálculo de métricas agregadas na API atual.
- Criar service especializado no módulo de fornecedores para compilar as métricas dos últimos 90 dias e endpoint `GET /fornecedores/metricas`.

### Pergunta em aberto
- **Q16:** *Como registrar visualizações de perfil sem sobrecarregar o banco de dados?*
  - **Recomendação:** Registrar visualizações com agrupamento por dia e IP (ou cookie anônimo) para evitar contagem inflada de F5, com escrita em lote ou incremento simples em tabela de agregação diária (`VisualizacaoFornecedorDiaria`).

### Riscos de segurança
- **Integridade dos Dados:** O tempo de resposta é medido no servidor (diferença entre `solicitacao.criadoEm` e a primeira mensagem ou envio de proposta), impossibilitando adulteração pelo cliente.

---

## 15. Portfólio de Imagens com Acessibilidade Obrigatória

### Telas onde aparece
- Mobile: `Portfolio.dc.html`, `MinhaLoja.dc.html`
- Desktop: `WebMinhaLoja.dc.html` (aba Portfólio)

### Dados e campos
- `imagemId`: UUID
- `fornecedorId`: UUID
- `url`: String da imagem otimizada
- `descricaoAcessivel`: Texto alternativo (alt text) obrigatório com até **160 caracteres**
- `tipoEvento`: Tag de categoria (Casamento, Corporativo, Aniversário, etc.)
- `ordem`: Inteiro para ordenação na galeria
- Limite máximo: até **30 fotos por fornecedor**

### Regras deduzidas do design
- **Acessibilidade como regra de negócio:** Fotos sem descrição acessível **não são exibidas na vitrine pública da loja**, permanecendo visíveis apenas no painel do fornecedor com aviso de pendência.
- O preenchimento da descrição de pelo menos 3 fotos é pré-requisito obrigatório para obtenção do Selo Verificado.

### O que muda no que já existe
- Model `PerfilFornecedor` possui apenas campo genérico ou não possui tabela dedicada de fotos com metadados.
- Criar model `FotoPortfolio` no Prisma com campos `url`, `descricaoAlt`, `tipoEvento`, `ordem`.
- Endpoints: `GET /fornecedores/portfolio`, `POST /fornecedores/portfolio`, `PATCH /fornecedores/portfolio/:id`, `DELETE /fornecedores/portfolio/:id`.

### Pergunta em aberto
- **Q17:** *Como tratar imagens de portfólio muito pesadas enviadas pelo usuário?*
  - **Recomendação:** O pipeline de upload deve redimensionar e converter as fotos automaticamente para WebP (máx. 1920x1080, qualidade 85), armazenando miniaturas (thumbnails de 400px) para acelerar a renderização da grade.

### Riscos de segurança
- **Upload Seguro:** Validação de formato real do arquivo (magic bytes para JPG/PNG/WebP), renomeação com UUID aleatório e bloqueio de execução de scripts em diretórios públicos.

---

## 16. Agenda do Fornecedor e Disponibilidade Imediata

### Telas onde aparece
- Mobile: `Agenda.dc.html`
- Desktop: `WebAgenda.dc.html`

### Dados e campos
- Visualização mensal em calendário interativo.
- Estados de cada dia:
  - `LIVRE`: Sem reservas (verde/neutro)
  - `PRE_RESERVADO`: Proposta aceita aguardando sinal nas 48h (aviso âmbar)
  - `LOTADO / CONTRATADO`: Evento confirmado na data (escuro)
  - `BLOQUEADO_MANUAL`: Fornecedor bloqueou por motivo pessoal/folga
- Ferramenta de bloqueio manual de datas individuais ou intervalos (ex.: férias).
- Capacidade de eventos simultâneos por data (padrão: 1 evento por dia; fornecedores maiores podem configurar até N eventos).
- Toggle no topo: **"Disponível hoje"** (indica disponibilidade para contratações emergenciais ou de última hora no dia).

### Regras deduzidas do design
- A data é bloqueada automaticamente assim que o sinal de uma contratação é pago.
- Se o organizador abrir proposta para data bloqueada, o sistema alerta imediatamente que o fornecedor está indisponível antes do envio.

### O que muda no que já existe
- A API atual possui o model `ItemCronograma` do evento, mas não possui a agenda de capacidade do fornecedor.
- Criar model `BloqueioAgendaFornecedor` e campo `disponivelHoje` em `PerfilFornecedor`.
- Endpoints: `GET /fornecedores/agenda`, `POST /fornecedores/agenda/bloquear`, `DELETE /fornecedores/agenda/bloqueios/:id`, `PATCH /fornecedores/agenda/toggle-disponivel-hoje`.

### Pergunta em aberto
- **Q18:** *Como gerenciar fornecedores que atendem mais de um evento por dia (ex.: doces e bolos vs banda musical)?*
  - **Recomendação:** Adicionar campo `capacidadeSimultanea` no `PerfilFornecedor` (default: 1). Um dia só é marcado como `LOTADO` quando o número de contratos ativos na data igualar a capacidade.

### Riscos de segurança
- **Bloqueio Concorrente:** Proteger a reserva com trava de transação para evitar que dois organizadores consigam pagar o sinal simultaneamente para a mesma data esgotada.

---

## 17. Notificações, Conta (LGPD) e Fila de Moderação Admin

### Telas onde aparece
- Mobile: `Notificacoes.dc.html`, `Conta.dc.html`
- Desktop: `WebNotificacoes.dc.html`, `WebConta.dc.html`, `WebAdmin.dc.html`, `WebAdminFila.dc.html`

### Dados e campos
- **Conta e Perfil:**
  - Troca rápida de perfil no cabeçalho: "Ver como organizador" ↔ "Painel do fornecedor".
  - Preferências de notificação granulares por canal (App / WhatsApp / E-mail), com aviso explícito de que avisos de cancelamento são obrigatórios e não podem ser desativados.
  - **Exportar dados pessoais (LGPD):** Download em arquivo ZIP contendo JSON dos dados cadastrais, eventos, contratos e conversas.
  - **Excluir conta:** Exclusão definitiva de dados pessoais, com verificação bloqueadora caso existam contratos ativos com pagamentos pendentes ou eventos futuros não realizados.
- **Fila de Moderação Admin:**
  - Tabela unificada agregando:
    - `DN-XXXX`: Denúncias gerais (conteúdo impróprio, tentativa de pagamento fora da plataforma)
    - `OC-XXXX`: Ocorrências / Disputas contratuais com dinheiro congelado
    - `VF-XXXX`: Verificações de fornecedor pendentes de análise de comprovante
  - Filtros por prioridade: `Alta`, `Média`, `Baixa`.
  - Ações diretas: Liberar pagamento, Estornar ao cliente, Deferir selo, Advertir ou Bloquear usuário.

### Regras deduzidas do design
- A plataforma consolida toda a moderação em uma fila unificada baseada em prioridade e tempo de espera.
- Conformidade estrita com a LGPD para direitos do titular de dados.

### O que muda no que já existe
- Criar endpoint `POST /conta/exportar-dados` e `POST /conta/excluir`.
- Criar endpoint administrativo `GET /admin/fila` agregando denúncias, ocorrências e verificações em uma visão consolidada com priorização.

### Perguntas em aberto
- **Q19:** *Como proceder na exclusão de conta se o usuário tiver histórico fiscal de transações anteriores?*
  - **Recomendação:** Seguir a LGPD (Art. 16): os dados pessoais são anonimizados (nome vira "Usuário Deletado", e-mail e telefone removidos), mas os registros fiscais e contábeis de contratações anteriores são preservados para cumprimento de obrigação legal.
- **Q20:** *Como definir a prioridade (Alta, Média, Baixa) na fila de moderação?*
  - **Recomendação:**
    - `Alta`: Denúncias de fraude/pagamento externo e ocorrências de eventos acontecendo em menos de 48h.
    - `Média`: Ocorrências comuns pós-evento e verificações de selo.
    - `Baixa`: Denúncias de avaliações ofensivas e dúvidas de moderação.

### Riscos de segurança
- **Autorização Admin:** A fila de moderação e ações decisórias exigem guard estrito `PerfisGuard` validando perfil `ADMINISTRADOR`.
- **Risco de Exclusão Maliciosa:** Confirmação por senha atual e token de dois fatores antes de autorizar a rotina de exclusão ou exportação de dados.

---

## 18. Localização por Cidade + Raio e Geolocalização GPS

### Telas onde aparece
- Mobile: `Localizacao.dc.html`, `Busca.dc.html`
- Desktop: `WebLocalizacao.dc.html`, `WebBusca.dc.html`

### Dados e campos
- Cidade selecionada (ex.: "São Paulo, SP")
- Bairro opcional (ex.: "Pinheiros")
- Raio de atendimento em km (10 km, 25 km, 50 km, 100 km)
- Coordenadas geográficas (`latitude`, `longitude`)
- Toggle de busca automática: "Usar minha localização atual" (GPS)

### Regras deduzidas do design
- Autocomplete de cidades brasileiras ativado a partir do **3º caractere digitado**.
- Quando o usuário concede permissão de GPS, a cidade e bairro são inferidos via geocodificação reversa.
- A busca por fornecedores filtra tanto pela cidade base do fornecedor quanto pelo raio de deslocamento máximo que o fornecedor atende.

### O que muda no que já existe
- A API atual possui apenas filtro por string exata de cidade.
- Criar endpoint `GET /cidades/busca?q=sao` para autocomplete e filtros por raio geográfico.

### Pergunta em aberto
- **Q21:** *Como indexar cidades e calcular distâncias sem sobrecarregar o banco de dados?*
  - **Recomendação:** Utilizar a extensão PostGIS ou fórmula de Haversine simples nativa em SQL do Postgres (`earthdistance` / `cube`) e carregar tabela estática de municípios do IBGE com coordenadas centrais.

### Riscos de segurança
- **Privacidade de Localização:** Não armazenar o histórico de GPS preciso do usuário; salvar apenas a cidade/bairro selecionada nas preferências.

---

## 19. Estados da Interface

### Telas onde aparece
- Mobile: `Estados.dc.html`
- Desktop: `WebEstados.dc.html`

### Estados obrigatórios e regras visuais
1. **Carregando (Loading):** Skeletons com animação suave de pulso cinza (#ECEDF1) respeitando a mesma altura e raio de borda dos cards reais, evitando pulo de layout (CLS).
2. **Vazio (Empty State):** Ilustração sutil em SVG, título claro (ex.: "Nenhum fornecedor encontrado"), mensagem com orientação prática e botão de ação primária (ex.: "Limpar filtros").
3. **Erro (Error State):** Caixa de aviso com fundo `#FDECEA`, texto descritivo amigável sem expor termos técnicos da API e botão secundário com touch target de 44px para "Tentar novamente".
4. **Offline:** Banner fixo no topo com ícone de desconectado, informando que o dispositivo está sem conexão e apresentando dados em cache onde disponível.

### O que muda no que já existe
- Padronização no front-end de componentes globais (`<LoadingSkeleton />`, `<EmptyState />`, `<ErrorAlert />`, `<OfflineBanner />`).

### Pergunta em aberto
- **Q22:** *Quais operações devem ser bloqueadas quando o app estiver offline?*
  - **Recomendação:** Operações de escrita financeira (pagamento de sinal, aceitar proposta, abrir ocorrência) são bloqueadas com mensagem clara; operações de consulta de cronograma e tarefas utilizam cache local do Service Worker.

---

## 20. Suporte PWA (Progressive Web App)

### Telas onde aparece
- Mobile: `InstalarApp.dc.html`, `Estados.dc.html`
- Desktop: `WebEstados.dc.html`

### Regras deduzidas do design
- Manifesto web completo (`manifest.json`): nome "Combina", ícones em 192x192 e 512x512, tema `#D9381E`, fundo `#FFFFFF`, modo de exibição `standalone`.
- Banner não invasivo para instalação em dispositivos móveis compatíveis.
- Tela assistida com passo a passo para iOS (Safari: "Toque em Compartilhar e Adicionar à Tela de Início").
- Service worker para cache de assets estáticos e suporte a push notifications nativas para alertas de mensagens e expiração de pré-reservas.

### O que muda no que já existe
- Configuração do Next.js com plugin PWA (`@ducanh2912/next-pwa` ou Serwist) e criação do `manifest.json`.

### Pergunta em aberto
- **Q23:** *Como sincronizar o token de push notification com o backend NestJS?*
  - **Recomendação:** Criar endpoint `POST /notificacoes/push-token` salvando o token da Web Push API associado ao `usuarioId`, com envio de notificações push via WebPush/FCM nas transições críticas.

---

## Resumo Numérico

- **Total de Funcionalidades Novas / Alteradas:** 20
- **Total de Perguntas em Aberto Numeradas:** 23 (Q01 a Q23, cada uma acompanhada de recomendação técnica e de negócio)

---

## Ordem de Implementação Proposta

A ordem abaixo considera as dependências arquiteturais e a divisão de papéis estabelecida no `AGENTS.md` (**Antigravity** = Regras de Negócio e API; **Sonnet** = Front-end, PWA, Uploads e Autenticação).

```mermaid
flowchart TD
    T01["1. Schema & Migrations: Sinal, Equipe e Portfólio (Antigravity)"] --> T02["2. Módulo de Favoritos & Autocomplete de Cidades (Antigravity)"]
    T01 --> T03["3. Módulo de Pré-Reserva de 48h & Pagamento de Sinal (Antigravity)"]
    T03 --> T04["4. Liberação de Endereço & Mudança de Data (Antigravity)"]
    T03 --> T05["5. Ocorrências & Custódia Financeira (Antigravity)"]
    T01 --> T06["6. Avaliações 5 Critérios Double-Blind & Selo Excelência (Antigravity)"]
    T05 --> T07["7. Fila Unificada de Moderação Admin (Antigravity)"]
    
    T01 -.-> F01["8. Infra de Uploads & Otimização de Imagens (Sonnet)"]
    F01 --> F02["9. Portfólio com Acessibilidade & Selo Verificado (Sonnet + Antigravity)"]
    T02 -.-> F03["10. Telas de Descoberta, Busca & Favoritos (Sonnet)"]
    T03 -.-> F04["11. Fluxos de Proposta, Comparador & Pagamento de Sinal (Sonnet)"]
    T05 -.-> F05["12. Telas de Ocorrências, Pós-Evento & Avaliação (Sonnet)"]
    F03 -.-> F06["13. Configuração do PWA, Offline & Notificações Push (Sonnet)"]
```

### Tarefas do Antigravity (API e Regras de Negócio)
1. **`tarefa/api-f6-01-schema-sinal-equipe`**: Atualizar Prisma schema com models e campos novos (`Favorito`, `FotoPortfolio`, `BloqueioAgenda`, `Ocorrencia`, `VerificacaoFornecedor`, campos de sinal em `Proposta` e `Contratacao`, papéis em `MembroEvento`), rodar migration dev.
2. **`tarefa/api-f6-02-favoritos-cidades`**: Implementar endpoints de favoritos e busca de cidades com raio.
3. **`tarefa/api-f6-03-pre-reserva-pagamento-sinal`**: Implementar lógica de pré-reserva de 48 horas, cálculo de sinal (30-50%), transação atômica de contratação e cron de expiração.
4. **`tarefa/api-f6-04-mudanca-data-substitutos`**: Implementar fluxo multipartidário de mudança de data e recomendação de fornecedores substitutos em caso de cancelamento.
5. **`tarefa/api-f6-05-ocorrencias-custodia`**: Implementar módulo de ocorrências, congelamento de saldo em custódia e resolução de disputas.
6. **`tarefa/api-f6-06-avaliacoes-double-blind-metricas`**: Implementar 5 critérios de avaliação, revelação simultânea (double-blind) e cálculo automatizado de métricas e Selo Excelência nos últimos 90 dias.
7. **`tarefa/api-f6-07-admin-fila-unificada-lgpd`**: Implementar fila consolidada da moderação admin e endpoints de exportação/exclusão LGPD.

### Tarefas do Sonnet (Front-end, Uploads, PWA, Autenticação)
1. **`tarefa/front-f6-01-tema-tokens-componentes`**: Configurar Tailwind com os tokens do Combina, tipografia `Plus Jakarta Sans`, ícones e componentes de estados (`Loading`, `Empty`, `Error`, `Offline`).
2. **`tarefa/front-f6-02-upload-pipeline`**: Configurar endpoint de upload com validação de 5 MB, conversão WebP e suporte a miniaturas.
3. **`tarefa/front-f6-03-fluxo-descoberta-busca`**: Telas de Boas-vindas, Início, Busca com raio, Loja do Fornecedor e Favoritos com comparador.
4. **`tarefa/front-f6-04-wizard-evento-dashboard`**: Telas de criação de evento em 5 etapas e Dashboard do evento com contagem regressiva e progresso financeiro.
5. **`tarefa/front-f6-05-propostas-pagamento-sinal`**: Telas de pedido de proposta, comparador de propostas e pagamento de sinal com recibo CMB.
6. **`tarefa/front-f6-06-painel-fornecedor-loja`**: Minha Loja, Portfólio acessível, Agenda com bloqueios e métricas do fornecedor.
7. **`tarefa/front-f6-07-ocorrencias-avaliacoes`**: Telas de abertura/acompanhamento de ocorrência e avaliação double-blind.
8. **`tarefa/front-f6-08-pwa-push`**: Configuração do manifesto PWA, service worker, tela de instalação assistida e notificações push.

---

## Respostas do usuário (30/10/2026)

- **Sinal (Q06/Q07):** aprovado como no design — o fornecedor define o sinal na proposta entre 30% e 50% (padrão 40%);
  ao aceitar, pré-reserva de 48 h para pagar o sinal (depois expira); saldo vence 30 dias antes do evento, pago pela
  plataforma (Pix/cartão **simulados**), com aviso 35 dias antes.
- **Custódia e repasse (Q11/Q12/Q15):** tudo fica em custódia e é repassado ao fornecedor 2 dias úteis após o evento,
  se não houver ocorrência aberta. Ocorrência pode ser aberta até 7 dias após o evento, pelo organizador **ou** pelo
  fornecedor, e congela o repasse até a decisão da moderação.
- **Crédito de compensação (Q10):** R$ 100 quando o fornecedor cancela, como saldo na conta do organizador, usável no
  sinal de qualquer fornecedor por 12 meses.
- **Avaliação (Q13) e exclusão de conta (Q19):** aprovadas — 5 critérios, oculta até a outra parte avaliar ou 14 dias;
  avaliações antigas viram a nota geral. Exclusão anonimiza dados pessoais e mantém registros de contratações (LGPD).
- **Cancelamento pelo organizador:** continua a decisão 5 (até 7 dias antes: reembolso de 100% do que foi pago;
  depois: 50%), aplicada sobre o que já foi pago (sinal e, se houver, saldo).
- **Demais perguntas (técnicas):** seguir a recomendação escrita em cada uma.
