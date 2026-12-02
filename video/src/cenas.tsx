import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import {
  Celular,
  ColunaTexto,
  Etiqueta,
  Fundo,
  Logo,
  Navegador,
  SeloNota,
  Surge,
  Texto,
  Titulo,
  ZoomLeve,
} from "./componentes";
import { cor, fonteTexto, fonteTitulo, progresso, tela } from "./tema";

/** Duração de cada cena, em quadros (30 fps). Uma cena por bloco do roteiro. */
export const DURACAO = {
  abertura: 360,
  inicio: 420,
  orcamento: 480,
  fornecedor: 420,
  contratar: 420,
  agora: 600,
  galera: 480,
  reputacao: 540,
  final: 480,
} as const;

const Destaque: React.FC<{ children: React.ReactNode; c?: string }> = ({ children, c = cor.festa }) => (
  <span style={{ color: c }}>{children}</span>
);

const Cartao: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      background: cor.branco,
      borderRadius: 28,
      padding: "26px 32px",
      boxShadow: "0 24px 60px rgba(34,22,58,0.16)",
      border: "1px solid rgba(34,22,58,0.08)",
      fontFamily: fonteTexto,
      fontSize: 34,
      color: cor.tinta,
      ...style,
    }}
  >
    {children}
  </div>
);

// 1. Abertura — visitante
export const CenaAbertura: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Fundo>
      <ColunaTexto>
        <Surge de={0}>
          <Logo tamanho={58} />
        </Surge>
        <Surge de={12}>
          <Titulo tamanho={104}>
            Seu evento inteiro, <Destaque>combinado</Destaque> em um só lugar.
          </Titulo>
        </Surge>
        <Surge de={40}>
          <Texto>Achar fornecedor, comparar, contratar e, quando a vontade é pra já, pedir pelo Agora.</Texto>
        </Surge>
      </ColunaTexto>
      <Surge de={20} dx={160} dy={0} style={{ position: "absolute", left: 960, top: 190 }}>
        <Navegador
          src={tela("publico-home-1280-claro")}
          largura={860}
          alturaTela={640}
          deslocamento={interpolate(frame, [90, 340], [0, 900], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })}
        />
      </Surge>
    </Fundo>
  );
};

// 2. Entrar e o novo Início — organizadora
export const CenaInicio: React.FC = () => {
  const frame = useCurrentFrame();
  const pulo = progresso(frame, 150, 20);
  return (
    <Fundo>
      <ColunaTexto largura={740}>
        <Surge de={0}>
          <Etiqueta texto="Organizadora" />
        </Surge>
        <Surge de={8}>
          <Titulo>Tudo do seu evento num lugar só.</Titulo>
        </Surge>
        <Surge de={30}>
          <Texto>Início, Agora, Eventos, Pedidos e Conversas — no computador e no celular.</Texto>
        </Surge>
        <Surge de={160}>
          <Cartao style={{ fontSize: 38, fontWeight: 600 }}>
            Igual aos apps de corrida: aqui todo mundo tem nota. <Destaque>O cliente também.</Destaque>
          </Cartao>
        </Surge>
      </ColunaTexto>
      <Surge de={14} dx={160} dy={0} style={{ position: "absolute", left: 930, top: 170 }}>
        <ZoomLeve duracao={DURACAO.inicio}>
          <Navegador src={tela("inicio-1280-claro")} largura={840} alturaTela={560} />
        </ZoomLeve>
      </Surge>
      <Surge de={50} dy={120} style={{ position: "absolute", left: 1470, top: 290 }}>
        <Celular src={tela("inicio-375-claro")} largura={300} alturaTela={640} />
      </Surge>
      <div
        style={{
          position: "absolute",
          left: 1320,
          top: 200,
          opacity: pulo,
          scale: String(interpolate(pulo, [0, 1], [0.6, 1])),
        }}
      >
        <SeloNota nota="4,9" rotulo="Marina" tamanho={50} />
      </div>
    </Fundo>
  );
};

