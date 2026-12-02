import React from "react";
import type {
  TransitionPresentation,
  TransitionPresentationComponentProps,
} from "@remotion/transitions";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { cor } from "./tema";

type Props = Record<string, never>;

/**
 * Transição "picote": a cena nova entra da esquerda para a direita atrás de uma faixa
 * de ingresso com recortes semicirculares e linha tracejada, o motivo do componente Ingresso.
 */
const PicoteTransicao: React.FC<TransitionPresentationComponentProps<Props>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const { width, height } = useVideoConfig();
  if (presentationDirection === "exiting") {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }
  const faixa = 70;
  const x = presentationProgress * (width + faixa);
  const furos = Math.ceil(height / 54);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `inset(0 ${Math.max(0, width - x)}px 0 0)` }}>
        {children}
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: x - faixa / 2,
          width: faixa,
          background: cor.festa,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: faixa / 2 - 2,
            borderLeft: `4px dashed ${cor.papel}`,
          }}
        />
        {Array.from({ length: furos }).map((_, i) => (
          <React.Fragment key={i}>
            <div
              style={{
                position: "absolute",
                left: -11,
                top: i * 54 + 16,
                width: 22,
                height: 22,
                borderRadius: "50%",
                background: cor.serpentina,
              }}
            />
            <div
              style={{
                position: "absolute",
                right: -11,
                top: i * 54 + 16,
                width: 22,
                height: 22,
                borderRadius: "50%",
                background: cor.serpentina,
              }}
            />
          </React.Fragment>
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const picote = (): TransitionPresentation<Props> => ({
  component: PicoteTransicao,
  props: {},
});
