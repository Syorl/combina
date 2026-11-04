# Combina — Identidade Visual e Mapa de Telas

Guia visual e arquitetural de referência do produto **Combina**, extraído a partir dos protótipos de alta fidelidade em `docs/design/combina/` (86 telas no total: 48 celular/PWA e 38 desktop).

---

## 1. Identidade Visual (Design Tokens)

### 1.1 Paleta de Cores

| Nome do Token | Hex | Uso Principal | Semântica |
|---|---|---|---|
| `primary` | `#D9381E` | Botões primários, links ativos, badges de destaque, barras de progresso ativas | Ação principal / Terracota Combina |
| `primary-hover` | `#B02A13` | Estados hover/active de botões e links primários | Interação primária |
| `primary-dark` | `#A82A14` | Links de navegação secundária ativa, textos de ênfase | Ênfase primária |
| `primary-light` | `#FCEBE7` | Fundos de seleção (radio/cards ativos), avatares, chips de filtro | Superfície ativa |
| `dark` | `#16181D` | Botões escuros, títulos principais (`h1`-`h3`), texto padrão de leitura | Contraste / Texto primário |
| `dark-surface` | `#2C2F38` | Fundos de cards escuros (banner de pré-reserva, cabeçalhos escuros) | Superfície dark |
| `surface` | `#FFFFFF` | Fundo de cards, modais, formulários, tabelas e cabeçalhos | Superfície clara padrão |
| `background` | `#F4F5F7` | Fundo geral da página (body/main), caixas de aviso neutras | Fundo do canvas |
| `text-muted` | `#5B6170` | Textos de apoio, legendas, placeholders, labels secundários | Texto secundário |
| `text-subtle` | `#3F4450` | Textos de corpo secundário, descrições informativas | Texto corpo atenuado |
| `border-light` | `#ECEDF1` | Linhas divisórias internas de listas, bordas de tabelas | Divisor sutil |
| `border-base` | `#E3E5EA` | Bordas de cards neutros, cabeçalhos de tabela | Borda estrutural |
| `border-focus` | `#DADDE3` | Bordas de inputs desmarcados, uploaders vazios | Borda de formulário |
| `success-text` | `#17663F` | Textos e ícones de confirmação, selos de aprovação, valores pagos | Sucesso / Concluído |
| `success-bg` | `#E6F4EC` | Fundos de status aprovado, checkmarks, badges de sucesso | Superfície de sucesso |
| `info-text` | `#1D4ED8` | Mensagens informativas, protocolos em análise, selos de mediação | Informação / Análise |
| `info-bg` | `#E8EEFD` | Fundos de avisos de custódia, chips informativos | Superfície informativa |
| `warning-text` | `#8A4B00` | Alertas de custos adicionais, atenção, pré-reservas pendentes | Aviso / Atenção |
| `warning-bg` | `#FFF1DB` | Fundos de alerta, aviso de alteração de data ou verificação parcial | Superfície de aviso |
| `danger-text` | `#B42318` | Mensagens de erro de validação, cancelamentos, disputas graves | Erro / Perigo |
| `danger-dark` | `#8E1B12` | Texto de erro de alta prioridade em tabelas administrativas | Erro crítico |
| `danger-bg` | `#FDECEA` | Fundos de alertas de erro, chips de prioridade alta | Superfície de erro |

---

### 1.2 Tipografia

- **Família tipográfica principal:** `Plus Jakarta Sans`, sans-serif
- **Pesos utilizados:**
  - `400` (Regular): Parágrafos de leitura longa, notas de rodapé
  - `500` (Medium): Textos secundários com leitura atenuada
  - `600` (SemiBold): Labels de formulários, cabeçalhos de tabela, contadores
  - `700` (Bold): Botões, títulos de seções intermediárias, status de badges
  - `800` (ExtraBold): Títulos principais (`h1`, `h2`), valores monetários em destaque, números de protocolo