// 3. Encontrar fornecedor e pedir orçamento
export const CenaOrcamento: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Fundo>
      <ColunaTexto largura={760}>
        <Surge de={0}>
          <Etiqueta texto="Busca e orçamento" />
        </Surge>
        <Surge de={8}>
          <Titulo>Achou, comparou, pediu orçamento.</Titulo>
        </Surge>
        <Surge de={30} ate={230}>
          <Texto>Loja com nota, selos Verificado e Responde rápido, pacotes e datas livres.</Texto>
        </Surge>
        <Surge de={250} style={{ marginTop: -150 }}>
          <Texto>
            <b>Combos:</b> buffet + decoração + foto de lojas parceiras, num pedido só.
          </Texto>
        </Surge>
      </ColunaTexto>
      <Surge de={14} dx={160} dy={0} style={{ position: "absolute", left: 960, top: 200 }}>
        <Navegador
          src={tela("publico-loja-1280-claro")}
          largura={860}
          alturaTela={600}
          deslocamento={interpolate(frame, [80, 420], [0, 1100], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })}
        />
      </Surge>
      <Surge de={60} dy={120} style={{ position: "absolute", left: 1540, top: 320 }}>
        <Celular src={tela("busca-375-claro")} largura={280} alturaTela={600} />
      </Surge>
    </Fundo>
  );
};

// 4. O fornecedor responde e vê a nota do cliente
export const CenaFornecedor: React.FC = () => {
  const frame = useCurrentFrame();
  const pulo = progresso(frame, 120, 20);
  return (
    <Fundo>
      <ColunaTexto largura={760}>
        <Surge de={0}>
          <Etiqueta texto="Fornecedor" destaque={cor.mare} />
        </Surge>
        <Surge de={8}>
          <Titulo>
            O fornecedor sabe com quem está <Destaque c={cor.mare}>falando</Destaque>.
          </Titulo>
        </Surge>
        <Surge de={30}>
          <Texto>Cada pedido mostra a nota do cliente — ou “Novo” para quem ainda não foi avaliado.</Texto>
        </Surge>
      </ColunaTexto>
      <Surge de={14} dx={160} dy={0} style={{ position: "absolute", left: 940, top: 180 }}>
        <ZoomLeve duracao={DURACAO.fornecedor}>
          <Navegador src={tela("solicitacoes-1280-claro")} largura={860} alturaTela={600} />
        </ZoomLeve>
      </Surge>
      <Surge de={50} dy={120} style={{ position: "absolute", left: 1500, top: 290 }}>
        <Celular
          src={tela("solicitacao-detalhe-375-claro")}
          largura={300}
          alturaTela={640}
          deslocamento={interpolate(frame, [90, 200], [0, 170], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })}
        />
      </Surge>
      <div
        style={{
          position: "absolute",
          left: 1080,
          top: 840,
          display: "flex",
          gap: 24,
          opacity: pulo,
          scale: String(interpolate(pulo, [0, 1], [0.6, 1])),
        }}
      >
        <SeloNota nota="4,8" rotulo="cliente" tamanho={46} />
        <SeloNota nota="Novo" tamanho={46} fundo="#FFF4D6" />
      </div>
    </Fundo>
  );
};

// 5. Comparar, contratar e conversar
export const CenaContratar: React.FC = () => {
  const passos = ["Comparar propostas", "Aceitar", "Pagar o sinal (simulado)", "Contrato com aceite dos dois"];
  return (
    <Fundo>
      <ColunaTexto largura={760}>
        <Surge de={0}>
          <Etiqueta texto="Contratação" />
        </Surge>
        <Surge de={8}>
          <Titulo>Comparar, contratar e conversar.</Titulo>
        </Surge>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {passos.map((p, i) => (
            <Surge key={p} de={40 + i * 22} dx={-40} dy={0}>
              <Texto tamanho={40}>
                <span style={{ color: cor.festa, fontWeight: 700, marginRight: 16 }}>{i + 1}</span>
                {p}
              </Texto>
            </Surge>
          ))}
        </div>
        <Surge de={160}>
          <Texto tamanho={38}>Mensagem de um lado aparece no outro na hora.</Texto>
        </Surge>
      </ColunaTexto>
      <Surge de={14} dx={160} dy={0} style={{ position: "absolute", left: 960, top: 180 }}>
        <ZoomLeve duracao={DURACAO.contratar}>
          <Navegador src={tela("contratacoes-1280-claro")} largura={840} alturaTela={580} />
        </ZoomLeve>
      </Surge>
      <Surge de={130} dy={120} style={{ position: "absolute", left: 1520, top: 300 }}>
        <Celular src={tela("conversas-375-claro")} largura={290} alturaTela={620} />
      </Surge>
    </Fundo>
  );
};

