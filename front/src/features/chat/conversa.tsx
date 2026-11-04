import { Secao, Vazio } from '@/components/ui/blocos';
import { chamarApi } from '@/lib/api';
import { exigirUuid } from '@/lib/servidor';
import type { PaginaMensagens } from '@/types/dominio';
import { PainelConversa } from './painel-conversa';
import { SilenciarConversa } from './silenciar-conversa';

/** Painel de conversa de uma solicitação (histórico carregado no servidor; tempo real no navegador). */
export async function Conversa({ solicitacaoId, papel }: { solicitacaoId: string; papel: 'ORGANIZADOR' | 'FORNECEDOR' }) {
  const id = exigirUuid(solicitacaoId);
  const resposta = await chamarApi<PaginaMensagens>(`/solicitacoes/${id}/mensagens`);
  return (
    <Secao titulo="Conversa">
      <SilenciarConversa solicitacaoId={id} silenciadaInicial={resposta.ok ? (resposta.dados?.silenciada ?? false) : false} />
      {resposta.ok && resposta.dados ? (
        <PainelConversa solicitacaoId={id} papel={papel} inicial={resposta.dados} />
      ) : (
        <Vazio icone="mensagem">Não foi possível carregar a conversa agora. Atualize a página para tentar de novo.</Vazio>
      )}
    </Secao>
  );
}
