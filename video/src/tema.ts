import { loadFont } from "@remotion/fonts";
import { Easing, interpolate, staticFile } from "remotion";

/** Identidade "Convite de festa", a mesma do app. */
export const cor = {
  papel: "#F6F3FA",
  tinta: "#22163A",
  festa: "#D6246E",
  mare: "#0B7A71",
  serpentina: "#FFC23D",
  branco: "#FFFFFF",
};

export const fonteTitulo = "Bricolage Grotesque";
export const fonteTexto = "Instrument Sans";

// Fontes variáveis copiadas de front/src/app/fonts.
loadFont({
  family: fonteTitulo,
  url: staticFile("fontes/BricolageGrotesque-latin.woff2"),
  weight: "200 800",
});
loadFont({
  family: fonteTexto,
  url: staticFile("fontes/InstrumentSans-latin.woff2"),
  weight: "400 700",
});

export const FPS = 30;

export const suave = Easing.bezier(0.16, 1, 0.3, 1);

/** Progresso 0→1 de uma entrada que começa em `inicio` e dura `duracao` quadros. */
export const progresso = (frame: number, inicio: number, duracao = 24) =>
  interpolate(frame, [inicio, inicio + duracao], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: suave,
  });

export const tela = (nome: string) => staticFile(`telas/${nome}.png`);
