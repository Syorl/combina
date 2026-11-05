# Especificação da Plataforma de Eventos

Documento de especificação funcional e regras de negócio da plataforma de eventos.

## Decisões tomadas (29/10/2026)

1. **Conta com um perfil só.** Cada conta é ORGANIZADOR, FORNECEDOR ou ADMIN. Quem quiser os dois papéis cria duas contas.
2. **Solicitação dirigida.** O organizador escolhe um fornecedor no marketplace e envia a solicitação para ele.
   Para comparar preços, envia solicitações separadas para vários fornecedores.
3. **Fornecedor aprovado pelo admin.** O perfil começa `PENDENTE` e só aparece no marketplace depois de `APROVADO`.
4. **Pagamento total simulado.** Ao aceitar a proposta, a contratação é criada com o pagamento do valor inteiro
   registrado como pago (modo simulado, sem integração real).
5. **Cancelamento com prazo e reembolso.** Os dois lados podem cancelar.
   - Organizador cancela até 7 dias antes da data do evento: reembolso de 100%; depois disso: 50%.
   - Fornecedor cancela: reembolso sempre de 100% ao organizador, e o cancelamento conta como penalidade no perfil dele.
   - Não é possível cancelar depois da data do evento.
6. **Avaliação dos dois lados.** Depois da data do evento, em contratações não canceladas, o organizador avalia
   o fornecedor e o fornecedor avalia o organizador: nota de 1 a 5 e comentário opcional, uma avaliação por lado
   por contratação.

## Decisões da Fase 4 (30/10/2026)

7. **Equipe com conta.** O organizador convida pelo e-mail alguém que já tem conta de ORGANIZADOR. O membro vê o
   evento e mexe em tarefas e agenda, mas não contrata, não cancela, não mexe no orçamento e não vê pagamentos.
8. **Chat em tempo real** entre organizador e fornecedor, uma conversa por solicitação (continua após a contratação).
   Mensagens chegam na hora (WebSocket), com histórico guardado.
9. **Orçamento com teto e gastos automáticos.** Teto por evento (e opcional por categoria); contratações ATIVAS entram
   sozinhas como gasto; o organizador lança gastos manuais de fora da plataforma. Mostra gasto e saldo.
10. **Checklist + cronograma.** Tarefas por evento (prazo, responsável, status) e cronograma do dia (horário e
    atividade); as contratações aparecem no cronograma.

## Decisões da Fase 5 (30/10/2026)

11. **Denúncias** de perfil de fornecedor, avaliação ou mensagem de chat (só de conversa da qual o denunciante
    participa), com motivo. O admin analisa e pode ocultar a avaliação/mensagem, suspender o fornecedor ou arquivar.
12. **Auditoria de ações sensíveis**, imutável, só o admin consulta: logins (sucesso e falha), troca/recuperação de
    senha, ações do admin, aceite de proposta, cancelamentos e mudanças de equipe — com quem, quando e IP.
