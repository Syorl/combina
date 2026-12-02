import React from "react";
import { Composition, Folder } from "remotion";
import { Apresentacao, CENAS, DURACAO_TOTAL } from "./Apresentacao";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="CombinaApresentacao"
      component={Apresentacao}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={DURACAO_TOTAL}
    />
    <Folder name="Cenas">
      {CENAS.map(({ nome, Comp, duracao }) => (
        <Composition key={nome} id={nome} component={Comp} width={1920} height={1080} fps={30} durationInFrames={duracao} />
      ))}
    </Folder>
  </>
);