- **Escala de tamanhos e entrelinhas:**
  - `11px` / `16px`: Badges pequenos, tags de chip compacto
  - `12px` / `16px`: Metadados, status pills, datas de atualização
  - `13px` / `18px`: Ajuda de campos, contadores de caracteres, notas explicativas
  - `14px` / `20px`: Texto base de formulários, células de tabelas, menus secundários
  - `15px` / `22px`: Corpo principal de leitura, descrições de serviços
  - `16px` / `24px`: Inputs de formulário (evita zoom no iOS), subtítulos destacados
  - `17px` / `22px`: Títulos de cards, valores médios
  - `20px` / `26px`: Subtítulos de seções (`h2`) com `letter-spacing: -0.3px`
  - `24px` / `30px`: Títulos de blocos principais com `letter-spacing: -0.4px`
  - `30px` / `36px`: Títulos de página desktop (`h1`) com `letter-spacing: -0.6px`
  - `32px` / `36px`: Números de impacto / KPIs de métricas

---

### 1.3 Raios de Borda (Border Radius)

- `rounded-sm`: `6px` / `8px` — Tags mínimas, badges internos
- `rounded-md`: `10px` / `12px` — Barras de gráfico, caixas de anexo, avatares
- `rounded-lg`: `14px` — Inputs de texto, textareas, selects, botões de ação média
- `rounded-xl`: `16px` — Botões principais (`height: 56px`), caixas de aviso, cards compactos
- `rounded-2xl`: `20px` / `22px` — Cards principais de conteúdo, modais, painéis
- `rounded-3xl`: `28px` / `32px` — Seções de destaque, painéis de confirmação
- `rounded-full`: `999px` — Chips, pills de status, botões circulares, barras de progresso

---

### 1.4 Sombras e Elevações

- **Sombra base (Cards e tabelas):** `0 1px 3px rgba(22, 24, 29, 0.04)`
- **Sombra média (Cards suspensos / hover):** `0 4px 14px rgba(22, 24, 29, 0.06)`
- **Sombra profunda (Modais e drop-downs):** `0 12px 32px rgba(22, 24, 29, 0.12)`
- **Backdrop modal:** `rgba(22, 24, 29, 0.45)`

---

### 1.5 Logo Oficial (SVG)

O símbolo do **Combina** é composto por dois círculos entrelaçados (um sólido terracota e outro com traço escuro), representando a união entre organizador e fornecedor:

```html
<svg width="30" height="22" viewBox="0 0 30 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Logo Combina">
  <circle cx="11" cy="11" r="9" fill="#D9381E"/>
  <circle cx="19" cy="11" r="8" fill="none" stroke="#16181D" stroke-width="2.5"/>
</svg>
```

Acompanhado pela tipografia `combina` em minúsculas, `font-weight: 800`, `letter-spacing: -0.5px`, cor `#16181D`.

---

### 1.6 Padrão de Ícones

- Estilo: Ícones baseados em traço linear (família Lucide / Feather).
- Parâmetros padrão:
  - `stroke-width`: `2px` (ou `1.8px` em ilustrações compactas, `2.5px` a `3px` em checkmarks de confirmação)
  - `stroke-linecap`: `round`
  - `stroke-linejoin`: `round`
  - `fill`: `none`
  - `stroke`: `currentColor`
- Touch targets: botões com ícones isolados possuem área mínima clicável de `44px x 44px`.

---

### 1.7 Espaçamentos e Grid

- **Grid base:** Múltiplos de `4px` / `8px` (`8px`, `12px`, `16px`, `20px`, `24px`, `28px`, `32px`, `40px`).
- **Mobile (PWA):** Viewport projetado para largura base de `390px` com `padding` lateral padrão de `16px` a `20px`.
- **Desktop:** Largura máxima de conteúdo em `1440px`, com container interno centralizado de até `1200px` e padding lateral de `32px`.

---

### 1.8 Configuração Tailwind CSS (`tailwind.config.ts`)

