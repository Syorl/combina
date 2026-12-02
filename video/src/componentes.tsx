import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { cor, fonteTexto, fonteTitulo, progresso } from "./tema";

/** Fundo de papel com confetes discretos. */
export const Fundo: React.FC<{ escuro?: boolean; children?: React.ReactNode }> = ({
  escuro = false,
  children,
}) => {
  const frame = useCurrentFrame();
  const confetes = [
    { x: 80, y: 90, r: 18, c: cor.serpentina },
    { x: 1780, y: 120, r: 26, c: cor.festa },
    { x: 1640, y: 980, r: 14, c: cor.mare },
    { x: 140, y: 960, r: 22, c: cor.festa },
    { x: 880, y: 60, r: 10, c: cor.mare },
    { x: 980, y: 1010, r: 12, c: cor.serpentina },
  ];
  return (
    <AbsoluteFill
      style={{
        backgroundColor: escuro ? cor.tinta : cor.papel,
        fontFamily: fonteTexto,
        color: escuro ? cor.papel : cor.tinta,
      }}
    >
      {confetes.map((c, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: c.x,
            top: c.y + Math.sin((frame + i * 40) / 45) * 10,
            width: c.r * 2,
            height: c.r * 2,
            borderRadius: "50%",
            border: `5px solid ${c.c}`,
            opacity: 0.45,
          }}
        />
      ))}
      {children}
    </AbsoluteFill>
  );
};

/** Entrada suave: desliza e aparece a partir do quadro `de`. */
export const Surge: React.FC<{
  de?: number;
  dx?: number;
  dy?: number;
  ate?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ de = 0, dx = 0, dy = 40, ate, style, children }) => {
  const frame = useCurrentFrame();
  const p = progresso(frame, de, 26);
  const saida = ate === undefined ? 1 : 1 - progresso(frame, ate, 16);
  return (
    <div
      style={{
        opacity: p * saida,
        translate: `${(1 - p) * dx}px ${(1 - p) * dy}px`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Logo do Combina: um círculo cheio e um anel. */
export const Logo: React.FC<{ tamanho?: number; claro?: boolean }> = ({
  tamanho = 64,
  claro = false,
}) => (
  <div style={{ display: "flex", alignItems: "center", gap: tamanho * 0.3 }}>
    <div style={{ position: "relative", width: tamanho * 1.5, height: tamanho }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          width: tamanho,
          height: tamanho,
          borderRadius: "50%",
          background: cor.festa,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: tamanho * 0.5,
          width: tamanho,
          height: tamanho,
          borderRadius: "50%",
          border: `${tamanho * 0.16}px solid ${claro ? cor.papel : cor.tinta}`,
          boxSizing: "border-box",
        }}
      />
    </div>
    <span
      style={{
        fontFamily: fonteTitulo,
        fontWeight: 700,
        fontSize: tamanho * 1.1,
        letterSpacing: "-0.02em",
        color: claro ? cor.papel : cor.tinta,
      }}
    >
      combina
    </span>
  </div>
);

/** Etiqueta pequena em cima do título, no formato de ingresso. */
export const Etiqueta: React.FC<{ texto: string; destaque?: string }> = ({
  texto,
  destaque = cor.festa,
}) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 14,
      padding: "10px 26px",
      borderRadius: 999,
      background: destaque,
      color: cor.branco,
      fontFamily: fonteTexto,
      fontWeight: 700,
      fontSize: 30,
      letterSpacing: "0.02em",
    }}
  >
    <span
      style={{ width: 12, height: 12, borderRadius: "50%", background: cor.serpentina }}
    />
    {texto}
  </div>
);

export const Titulo: React.FC<{ children: React.ReactNode; tamanho?: number; claro?: boolean }> = ({
  children,
  tamanho = 100,
  claro = false,
}) => (
  <div
    style={{
      fontFamily: fonteTitulo,
      fontWeight: 800,
      fontSize: tamanho,
      lineHeight: 1.02,
      letterSpacing: "-0.03em",
      color: claro ? cor.papel : cor.tinta,
    }}
  >
    {children}
  </div>
);

export const Texto: React.FC<{ children: React.ReactNode; claro?: boolean; tamanho?: number }> = ({
  children,
  claro = false,
  tamanho = 44,
}) => (
  <div
    style={{
      fontFamily: fonteTexto,
      fontSize: tamanho,
      lineHeight: 1.3,
      color: claro ? cor.papel : cor.tinta,
      opacity: 0.9,
    }}
  >
    {children}
  </div>
);