13. **Deploy em VPS com Docker**: compose de produção + nginx com HTTPS (Let's Encrypt) + backup do banco.
14. **E-mail por SMTP genérico** configurado por variáveis; o modo simulado continua no desenvolvimento.

## Decisões da Fase 6 — Combina (30/10/2026)

15. **Nome e visual:** o produto se chama **Combina**; o front segue o design em `docs/design/combina/`
    (celular/PWA e computador), **inteiro**, incluindo as funcionalidades novas que ele mostra.
16. **Pagamento passa a ser de sinal** (substitui a decisão 4). Percentual e regras do restante: ver
    `docs/design/combina/funcionalidades-novas.md` (a confirmar pelo usuário).
17. **Localização por cidade + raio** (estilo OLX): base local de municípios do IBGE com coordenadas, fornecedor
    define cidade-base e raio de atendimento, organizador usa GPS (cidade mais próxima) ou digita a cidade; mapa com
    Leaflet/OpenStreetMap (a mesma base do folium). Endereço exato nunca é público.
18. **Carga de exemplo** só em desenvolvimento: ~100 fornecedores fictícios em Salvador, São Paulo, Rio, BH e Recife.
19. **Localização até o bairro (CEP + coordenadas do bairro)**: preenchimento sob demanda (cache) na tabela `bairros`
    vinculada ao município com unicidade `(municipioId, nomeBusca)`. Consulta CEP (`GET /localidades/cep/:cep`) via ViaCEP
    com timeout de 3s e validação de 8 dígitos, retornando cidade, bairro e logradouro (o logradouro nunca é gravado).
    Geocodificação de bairro via Nominatim (timeout 5s, fila de no máximo 1 req/s, `User-Agent` do Combina), com fallback
    para centro da cidade (`fonte = 'CIDADE'`) reprocessado periodicamente. Autocomplete (`GET /localidades/bairros`) e
    criação concorrente segura (`POST /localidades/bairros`). `GET /localidades/proxima` retorna o bairro conhecido mais
    próximo até 3 km sem salvar coordenadas do GPS. Fornecedor usa `bairroId` (raio parte do bairro dele) e evento aceita
    `bairroId` opcional. Distância calculada a partir do bairro ou cidade; público só vê o centro do bairro e a cidade.
20. **Repositório** privado `combina` no GitHub.
21. **Caixa de conversas (aba 'Conversas'):** listagem agregada de conversas do usuário (`GET /conversas`),
    ordenadas pela última mensagem com paginação por cursor (sem N+1). Cada item traz `solicitacaoId`, outra parte
    (nome e foto/logo), evento (nome e data), status da solicitação, última mensagem (prévia protegida contra vazamento
    de mensagens ocultas, autor, data), `naoLidas`, `silenciada` e `arquivada`. Filtros por busca textual e tipo
    (`todas`, `nao-lidas`, `arquivadas`). Leitura e arquivamento controlados por usuário na tabela `conversas_leitura`
    (`POST /conversas/:id/lida`, `POST/DELETE /conversas/:id/arquivar`), além do total de não lidas para o selo da
    aba (`GET /conversas/nao-lidas`). Terceiros e membros de equipe sem acesso ao chat recebem 404. Emissão em tempo
    real via WebSocket de `conversa:atualizada` (solicitacaoId, prévia, naoLidas) ao enviar nova mensagem.
22. **Notificações Push (Web Push) e Lembretes:** suporte a Web Push via biblioteca `web-push` com chaves VAPID
    configuradas por variáveis (`VAPID_PUBLICA`, `VAPID_PRIVADA`, `VAPID_ASSUNTO`); se ausentes, o push permanece
    desligado sem quebrar a API. Inscrições armazenadas na tabela `inscricoes_push` (usuarioId, endpoint único, p256dh,
    auth, userAgent curto, criadoEm), gerenciadas por `POST/DELETE /notificacoes/push/inscricao` e consulta da chave
    pública por `GET /notificacoes/push/chave-publica`. Resposta 404 ou 410 do serviço Web Push remove automaticamente
    a inscrição extinta. O push é disparado nos mesmos eventos das notificações internas, respeitando o canal `push`
    nas preferências da conta e conversas silenciadas (conversas silenciadas não disparam push nem notificação interna).
    Lembretes idempotentes por cron (não repetem envio graças à tabela `lembretes_enviados`): evento em 7 dias, evento
    em 1 dia, saldo vencendo em 3 dias e avaliação pós-evento para organizador e fornecedor.

## Decisões da Fase 7 (04/11/2026)

22. **Agenda do fornecedor e disponibilidade pública:**
    - Bloqueios manuais e automáticos na tabela `bloqueios_agenda` (`perfilFornecedorId`, `dataInicio`, `dataFim`, `motivo`, `origem` `MANUAL` | `CONTRATACAO`, `contratacaoId`).
    - Granularidade por dia inteiro (00:00:00 às 23:59:59.999 UTC).
    - Contratação com sinal pago (`StatusContratacao.ATIVA`) bloqueia o dia automaticamente (`origem: CONTRATACAO`). Se cancelada, o bloqueio correspondente é removido na mesma transação.
    - Endpoints privados do fornecedor em `/fornecedores/me/agenda` (`GET` lista com motivo, `POST` cria manual, `DELETE` remove bloqueio manual — bloqueios de contratação são protegidos contra remoção manual e IDOR devolve 404).
    - Disponibilidade pública em `GET /fornecedores/:id/disponibilidade?mes=YYYY-MM` (retorna `{ mes, totalDias, diasLivres, diasOcupados, dias }`) e `GET /fornecedores/:id/disponibilidade?data=YYYY-MM-DD` (`{ disponivel: boolean }`). Privacidade estrita: o público nunca vê motivos nem dados do cliente/contratação.
    - Busca no marketplace (`GET /fornecedores?data=YYYY-MM-DD`) esconde fornecedores ocupados na data informada.
    - Criação de solicitação (`POST /solicitacoes`) para fornecedor ocupado na data do evento é rejeitada com 409 Conflict ("Fornecedor não tem disponibilidade nesta data").

23. **Pacotes de serviços:**
    - Tabela `pacotes` vinculada ao perfil do fornecedor (`perfilFornecedorId`, `nome`, `descricao`, `precoAPartirDe` Decimal, `convidadosMin`, `convidadosMax`, `itensInclusos` array texto, `ativo` boolean, `ordem` int).
    - CRUD do próprio fornecedor em `/fornecedores/me/pacotes` (`GET`, `POST`, `GET :id`, `PUT :id`, `DELETE :id`), com limite máximo de 10 pacotes por fornecedor, validação de preços e convidados, e proteção contra IDOR (404).
    - Listagem pública na vitrine do fornecedor (`GET /fornecedores/:id/pacotes`) exibindo apenas pacotes ativos ordenados por ordem e preço.
    - Vitrine pública (`GET /fornecedores/:id`) e cards do marketplace (`GET /fornecedores`) exibem `precoAPartirDe` com base no menor pacote ativo do fornecedor.
    - Marketplace aceita filtro `precoMax` (menor pacote ativo <= precoMax).
    - Solicitação (`POST /solicitacoes`) pode referenciar opcionalmente `pacoteId`, validando existência, titularidade do fornecedor e status ativo (404 se inválido).
22. **Painéis com métricas (fornecedor e admin) e indicação:**
    - **Visitas à loja:** tabela diária agregada `visitas_loja` (perfilFornecedorId, dia, total) incrementada sem guardar
      identificador de quem visitou (sem IP, sem usuário); visitas do próprio fornecedor (dono) são ignoradas.
    - **Métricas do Fornecedor (`GET /fornecedores/me/metricas?periodo=30d|90d|12m`):** visitas, pedidos recebidos,
      taxa e tempo médio de resposta, propostas aceitas, faturamento (Decimal), nota média e séries temporais por dia/mês.
    - **Métricas do Admin (`GET /admin/metricas` - restrito a ADMIN):** usuários novos, fornecedores ativos e pendentes,
      pedidos, contratações, valor em custódia, ocorrências abertas, denúncias pendentes por período, top categorias e cidades.
    - **Programa de Indicação:** código por usuário (`GET /conta/indicacao`) e listagem de indicados com nome mascarado.
      Cadastro público aceita `codigoIndicacao` opcional com proibição estrita de autoindicação. Quando o indicado fecha
      sua primeira contratação ativa (sinal pago), tanto o indicador quanto o indicado recebem créditos de indicação
      (padrão R$ 50, validade de 12 meses), concedidos uma única vez por indicado.

24. **Contratos eletrônicos e PDF:**
    - Ao aceitar proposta, o contrato é gerado automaticamente na mesma transação com partes, evento, serviço, valores, sinal, política de cancelamento oficial e hash SHA-256 estável do conteúdo.
    - O contrato é imutável após a geração/primeiro aceite eletrônico.
    - Geração de documento PDF em memória via biblioteca `pdfkit` (versão fixada).
    - Download do PDF em `GET /contratacoes/:id/contrato.pdf` e consulta em `GET /contratacoes/:id/contrato` acessíveis estritamente pelas partes envolvidas (terceiro recebe 404 IDOR).
    - Aceite eletrônico das duas partes em `POST /contratacoes/:id/contrato/aceitar`, registrando timestamp UTC, endereço IP truncado/anonimizado e User-Agent curto. Aceite único por parte (duplicidade retorna 409 Conflict; terceiro recebe 404 IDOR).

25. **Selo Verificado e Selo Responde Rápido:**
    - Para pedir a verificação (via `POST /fornecedores/me/verificacao` ou `POST /fornecedores/verificacao`), o fornecedor deve ter no mínimo 3 fotos com descrição acessível (`descricaoAlt`) em seu portfólio e fornecer um CNPJ válido, validado com o algoritmo oficial dos dois dígitos verificadores (rejeita sequências repetidas e dígitos inválidos com 400 Bad Request; rejeita fornecedor com menos de 3 fotos descritas com 400 Bad Request).
    - Admin confere e confirma a verificação do fornecedor marcando-o como verificado via `POST /admin/fornecedores/:id/verificar` ou decidindo a solicitação via `POST /admin/verificacoes/:id/decidir` (acessível apenas por perfil ADMIN; outros perfis recebem 403 Forbidden). Ação auditada em `RegistroAuditoria` (`ADMIN_FORNECEDOR_VERIFICADO` ou `ADMIN_VERIFICACAO_DECIDIDA`).
    - Selo "Responde rápido" calculado dinamicamente: fornecedores cuja mediana de tempo de resposta a solicitações nos últimos 30 dias seja inferior a 2 horas recebem `respondeRapido = true`.
    - Ambos os selos (`verificado` e `respondeRapido`) são expostos na vitrine pública (`GET /fornecedores/:id`) e nos cards da listagem do marketplace (`GET /fornecedores`).

26. **Moderação no Painel Administrativo:**
    - Fila de moderação do admin para denúncias de avaliações, mensagens e perfis de fornecedor.
    - Decisões aplicáveis em `POST /admin/denuncias/:id/decidir`:
      - `OCULTAR`: fecha a denúncia como `PROCEDENTE` e oculta a avaliação ou mensagem denunciada (`ocultadaEm`).
      - `MANTER`: fecha a denúncia como `ARQUIVADA` e mantém o conteúdo visível.
      - `ADVERTIR`: fecha como `PROCEDENTE`, mantém o conteúdo visível e envia notificação oficial de advertência ao autor do conteúdo denunciado (`MODERACAO_ADVERTENCIA`).
      - `SUSPENDER_FORNECEDOR`: fecha denúncia como `PROCEDENTE` e suspende o perfil do fornecedor.
      - `ARQUIVAR`: arquiva denúncias improcedentes.
    - Todas as decisões de moderação são registradas na trilha de auditoria (`ADMIN_DENUNCIA_DECIDIDA`).

24. **API Pública para Vitrines (SEO) e Comparador de Propostas:**
    - Rotas públicas sem autenticação sob `/publico`, com rate limit mais restrito (30 req/min por IP via `@Throttle`):
      - `GET /publico/fornecedores?municipioId=&categoria=&bairroId=&pagina=&porPagina=`: vitrine pública contendo apenas fornecedores aprovados e não bloqueados. Campos públicos expostos: `id`, `nomeComercial`, `categoria`, `cidade`, `uf`, `bairro`, `notaMedia`, `totalAvaliacoes`, `verificado`, `respondeRapido`, `precoAPartirDe`, `servicos`, `fotos`. Campos privados estritamente ausentes: sem `favorito`, sem dono (`usuarioId`), sem contato (`telefone`/`email`), sem coordenadas exatas (`latitude`, `longitude`, `distanciaKm`). Paginação validada com limite máximo (até 50 por página).
      - `GET /publico/fornecedores/:id`: loja pública sanitizada. Fornecedores inexistentes, pendentes, rejeitados, suspensos ou com usuário bloqueado respondem 404.
      - `GET /publico/fornecedores/:id/avaliacoes`: avaliações públicas do fornecedor aprovado. Apenas avaliações publicadas de organizadores (`revelada: true` e `ocultadaEm: null`). Nome do autor abreviado (ex.: "Carlos S.") evitando vazamento do sobrenome completo. Fornecedor não aprovado responde 404.
      - `GET /publico/vitrines`: lista combinações distintas `(uf, cidade, categoria, bairro)` que possuem pelo menos 1 fornecedor aprovado com serviços ativos, com `totalFornecedores`, para geração do sitemap e navegação SEO.
    - **Comparador:** cálculo de `respondeuEmMinutos` (`proposta.criadoEm − solicitacao.criadoEm` em minutos) em `GET /eventos/:id/propostas/comparar` e `GET /solicitacoes/:id/propostas`.
24. **Aceite dos termos de uso e estatísticas públicas:**
    - **Aceite dos termos de uso:**
      - Cadastro (`CadastroDto`) exige o campo `aceiteTermosVersao` (string curta obrigatória, ex: `"1.0"`); recusa cadastros sem aceite com HTTP 400.
      - A API persiste `aceiteTermosVersao` e `aceiteTermosEm` no registro do usuário.
      - Constante `VERSAO_TERMOS_ATUAL` (definida como `'1.0'`).
      - Consulta de perfil (`GET /conta`) devolve `aceiteTermosVersao`, `aceiteTermosEm` e o sinalizador booleano `precisaAceitarTermos` (`true` caso o usuário tenha aceitado uma versão antiga ou ausente).
      - Endpoint autenticado `POST /conta/aceitar-termos` (com DTO opcional `versao?: string`) atualiza o registro com a nova versão aceita e zera a flag `precisaAceitarTermos`.
    - **Estatísticas públicas da plataforma (`GET /publico/estatisticas`):**
      - Endpoint público sem autenticação / sem login.
      - Protegido por rate limiting / throttle de 30 requisições por minuto (`@Throttle({ default: { limit: 30, ttl: 60_000 } })`).
      - Cache em memória com TTL de 10 minutos (600.000 ms).
      - Retorna estritamente dados agregados da plataforma, sem expor dados individuais (`fornecedoresAprovados`, `cidadesAtendidas`, `categorias` e `eventosRealizados` via contratações ativas).

25. **Admin Gestão, Ficha 360, Qualidade, Configurações, Comunicados, Catálogo, LGPD e Saúde:**
    - **Ficha 360 do Usuário e Fornecedor (`GET /admin/usuarios/:id/ficha`, `GET /admin/fornecedores/:id/ficha`):**
      - Reúne num único lugar dados cadastrais, eventos, contratações, avaliações dadas e recebidas, denúncias feitas e recebidas, ocorrências, sessões ativas e histórico de auditoria recente.
      - Ação administrativa para encerrar todas as sessões ativas (`POST /admin/usuarios/:id/encerrar-sessoes`), revogando os registros em `sessoes_usuario`, incrementando `versaoSessao` no banco (invalidando JWTs legados) e registrando o evento de auditoria `ADMIN_SESSOES_ENCERRADAS`.
    - **Painel de Qualidade dos Fornecedores (`GET /admin/fornecedores/qualidade`):**
      - Métricas agregadas: nota média, pedidos recebidos e respondidos, taxa e tempo médio de resposta, contratações ativas, cancelamentos (totais e causados pelo fornecedor), ocorrências abertas e tempo de inatividade.
      - Alertas automáticos no painel: `NOTA_BAIXA` (< 3.5), `CANCELAMENTOS_ALTOS` (>= 2 causados pelo fornecedor), `INATIVO` (>= 30 dias sem atividade) e `OCORRENCIAS` (disputas registradas).
      - Ordenação dinâmica (`pior_nota`, `mais_cancelamentos`, `mais_ocorrencias`, `mais_inativo`, `menor_taxa_resposta`, `alertas`).
    - **Configurações da Plataforma (`GET/PUT /admin/configuracoes`):**
      - Tabela `configuracoes_plataforma` com cache em memória de 30 segundos.
      - Validação rígida de limites e faixas: percentual de sinal padrão (30% a 50%), prazo de pré-reserva (12h a 168h), vencimento do saldo (1 a 30 dias antes do evento), prazo de repasse (1 a 10 dias úteis), janela de ocorrências (1 a 15 dias), valor de crédito da indicação (R$ 10 a R$ 500) e limite de modo apresentação (100 a 5000 req/min).
      - Toda alteração gera registro em auditoria (`ADMIN_CONFIGURACAO_ALTERADA`).
      - Regras de negócio (ex.: criação de propostas sem sinal explícito e concessão de crédito por indicação) leem os valores dinâmicos atualizados.
    - **Comunicados Administrativos (`POST /admin/comunicados`, `GET /admin/comunicados`, `DELETE /admin/comunicados/:id`):**
      - Disparo para públicos segmentados: `TODOS`, `FORNECEDORES` ou `ORGANIZADORES`.
      - Entrega de notificações internas (`COMUNICADO`) e disparos Web Push respeitando rigorosamente as preferências de notificação de cada usuário (`preferencias_notificacao`).
      - Suporte a agendamento (`agendadoPara` no futuro): o envio é postergado e comunicados agendados podem ser cancelados antes do disparo (`ADMIN_COMUNICADO_CANCELADO`).
    - **Catálogo e Curadoria da Home (`GET/PUT /admin/catalogo/categorias`, `GET/PUT /admin/catalogo/destaques`):**
      - Controle de ordem de exibição, ícones e ativação de categorias (`categorias_catalogo`). Categorias inativas são automaticamente omitidas das buscas do marketplace e vitrines públicas.
      - Seleção e ordenação de fornecedores destacados na página inicial (`destaques_home`), com suporte a período de validade.
    - **LGPD e Prazos Legais (`GET /admin/lgpd`):**
      - Registro formal de solicitações de exportação (`POST /conta/exportar-dados`) e de exclusão de conta (`POST /conta/excluir`) na tabela `pedidos_lgpd`.
      - Prazos legais de atendimento de 15 dias com cálculo em tempo real de dias restantes e status (`PENDENTE`, `CONCLUIDO`, `CANCELADO`).
    - **Saúde do Sistema (`GET /admin/saude`):**
      - Diagnóstico operacional completo: banco de dados (com medição de latência em milissegundos), serviço de e-mail (modo simulado/smtp), push VAPID, serviço de geocodificação, histórico de execuções de rotinas em background (`execucoes_rotina`) e buffer com os últimos 50 erros sanitizados (senhas, tokens e emails mascarados).

27. **Anexos no Chat (Fotos e PDF):**
    - Envio de até 4 anexos por mensagem em `POST /solicitacoes/:id/mensagens` (`multipart/form-data`). Texto da mensagem torna-se opcional caso haja pelo menos um anexo.
    - Pipeline seguro de validação: conferência estrita por magic bytes (não pela extensão nem content-type do cliente). Tipos suportados: imagens JPEG, PNG, WebP (até 8 MB por arquivo) e documentos PDF com assinatura `%PDF-` (até 10 MB). Arquivos disfarçados são rejeitados com 400 Bad Request; arquivos acima do limite retornam 413 Payload Too Large.
    - Reprocessamento de imagens via `sharp`: metadados EXIF/GPS são descartados, orientação corrigida, largura máxima redimensionada para 1600 px e miniatura de 320 px (ambas convertidas em WebP com nomes UUID e permissões 0640). O arquivo PDF é mantido íntegro e nunca renderizado no servidor. Arquivos salvos no volume isolado fora da pasta pública.
    - Download seguro em `GET /solicitacoes/:id/anexos/:anexoId` e `GET /solicitacoes/:id/anexos/:anexoId/miniatura`: restrito exclusivamente às partes da conversa (organizador do evento e fornecedor destinatário; qualquer terceiro recebe 404). Headers seguros: `X-Content-Type-Options: nosniff`, `Cross-Origin-Resource-Policy: same-site`, cache privado, e PDF servido como download (`Content-Disposition: attachment; filename="..."`) com nome sanitizado contra injeções. Miniatura exclusiva para imagens (PDF retorna 404 na rota de miniatura).
    - Projeção de dados: mensagens retornam `anexos: [{ id, tipo, nome, tamanho, largura?, altura? }]`, também emitidos em tempo real via WebSocket (`mensagem:nova`). Prévia da conversa na caixa de conversas e eventos exibe "📷 Foto" ou "📄 Arquivo" quando a mensagem não contém texto.
    - Moderação e LGPD: mensagem ocultada pela moderação (`ocultadaEm`) oculta seus anexos (rotas de download retornam 404 e listagem devolve lista vazia). Exclusão de conta pelo titular (LGPD) expurga imediatamente do disco todos os arquivos físicos e miniaturas de anexos enviados pelo usuário e deleta seus registros em `anexos_mensagem`.
    - Throttling: limite de envio de até 20 anexos por minuto por usuário (429 Too Many Requests).

## Fluxo do MVP

evento → fornecedor (marketplace) → solicitação → proposta → contratação (pagamento simulado) → cancelamento → avaliação

## Regras gerais de segurança (valem para todos os módulos)

- O dono de um recurso vem sempre do JWT (`req.user`), nunca do corpo da requisição.
- Recurso de outro usuário responde **404** (não 403), para não revelar que ele existe.
- DTOs com `class-validator`; campos de controle (status, ids de dono, datas de aprovação, valores calculados)
  nunca são aceitos do cliente.
- Listagens sempre paginadas (`pagina`, `porPagina` com máximo 50).
- Valores em dinheiro com `Decimal(12,2)`; nunca `float`.
- Mudanças de status que envolvem mais de uma tabela rodam numa transação.