```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        combina: {
          primary: '#D9381E',
          'primary-hover': '#B02A13',
          'primary-dark': '#A82A14',
          'primary-light': '#FCEBE7',
          dark: '#16181D',
          'dark-surface': '#2C2F38',
          surface: '#FFFFFF',
          background: '#F4F5F7',
          'text-muted': '#5B6170',
          'text-subtle': '#3F4450',
          'border-light': '#ECEDF1',
          'border-base': '#E3E5EA',
          'border-focus': '#DADDE3',
          success: {
            text: '#17663F',
            bg: '#E6F4EC',
          },
          info: {
            text: '#1D4ED8',
            bg: '#E8EEFD',
          },
          warning: {
            text: '#8A4B00',
            bg: '#FFF1DB',
          },
          danger: {
            text: '#B42318',
            dark: '#8E1B12',
            bg: '#FDECEA',
          },
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        'sm': '6px',
        'md': '10px',
        'lg': '14px',
        'xl': '16px',
        '2xl': '20px',
        '3xl': '28px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(22, 24, 29, 0.04)',
        hover: '0 4px 14px rgba(22, 24, 29, 0.06)',
        dropdown: '0 12px 32px rgba(22, 24, 29, 0.12)',
      },
    },
  },
  plugins: [],
};

export default config;
```

---

### 1.9 Movimento guiado pela rolagem e "o encontro" (f7-07)

- **Assinatura visual:** os dois círculos do logo (disco terracota + anel grafite) são o elemento de palco do produto.
  Na página inicial pública eles deslizam um até o outro na carga (900 ms, `--ease-saida`) e o selo "Combinou." aparece
  na base. É o **único** movimento que não responde a uma ação do usuário; o resto da interface continua discreto.
- **Cenas de evento** (`features/inicio/cenas.tsx`): ilustrações próprias no idioma do logo (círculos, traço grafite,
  terracota, fundo `primary-light`). No casamento, as alianças são os dois círculos entrelaçados. Cores só por token,
  então o modo escuro sai sozinho.
- **Scroll-driven animations do CSS** (sem JS): história "Do pedido à festa" com celular preso ao lado trocando de tela
  por `view-timeline` (um por passo, `timeline-scope` no contêiner) e paralaxe leve da capa da loja (`animation-timeline: view()`).
  Regras: só `transform`/`opacity`; sempre dentro de `@supports (animation-timeline: view())` e
  `@media (prefers-reduced-motion: no-preference)`; sem suporte, tudo fica estático e completo (cada passo mostra a própria tela).
  Texto nunca é atenuado para indicar foco (contraste AA o tempo todo); o destaque é um anel no número do passo.
- **Armadilha:** um contêiner com `overflow: hidden` vira scroll container e prende a `view()` timeline. Para recortar
  sem quebrar a animação, use `overflow: clip`.
- **Títulos de seção de marketing:** 28/36 px no celular e 40/46 px no computador (`-1px` de tracking); h1 da página inicial 40/44 → 64/66 px.

---

## 2. Mapa Completo de Telas (86 Telas)

A tabela abaixo mapeia todas as 86 telas do protótipo (`canvas.json`) para suas rotas no Next.js, perfil de permissão necessário e endpoints correspondentes da API NestJS (existentes ou novos a criar).

### 2.1 Telas Mobile / PWA (48 Telas)

