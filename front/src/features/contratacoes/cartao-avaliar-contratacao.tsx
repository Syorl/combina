'use client';

import { useRouter } from 'next/navigation';
import { CartaoAvaliarRapido } from '@/features/avaliacoes/cartao-avaliar-rapido';
import {
  ETIQUETAS_CONTRATACAO_PARA_CLIENTE,
  ETIQUETAS_CONTRATACAO_PARA_FORNECEDOR,
} from '@/features/avaliacoes/etiquetas';
import { avaliarContratacaoRapido } from './actions';

export function CartaoAvaliarContratacao({
  visao,
  contratacaoId,
  nomeAlvo,
  nomeEvento,
}: {
  visao: 'organizador' | 'fornecedor';
  contratacaoId: string;
  nomeAlvo: string;
  nomeEvento: string;
}) {
  const router = useRouter();
  const etiquetas =
    visao === 'organizador'
      ? ETIQUETAS_CONTRATACAO_PARA_FORNECEDOR
      : ETIQUETAS_CONTRATACAO_PARA_CLIENTE;

  return (
    <CartaoAvaliarRapido
      nomeAlvo={nomeAlvo}
      subtitulo={`Como foi em "${nomeEvento}"? Toque nas estrelas e escolha até 3 etiquetas.`}
      etiquetasDisponiveis={etiquetas}
      aviso="Sua avaliação fica oculta até a outra parte avaliar ou por 14 dias."
      aoEnviar={(nota, et, comentario) =>
        avaliarContratacaoRapido(visao, contratacaoId, nota, et, comentario)
      }
      aoConcluir={() => router.refresh()}
    />
  );
}
