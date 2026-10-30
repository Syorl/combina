# Tarefa f6-06 — Front: localização (GPS ou cidade), busca por raio e mapa

Executor: Sonnet

Branch: `tarefa/f6-06-front-localizacao-mapa`
Siga o protocolo em `AGENTS.md`. Relatório em `docs/tarefas/f6-06-front-localizacao-mapa-relatorio.md`.
API pronta (relatório `f6-02-*`): `GET /localidades?busca=`, `GET /localidades/proxima?lat=&lng=`,
`GET /fornecedores?municipioId=` (com `distanciaKm`), perfil e evento com `municipioId`, `raioAtendimentoKm`, `bairro`.
Telas: `Localizacao`, `WebLocalizacao`, `Busca`, `WebBusca`, `Fornecedor`, `WebFornecedor`, `MinhaLoja`, `Evento1`,
`WebCriarEvento`. **Só `front/`** (o Antigravity mexe na API).

## Escopo
- Seletor de local no cabeçalho e na tela de localização, como no design: "Usar minha localização" (Geolocation do
  navegador, só após clique; precisão baixa basta; a coordenada vai ao servidor só para achar a cidade e **não é
  guardada**) ou busca de cidade com autocomplete. Cidade escolhida fica num cookie simples (só o código IBGE,
  `sameSite=lax`), usada como filtro padrão da busca.
- Busca/marketplace: filtro por cidade + ordenação por distância, mostrando "a X km"; mantém categoria e texto.
- Mapa com **Leaflet** + tiles do OpenStreetMap (atribuição obrigatória visível) na loja do fornecedor e na busca:
  marcador no **centro da cidade** e círculo do raio de atendimento — nunca endereço. Carregar o Leaflet só no
  cliente (import dinâmico) e só onde houver mapa; CSP do nginx: liberar `img-src` para `https://tile.openstreetmap.org`
  (ajuste o template em `infra/nginx` e documente). Sem chave de API.
- Formulários: perfil do fornecedor (cidade-base com autocomplete, bairro opcional, raio 1–500 km) e criar/editar evento
  (cidade com autocomplete) passam a enviar `municipioId`.
- Acessibilidade: o mapa é complementar (a informação também em texto); autocomplete com `role="combobox"` e teclado.

## Verificação
`front/`: build e lint. Stack local com a carga de exemplo (`seed:demo`): escolher Salvador → busca mostra fornecedores de
Salvador e Lauro de Freitas ordenados por distância; GPS simulado no navegador acha a cidade; mapa aparece sem erro de CSP
pelo nginx de produção local.