| Tela (`*.dc.html`) | Título no Protótipo | Rota Proposta (Next.js) | Perfil de Acesso | Endpoints da API |
|---|---|---|---|---|
| `Main.dc.html` | Boas-vindas | `/` | Público | Estático |
| `Entrar.dc.html` | Entrar | `/entrar` | Público | `POST /auth/login` |
| `CriarConta.dc.html` | Criar conta | `/criar-conta` | Público | `POST /auth/cadastro` |
| `RecuperarSenha.dc.html` | Recuperar senha | `/recuperar-senha` | Público | `POST /auth/recuperar-senha`, `POST /auth/redefinir-senha` |
| `Localizacao.dc.html` | Localização | `/localizacao` | Público / Usuário | `GET /cidades/busca` *(NOVO)* |
| `Inicio.dc.html` | Início | `/app/inicio` | Organizador | `GET /fornecedores`, `GET /eventos` |
| `Categoria.dc.html` | Categoria | `/app/categoria/[slug]` | Público / Organizador | `GET /fornecedores?categoria=...` |
| `Busca.dc.html` | Busca de fornecedores | `/app/busca` | Público / Organizador | `GET /fornecedores?q=...&cidade=...` |
| `Fornecedor.dc.html` | Loja do fornecedor | `/app/fornecedores/[id]` | Público / Organizador | `GET /fornecedores/:id`, `GET /fornecedores/:id/avaliacoes`, `GET /servicos` |
| `Favoritos.dc.html` | Favoritos | `/app/favoritos` | Organizador | `GET /favoritos`, `POST /favoritos`, `DELETE /favoritos/:id` *(NOVO)* |
| `MeusEventos.dc.html` | Meus eventos | `/app/eventos` | Organizador | `GET /eventos`, `GET /eventos/equipe` |
| `Evento1.dc.html` | Criar evento 1/5 · Identidade | `/app/eventos/novo/identidade` | Organizador | `POST /eventos` (com campos estendidos) |
| `CriarEvento.dc.html` | Criar evento 2/5 · Planejamento | `/app/eventos/novo/planejamento` | Organizador | `POST /eventos` |
| `Evento3.dc.html` | Criar evento 3/5 · Necessidades | `/app/eventos/novo/necessidades` | Organizador | `POST /eventos/:id/necessidades` *(NOVO)* |
| `Evento4.dc.html` | Criar evento 4/5 · Equipe | `/app/eventos/novo/equipe` | Organizador | `POST /eventos/:id/equipe/convites` |
| `Evento5.dc.html` | Criar evento 5/5 · Revisão | `/app/eventos/novo/revisao` | Organizador | `GET /eventos/:id`, `PATCH /eventos/:id` |
| `Dashboard.dc.html` | Dashboard do evento | `/app/eventos/[id]` | Organizador / Equipe | `GET /eventos/:id`, `GET /eventos/:id/orcamento`, `GET /eventos/:id/tarefas` |
| `Orcamento.dc.html` | Orçamento e pagamentos | `/app/eventos/[id]/orcamento` | Organizador / Financeiro | `GET /eventos/:id/orcamento`, `PUT /eventos/:id/orcamento`, `GET/POST /eventos/:id/gastos` |
| `Tarefas.dc.html` | Tarefas e equipe | `/app/eventos/[id]/tarefas` | Organizador / Equipe | `GET/POST/PATCH/DELETE /eventos/:id/tarefas`, `GET/POST /eventos/:id/equipe` |
| `Solicitar.dc.html` | Pedir proposta | `/app/fornecedores/[id]/solicitar` | Organizador | `POST /solicitacoes` (campos estendidos: faixa orçamento e anexo) |
| `Pedidos.dc.html` | Propostas | `/app/pedidos` | Organizador | `GET /solicitacoes/enviadas` |
| `PropostaDetalhe.dc.html` | Detalhe da proposta | `/app/pedidos/[id]/proposta` | Organizador | `GET /solicitacoes/:id/propostas` |
| `Propostas.dc.html` | Comparar propostas | `/app/pedidos/[id]/comparar` | Organizador | `GET /solicitacoes/:id/comparar` *(NOVO)* |
| `Pagamento.dc.html` | Pagar o sinal | `/app/pedidos/[id]/pagar-sinal` | Organizador | `POST /propostas/:id/pagar-sinal` *(NOVO)* |
| `Contratado.dc.html` | Contratação confirmada | `/app/contratacoes/[id]/confirmada` | Organizador | `GET /contratacoes/:id` |
| `Mensagens.dc.html` | Mensagens | `/app/mensagens` | Organizador / Fornecedor | `GET /solicitacoes/enviadas`, `GET /solicitacoes/recebidas` |
| `Conversa.dc.html` | Conversa | `/app/mensagens/[id]` | Organizador / Fornecedor | `GET /solicitacoes/:id/mensagens`, `POST /solicitacoes/:id/mensagens`, `POST /solicitacoes/:id/mensagens/lidas` |
| `AlterarData.dc.html` | Mudar a data | `/app/eventos/[id]/alterar-data` | Organizador | `POST /eventos/:id/solicitar-alteracao-data`, `POST /eventos/:id/confirmar-alteracao-data` *(NOVO)* |
| `CancelarServico.dc.html` | Cancelar serviço | `/app/contratacoes/[id]/cancelar` | Organizador | `POST /contratacoes/:id/cancelar` |
| `Cancelamento.dc.html` | Fornecedor cancelou | `/app/contratacoes/[id]/fornecedor-cancelou` | Organizador | `GET /contratacoes/:id`, `POST /contratacoes/:id/pedir-substitutos` *(NOVO)* |
| `Ocorrencia.dc.html` | Abrir ocorrência | `/app/contratacoes/[id]/ocorrencia` | Organizador / Fornecedor | `POST /contratacoes/:id/ocorrencias` *(NOVO)* |
| `AcompanharOcorrencia.dc.html`| Acompanhar ocorrência | `/app/ocorrencias/[id]` | Organizador / Fornecedor | `GET /ocorrencias/:id`, `POST /ocorrencias/:id/evidencias` *(NOVO)* |
| `Avaliar.dc.html` | Avaliar fornecedor | `/app/contratacoes/[id]/avaliar` | Organizador / Fornecedor | `POST /contratacoes/:id/avaliacoes` (5 critérios + double blind) |
| `Notificacoes.dc.html` | Notificações | `/app/notificacoes` | Usuário autenticado | `GET /notificacoes`, `POST /notificacoes/lidas`, `POST /notificacoes/:id/lida` |
| `Conta.dc.html` | Conta e perfil | `/app/conta` | Usuário autenticado | `GET /auth/me`, `POST /conta/exportar-dados`, `POST /conta/excluir` *(NOVO)* |
| `Denunciar.dc.html` | Denunciar | `/app/denunciar` | Usuário autenticado | `POST /denuncias`, `GET /denuncias/minhas` |
| `Estados.dc.html` | Estados da interface | `/design/estados` | Público / Testes | Componentes de UI (loading, empty, error, offline) |
| `InstalarApp.dc.html` | Instalar o app (PWA) | `/instalar` | Público / Mobile | Client-side PWA prompt |
| `FornecedorPainel.dc.html` | Painel do fornecedor | `/fornecedor/painel` | Fornecedor | `GET /fornecedores/meu-perfil`, `GET /solicitacoes/recebidas`, `GET /contratacoes` |
| `SolicitacaoRecebida.dc.html` | Pedido recebido e proposta | `/fornecedor/pedidos/[id]` | Fornecedor | `GET /solicitacoes/:id`, `POST /solicitacoes/:id/propostas`, `POST /solicitacoes/:id/recusar` |
| `Agenda.dc.html` | Agenda | `/fornecedor/agenda` | Fornecedor | `GET /fornecedores/agenda`, `POST /fornecedores/bloquear-datas`, `POST /fornecedores/toggle-disponivel-hoje` *(NOVO)* |
| `MinhaLoja.dc.html` | Minha loja | `/fornecedor/loja` | Fornecedor | `GET /fornecedores/meu-perfil`, `PUT /fornecedores/meu-perfil`, `GET /servicos/meus` |
| `Portfolio.dc.html` | Portfólio | `/fornecedor/portfolio` | Fornecedor | `GET /fornecedores/portfolio`, `POST /fornecedores/portfolio`, `DELETE /fornecedores/portfolio/:id` *(NOVO)* |
| `Servicos.dc.html` | Serviços e pacotes | `/fornecedor/servicos` | Fornecedor | `GET /servicos/meus`, `POST /servicos`, `PATCH /servicos/:id`, `DELETE /servicos/:id` |
| `Financeiro.dc.html` | Financeiro | `/fornecedor/financeiro` | Fornecedor | `GET /fornecedores/financeiro` *(NOVO)* |
| `AvaliacoesRecebidas.dc.html` | Avaliações recebidas | `/fornecedor/avaliacoes` | Fornecedor | `GET /fornecedores/:id/avaliacoes` |
| `Metricas.dc.html` | Métricas | `/fornecedor/metricas` | Fornecedor | `GET /fornecedores/metricas` *(NOVO)* |
| `Verificacao.dc.html` | Selo Verificado | `/fornecedor/verificacao` | Fornecedor | `GET /fornecedores/verificacao`, `POST /fornecedores/verificacao/etapa` *(NOVO)* |

