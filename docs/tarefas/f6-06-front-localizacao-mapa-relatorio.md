# Relatório f6-06-front-localizacao-mapa
Branch: tarefa/f6-06-front-localizacao-mapa
Status: concluído

## Feito (só `front/`, mais `infra/nginx` e docs)
- **Local escolhido:** `/localizacao` (pública) com "Usar minha localização" (Geolocation só após o clique, precisão baixa, timeout de 10 s, coordenada arredondada a ~1 km, enviada ao servidor só para `GET /localidades/proxima` e **não guardada**) e busca de cidade com autocomplete. A escolha vira cookie `local_ibge` (código IBGE) + `local_rotulo` (só o texto "Salvador, BA" para exibir), `sameSite=lax`, `httpOnly`, 1 ano. O par código/nome vindo do navegador é conferido no servidor antes de gravar; o redirecionamento de volta só aceita caminho relativo seguro.
- **Cabeçalho:** pílula de local para o organizador (cidade ou "Escolher cidade"), que volta para a página em que estava; no celular o logo mostra só o símbolo e a pílula encolhe para caber em 360 px.
- **Autocomplete acessível** (`features/localizacao/campo-cidade.tsx`): `role="combobox"` + lista `role="listbox"`, `aria-expanded/controls/activedescendant`, setas, Enter, Esc, região `aria-live` com o número de resultados, mínimo de 3 letras, texto livre não vale (precisa escolher da lista); o formulário leva só o código IBGE.
- **Busca/marketplace:** filtro padrão pela cidade escolhida (`municipioId`) e ordenação por distância da API, com "a X km", "atende até N km" e bairro; mantém categoria e texto; "Mudar cidade", "Ver todas as cidades" e "Voltar para <cidade>". Removi os campos de UF e cidade em texto.
- **Mapa (Leaflet + OSM):** `mapa.tsx` carregado só no navegador e só onde há mapa (`next/dynamic`, `ssr:false`, CSS do Leaflet junto do chunk). Loja do fornecedor: centro da cidade + círculo do raio; busca: um marcador por cidade dos resultados. Atribuição OpenStreetMap visível, marcadores vetoriais (sem imagens), rolagem por roda desativada, `aria-label` descritivo; o mapa é complementar (a mesma informação está em texto: local, "Atende X e região em um raio de até N km" e aviso de que nunca é o endereço).
- **Formulários:** perfil do fornecedor (cidade-base com autocomplete, bairro opcional, raio 1–500 km) e criar/editar evento (cidade com autocomplete; o novo evento já vem com a cidade escolhida no seletor) enviam `municipioId`. Eram necessários: a API nova recusava `cidade`/`uf`.
- **nginx/CSP:** `img-src` libera só `https://tile.openstreetmap.org`; **`Permissions-Policy: geolocation=(self)`** (a política anterior, `geolocation=()`, bloqueava o botão de GPS: achado no teste). Documentado em `docs/deploy.md` e README.

## Verificação
- `front/`: build e lint ok (0 avisos).
- Stack local com `seed:demo`: escolher **Salvador** por autocomplete (setas + Enter) → busca mostra fornecedores de Salvador (0 km), Lauro de Freitas (21 km) e Simões Filho (23 km), **ordenados por distância**; "Ver todas as cidades" traz SP, PE, MG e BA.
- **Stack de produção local (nginx, HTTPS autoassinado, CSP e Permissions-Policy reais):** GPS simulado (-12,97; -38,50) → "Salvador, BA"; cookies só com código e rótulo (nenhuma coordenada); mapa da busca e da loja carregam os tiles do OSM com atribuição e **sem erro de console/CSP**; loja com círculo do raio e `aria-label`; perfil do fornecedor salva cidade-base/bairro/raio e recusa texto sem escolher da lista; criar evento exige escolher a cidade.
- Celular (360 e 390 px): sem rolagem horizontal na busca, loja, painel e localização.
- Bug achado e corrigido no teste: `circle.getBounds()` quebrava a loja ("Algo deu errado") por exigir o mapa já com visão; passei a calcular os limites a partir do centro.

## Desvios do pedido
- O cookie tem **dois** valores (código IBGE e o rótulo "Cidade, UF"): a API só busca cidade por nome ou coordenada, não por código, então sem o rótulo não dá para mostrar a cidade no cabeçalho. O rótulo é público e só serve para exibir.
- Na busca o mapa mostra um marcador por cidade dos resultados (sem círculos, para não poluir); o círculo do raio fica na loja do fornecedor.
- Em HTTP fora de `localhost` o navegador nega a geolocalização (exige contexto seguro); o front mostra mensagem amigável e o usuário escolhe pela busca. Em produção (HTTPS) funciona.

## Dúvidas
- Seria bom um `GET /localidades/:codigoIbge` na API: dispensaria o cookie de rótulo e permitiria mostrar o nome da cidade em qualquer lugar a partir do código.
- Os tiles públicos do OSM têm política de uso justo; para muito tráfego, trocar por provedor próprio (a URL fica em `mapa.tsx`, mais a CSP).
- O mapa da busca marca as cidades dos fornecedores, não a cidade escolhida (a API não devolve o centro da cidade escolhida a partir do código).