/** Coluna de texto da esquerda, presente em quase todas as cenas. */
export const ColunaTexto: React.FC<{ children: React.ReactNode; largura?: number }> = ({
  children,
  largura = 780,
}) => (
  <div
    style={{
      position: "absolute",
      left: 120,
      top: 0,
      bottom: 0,
      width: largura,
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      gap: 34,
    }}
  >
    {children}
  </div>
);

/** Selo de nota, igual ao do avatar no app. */
export const SeloNota: React.FC<{
  nota: string;
  rotulo?: string;
  tamanho?: number;
  fundo?: string;
}> = ({ nota, rotulo, tamanho = 40, fundo = cor.branco }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: tamanho * 0.35,
      padding: `${tamanho * 0.3}px ${tamanho * 0.6}px`,
      borderRadius: 999,
      background: fundo,
      boxShadow: "0 18px 40px rgba(34,22,58,0.22)",
      border: `3px solid ${cor.serpentina}`,
      fontFamily: fonteTitulo,
      fontWeight: 800,
      fontSize: tamanho,
      color: cor.tinta,
      whiteSpace: "nowrap",
    }}
  >
    <span style={{ color: cor.serpentina, fontSize: tamanho * 1.1 }}>★</span>
    {nota}
    {rotulo ? (
      <span
        style={{
          fontFamily: fonteTexto,
          fontWeight: 600,
          fontSize: tamanho * 0.6,
          opacity: 0.75,
        }}
      >
        {rotulo}
      </span>
    ) : null}
  </div>
);

/** Tela de celular dentro de uma moldura de aparelho. */
export const Celular: React.FC<{
  src: string;
  largura?: number;
  alturaTela?: number;
  deslocamento?: number;
  style?: React.CSSProperties;
}> = ({ src, largura = 330, alturaTela = 714, deslocamento = 0, style }) => {
  const borda = 14;
  return (
    <div
      style={{
        width: largura + borda * 2,
        height: alturaTela + borda * 2,
        padding: borda,
        borderRadius: 58,
        background: "#15101F",
        boxShadow: "0 40px 80px rgba(34,22,58,0.35)",
        boxSizing: "border-box",
        ...style,
      }}
    >
      <div
        style={{
          width: largura,
          height: alturaTela,
          borderRadius: 44,
          overflow: "hidden",
          position: "relative",
          background: cor.papel,
        }}
      >
        <Img
          src={src}
          style={{ width: largura, display: "block", translate: `0px ${-deslocamento}px` }}
        />
        <div
          style={{
            position: "absolute",
            top: 10,
            left: "50%",
            translate: "-50% 0",
            width: 96,
            height: 26,
            borderRadius: 20,
            background: "#15101F",
          }}
        />
      </div>
    </div>
  );
};

/** Tela de computador numa janela de navegador simples. */
export const Navegador: React.FC<{
  src: string;
  largura?: number;
  alturaTela?: number;
  deslocamento?: number;
  endereco?: string;
  style?: React.CSSProperties;
}> = ({
  src,
  largura = 940,
  alturaTela = 600,
  deslocamento = 0,
  endereco = "combina.app",
  style,
}) => (
  <div
    style={{
      width: largura,
      borderRadius: 22,
      overflow: "hidden",
      background: cor.branco,
      boxShadow: "0 40px 90px rgba(34,22,58,0.3)",
      border: "1px solid rgba(34,22,58,0.12)",
      ...style,
    }}
  >
    <div
      style={{
        height: 48,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "0 20px",
        background: "#EEE9F5",
      }}
    >
      {[cor.festa, cor.serpentina, cor.mare].map((c) => (
        <div key={c} style={{ width: 14, height: 14, borderRadius: "50%", background: c }} />
      ))}
      <div
        style={{
          marginLeft: 24,
          flex: 1,
          height: 28,
          borderRadius: 14,
          background: cor.branco,
          fontSize: 17,
          display: "flex",
          alignItems: "center",
          paddingLeft: 16,
          color: "rgba(34,22,58,0.6)",
        }}
      >
        {endereco}
      </div>
    </div>
    <div style={{ height: alturaTela, overflow: "hidden", position: "relative" }}>
      <Img
        src={src}
        style={{ width: largura, display: "block", translate: `0px ${-deslocamento}px` }}
      />
    </div>
  </div>
);

/** Zoom leve e contínuo ao longo da cena (efeito Ken Burns). */
export const ZoomLeve: React.FC<{ duracao: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  duracao,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ scale: String(interpolate(frame, [0, duracao], [1, 1.04])), ...style }}>
      {children}
    </div>
  );
};