---

### 2.2 Telas Desktop / Computador (38 Telas)

| Tela (`Web*.dc.html`) | Título no Protótipo | Rota Proposta (Next.js) | Perfil de Acesso | Endpoints da API |
|---|---|---|---|---|
| `WebBoasVindas.dc.html` | Boas-vindas (pública) | `/` | Público | Estático / Landing page |
| `WebAcesso.dc.html` | Entrar e criar conta | `/acesso` (`/entrar` e `/criar-conta`) | Público | `POST /auth/login`, `POST /auth/cadastro` |
| `WebLocalizacao.dc.html` | Localização | `/localizacao` (modal) | Público / Usuário | `GET /cidades/busca` *(NOVO)* |
| `WebInicio.dc.html` | Início | `/app/inicio` | Organizador | `GET /fornecedores`, `GET /eventos` |
| `WebBusca.dc.html` | Busca e categoria | `/app/busca` | Público / Organizador | `GET /fornecedores?q=...&cidade=...` |
| `WebFornecedor.dc.html` | Loja do fornecedor | `/app/fornecedores/[id]` | Público / Organizador | `GET /fornecedores/:id`, `GET /fornecedores/:id/avaliacoes`, `GET /servicos` |
| `WebFavoritos.dc.html` | Favoritos | `/app/favoritos` | Organizador | `GET /favoritos`, `POST /favoritos`, `DELETE /favoritos/:id` *(NOVO)* |
| `WebMeusEventos.dc.html` | Meus eventos | `/app/eventos` | Organizador | `GET /eventos`, `GET /eventos/equipe` |
| `WebCriarEvento.dc.html` | Criar evento (5 etapas) | `/app/eventos/novo` | Organizador | `POST /eventos`, `POST /eventos/:id/equipe/convites` |
| `WebDashboard.dc.html` | Dashboard do evento | `/app/eventos/[id]` | Organizador / Equipe | `GET /eventos/:id`, `GET /eventos/:id/orcamento`, `GET /eventos/:id/tarefas` |
| `WebOrcamento.dc.html` | Orçamento e pagamentos | `/app/eventos/[id]/orcamento` | Organizador / Financeiro | `GET /eventos/:id/orcamento`, `PUT /eventos/:id/orcamento`, `GET/POST /eventos/:id/gastos` |
| `WebTarefas.dc.html` | Tarefas e equipe | `/app/eventos/[id]/tarefas` | Organizador / Equipe | `GET/POST/PATCH/DELETE /eventos/:id/tarefas`, `GET/POST /eventos/:id/equipe` |
| `WebSolicitar.dc.html` | Pedir proposta | `/app/fornecedores/[id]/solicitar` | Organizador | `POST /solicitacoes` |
| `WebPedidos.dc.html` | Propostas e detalhe | `/app/pedidos` | Organizador | `GET /solicitacoes/enviadas`, `GET /solicitacoes/:id/propostas` |
| `WebComparar.dc.html` | Comparar propostas | `/app/pedidos/[id]/comparar` | Organizador | `GET /solicitacoes/:id/comparar` *(NOVO)* |
| `WebPagamento.dc.html` | Pagamento e confirmação | `/app/pedidos/[id]/pagar-sinal` | Organizador | `POST /propostas/:id/pagar-sinal` *(NOVO)* |
| `WebMensagens.dc.html` | Mensagens | `/app/mensagens` | Organizador / Fornecedor | `GET /solicitacoes/enviadas`, `GET /solicitacoes/recebidas`, `GET/POST /solicitacoes/:id/mensagens` |
| `WebAlterarData.dc.html` | Mudar a data | `/app/eventos/[id]/alterar-data` | Organizador | `POST /eventos/:id/solicitar-alteracao-data`, `POST /eventos/:id/confirmar-alteracao-data` *(NOVO)* |
| `WebCancelarServico.dc.html` | Cancelar serviço | `/app/contratacoes/[id]/cancelar` | Organizador | `POST /contratacoes/:id/cancelar` |
| `WebFornecedorCancelou.dc.html` | Fornecedor cancelou | `/app/contratacoes/[id]/fornecedor-cancelou` | Organizador | `GET /contratacoes/:id`, `POST /contratacoes/:id/pedir-substitutos` *(NOVO)* |
| `WebOcorrencias.dc.html` | Ocorrências | `/app/ocorrencias` | Organizador / Fornecedor | `POST /contratacoes/:id/ocorrencias`, `GET /ocorrencias/:id` *(NOVO)* |
| `WebAvaliar.dc.html` | Avaliar fornecedor | `/app/contratacoes/[id]/avaliar` | Organizador / Fornecedor | `POST /contratacoes/:id/avaliacoes` (5 critérios + double blind) |
| `WebNotificacoes.dc.html` | Notificações | `/app/notificacoes` | Usuário autenticado | `GET /notificacoes`, `POST /notificacoes/lidas`, `POST /notificacoes/:id/lida` |
| `WebConta.dc.html` | Conta e configurações | `/app/conta` | Usuário autenticado | `GET /auth/me`, `PUT /auth/me`, `POST /conta/exportar-dados`, `POST /conta/excluir` *(NOVO)* |
| `WebDenunciar.dc.html` | Denunciar | `/app/denunciar` | Usuário autenticado | `POST /denuncias`, `GET /denuncias/minhas` |
| `WebEstados.dc.html` | Estados da interface e PWA | `/design/estados` | Público / Testes | Componentes UI e guia PWA |
| `WebPainelFornecedor.dc.html` | Painel do fornecedor | `/fornecedor/painel` | Fornecedor | `GET /fornecedores/meu-perfil`, `GET /solicitacoes/recebidas`, `GET /contratacoes` |
| `WebSolicitacaoRecebida.dc.html`| Pedido recebido e proposta | `/fornecedor/pedidos/[id]` | Fornecedor | `GET /solicitacoes/:id`, `POST /solicitacoes/:id/propostas`, `POST /solicitacoes/:id/recusar` |
| `WebAgenda.dc.html` | Agenda | `/fornecedor/agenda` | Fornecedor | `GET /fornecedores/agenda`, `POST /fornecedores/bloquear-datas` *(NOVO)* |
| `WebMinhaLoja.dc.html` | Minha loja, portfólio e serviços| `/fornecedor/loja` | Fornecedor | `GET /fornecedores/meu-perfil`, `PUT /fornecedores/meu-perfil`, `GET /servicos/meus`, `GET /fornecedores/portfolio` *(NOVO)* |
| `WebFinanceiro.dc.html` | Financeiro | `/fornecedor/financeiro` | Fornecedor | `GET /fornecedores/financeiro` *(NOVO)* |
| `WebAvaliacoesRecebidas.dc.html`| Avaliações recebidas | `/fornecedor/avaliacoes` | Fornecedor | `GET /fornecedores/:id/avaliacoes` |
| `WebMetricas.dc.html` | Métricas | `/fornecedor/metricas` | Fornecedor | `GET /fornecedores/metricas` *(NOVO)* |
| `WebVerificacao.dc.html` | Selo Verificado | `/fornecedor/verificacao` | Fornecedor | `GET /fornecedores/verificacao`, `POST /fornecedores/verificacao/etapa` *(NOVO)* |
| `WebAdmin.dc.html` | Admin · Visão geral | `/admin` | Administrador | `GET /admin/resumo`, `GET /admin/denuncias` |
| `WebAdminFila.dc.html` | Admin · Fila de moderação | `/admin/fila` | Administrador | `GET /admin/fila`, `POST /admin/fila/:id/decidir` *(NOVO)* |
| `WebAdminUsuarios.dc.html` | Admin · Usuários e fornecedores | `/admin/usuarios` | Administrador | `GET /admin/usuarios`, `GET /admin/fornecedores` |
| `WebAdminAuditoria.dc.html` | Admin · Auditoria | `/admin/auditoria` | Administrador | `GET /admin/auditoria` |