// 6. Combina Agora
export const CenaAgora: React.FC = () => {
  const frame = useCurrentFrame();
  const pedido = "pizza e cerveja pra 8, aqui em casa, em 1 hora";
  const letras = Math.floor(
    interpolate(frame, [60, 170], [0, pedido.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const etapas = ["Aguardando", "Aceito", "A caminho", "Concluído"];
  return (
    <Fundo>
      <ColunaTexto largura={800}>
        <Surge de={0}>
          <Etiqueta texto="Combina Agora" />
        </Surge>
        <Surge de={8}>
          <Titulo tamanho={130}>
            Pra <Destaque>agora.</Destaque>
          </Titulo>
        </Surge>
        <Surge de={40}>
          <Cartao style={{ border: `3px solid ${cor.festa}`, fontSize: 36 }}>
            <div style={{ fontSize: 26, opacity: 0.6, marginBottom: 8 }}>O que você quer agora?</div>
            “{pedido.slice(0, letras)}
            <span style={{ opacity: frame % 30 < 15 ? 1 : 0, color: cor.festa }}>|</span>”
          </Cartao>
        </Surge>
        <Surge de={190}>
          <Texto tamanho={38}>Combo pronto, cardápio de hoje e pedido acompanhado ao vivo:</Texto>
        </Surge>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {etapas.map((e, i) => {
            const p = progresso(frame, 250 + i * 40, 18);
            const ativa = p > 0.5;
            return (
              <div
                key={e}
                style={{
                  opacity: 0.35 + p * 0.65,
                  padding: "12px 24px",
                  borderRadius: 999,
                  fontSize: 30,
                  fontWeight: 700,
                  fontFamily: fonteTexto,
                  background: ativa ? (i === 3 ? cor.mare : cor.festa) : "rgba(34,22,58,0.08)",
                  color: ativa ? cor.branco : cor.tinta,
                }}
              >
                {e}
              </div>
            );
          })}
        </div>
        <Surge de={420}>
          <Texto tamanho={38}>
            Do “tô com vontade” ao pedido em segundos. <b>A avaliação leva 10.</b>
          </Texto>
        </Surge>
      </ColunaTexto>
      <Surge de={14} dy={140} style={{ position: "absolute", left: 1070, top: 170 }}>
        <Celular src={tela("agora-375-claro")} largura={330} alturaTela={714} />
      </Surge>
      <Surge de={200} dy={140} style={{ position: "absolute", left: 1460, top: 210 }}>
        <div style={{ textAlign: "center", fontSize: 28, fontWeight: 700, color: cor.mare, marginTop: -50, marginBottom: 12 }}>
          Do lado da loja
        </div>
        <Celular src={tela("agora-loja-375-claro")} largura={330} alturaTela={714} />
      </Surge>
    </Fundo>
  );
};

// 7. Link da Galera
export const CenaGalera: React.FC = () => {
  const frame = useCurrentFrame();
  const votos = [
    { nome: "Pizzaria da Praça", v: 5 },
    { nome: "Bar do Centro", v: 3 },
  ];
  return (
    <Fundo>
      <ColunaTexto largura={760}>
        <Surge de={0}>
          <Etiqueta texto="Combina Agora" />
        </Surge>
        <Surge de={8}>
          <Titulo tamanho={110}>
            Link da <Destaque>Galera</Destaque>.
          </Titulo>
        </Surge>
        <Surge de={30}>
          <Texto>Manda o link, a galera vota sem cadastro e a conta já sai dividida.</Texto>
        </Surge>
      </ColunaTexto>
      <Surge de={20} dy={140} style={{ position: "absolute", left: 960, top: 170 }}>
        <Celular src={tela("publico-agora-convite-375-claro")} largura={330} alturaTela={714} />
      </Surge>
      <div style={{ position: "absolute", left: 1400, top: 220, width: 420, display: "flex", flexDirection: "column", gap: 30 }}>
        <Surge de={90} dx={80} dy={0}>
          <Cartao>
            <div style={{ fontFamily: fonteTitulo, fontWeight: 800, fontSize: 36, marginBottom: 16 }}>Votação</div>
            {votos.map((o) => {
              const p = progresso(frame, 120, 60);
              return (
                <div key={o.nome} style={{ marginBottom: 14, fontSize: 28 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{o.nome}</span>
                    <b>{Math.round(o.v * p)}</b>
                  </div>
                  <div style={{ height: 14, borderRadius: 7, background: "rgba(34,22,58,0.08)", marginTop: 6 }}>
                    <div
                      style={{
                        height: 14,
                        borderRadius: 7,
                        width: `${(o.v / 8) * 100 * p}%`,
                        background: cor.festa,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </Cartao>
        </Surge>
        <Surge de={220} dx={80} dy={0}>
          <Cartao>
            <div style={{ fontFamily: fonteTitulo, fontWeight: 800, fontSize: 36, marginBottom: 10 }}>
              Divisão da conta
            </div>
            <div style={{ fontSize: 30 }}>8 pessoas</div>
            <div style={{ fontFamily: fonteTitulo, fontWeight: 800, fontSize: 52, color: cor.mare }}>
              R$ 39,00 <span style={{ fontSize: 28, fontFamily: fonteTexto, fontWeight: 600 }}>cada</span>
            </div>
          </Cartao>
        </Surge>
        <Surge de={320} dx={80} dy={0}>
          <Cartao style={{ fontSize: 28 }}>Calculadora de quantidades e resumo para reembolso do happy hour.</Cartao>
        </Surge>
      </div>
    </Fundo>
  );
};

// 8. Reputação nos dois sentidos
export const CenaReputacao: React.FC = () => {
  const frame = useCurrentFrame();
  const pulo = progresso(frame, 70, 22);
  const seta = progresso(frame, 110, 30);
  return (
    <Fundo>
      <ColunaTexto largura={760}>
        <Surge de={0}>
          <Etiqueta texto="Reputação" />
        </Surge>
        <Surge de={8}>
          <Titulo>
            Reputação nos <Destaque>dois sentidos</Destaque>.
          </Titulo>
        </Surge>
        <Surge de={30}>
          <Texto>Quem contrata avalia o fornecedor. O fornecedor avalia o cliente.</Texto>
        </Surge>
        <Surge de={200}>
          <Texto tamanho={34}>A nota fica oculta até os dois avaliarem, ou por 14 dias.</Texto>
        </Surge>
      </ColunaTexto>
      <Surge de={14} dx={160} dy={0} style={{ position: "absolute", left: 960, top: 300 }}>
        <ZoomLeve duracao={DURACAO.reputacao}>
          <Navegador
            src={tela("avaliacoes-1280-claro")}
            largura={860}
            alturaTela={560}
            deslocamento={interpolate(frame, [260, 420], [0, 260], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })}
          />
        </ZoomLeve>
      </Surge>
      <div
        style={{
          position: "absolute",
          left: 960,
          top: 130,
          width: 860,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          opacity: pulo,
          scale: String(interpolate(pulo, [0, 1], [0.7, 1])),
        }}
      >
        <SeloNota nota="5,0" rotulo="fornecedor" tamanho={52} />
        <div
          style={{
            fontFamily: fonteTitulo,
            fontWeight: 800,
            fontSize: 70,
            color: cor.festa,
            opacity: seta,
          }}
        >
          ⇄
        </div>
        <SeloNota nota="4,9" rotulo="cliente" tamanho={52} />
      </div>
    </Fundo>
  );
};

// 9. Bastidores e encerramento
export const CenaFinal: React.FC = () => {
  const frame = useCurrentFrame();
  const fim = progresso(frame, 300, 30);
  const itens = [
    "No ar de graça: Firebase App Hosting + Neon, custo zero",
    "Next.js + NestJS + PostgreSQL",
    "Testes de ponta a ponta no CI",
    "Desenvolvido com agentes orquestrados",
  ];
  return (
    <Fundo escuro>
      <AbsoluteFill style={{ opacity: 1 - fim }}>
        <ColunaTexto largura={1680}>
          <Surge de={0}>
            <Titulo claro tamanho={120}>
              Do orçamento ao <Destaque c={cor.serpentina}>dia da festa</Destaque>.
            </Titulo>
          </Surge>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginTop: 30 }}>
            {itens.map((t, i) => (
              <Surge key={t} de={60 + i * 25} style={{ height: "100%" }}>
                <div
                  style={{
                    height: "100%",
                    boxSizing: "border-box",
                    padding: "26px 32px",
                    borderRadius: 24,
                    border: `2px dashed rgba(246,243,250,0.35)`,
                    fontSize: 38,
                    color: cor.papel,
                    fontFamily: fonteTexto,
                    fontWeight: 600,
                  }}
                >
                  <span style={{ color: cor.serpentina, marginRight: 14 }}>●</span>
                  {t}
                </div>
              </Surge>
            ))}
          </div>
        </ColunaTexto>
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          opacity: fim,
          scale: String(interpolate(fim, [0, 1], [0.94, 1])),
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 40,
        }}
      >
        <Logo tamanho={120} claro />
        <div style={{ fontFamily: fonteTitulo, fontWeight: 700, fontSize: 64, color: cor.papel }}>
          Seu evento, <span style={{ color: cor.festa }}>combinado</span>.
        </div>
      </AbsoluteFill>
    </Fundo>
  );
};
