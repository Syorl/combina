import React from "react";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { Easing } from "remotion";
import {
  CenaAbertura,
  CenaAgora,
  CenaContratar,
  CenaFinal,
  CenaFornecedor,
  CenaGalera,
  CenaInicio,
  CenaOrcamento,
  CenaReputacao,
  DURACAO,
} from "./cenas";
import { picote } from "./picote";

const TRANSICAO = 20;
const tempo = linearTiming({ durationInFrames: TRANSICAO, easing: Easing.inOut(Easing.cubic) });

export const CENAS = [
  { nome: "Abertura", Comp: CenaAbertura, duracao: DURACAO.abertura },
  { nome: "Inicio", Comp: CenaInicio, duracao: DURACAO.inicio },
  { nome: "Orcamento", Comp: CenaOrcamento, duracao: DURACAO.orcamento },
  { nome: "Fornecedor", Comp: CenaFornecedor, duracao: DURACAO.fornecedor },
  { nome: "Contratar", Comp: CenaContratar, duracao: DURACAO.contratar },
  { nome: "Agora", Comp: CenaAgora, duracao: DURACAO.agora },
  { nome: "Galera", Comp: CenaGalera, duracao: DURACAO.galera },
  { nome: "Reputacao", Comp: CenaReputacao, duracao: DURACAO.reputacao },
  { nome: "Final", Comp: CenaFinal, duracao: DURACAO.final },
];

export const DURACAO_TOTAL =
  CENAS.reduce((s, c) => s + c.duracao, 0) - (CENAS.length - 1) * TRANSICAO;

export const Apresentacao: React.FC = () => (
  <TransitionSeries>
    {CENAS.flatMap(({ nome, Comp, duracao }, i) => {
      const seq = (
        <TransitionSeries.Sequence key={nome} name={nome} durationInFrames={duracao}>
          <Comp />
        </TransitionSeries.Sequence>
      );
      return i === 0
        ? [seq]
        : [<TransitionSeries.Transition key={`t-${nome}`} presentation={picote()} timing={tempo} />, seq];
    })}
  </TransitionSeries>
);
