import { EscolherLocal } from '@/features/localizacao/escolher-local';
import { PopupLocalizacao } from '@/features/localizacao/popup-localizacao';
import { ehCaminhoRelativoSeguro } from '@/lib/formatar';
import { lerLocal } from '@/lib/local';

/** Rota interceptada: /localizacao aberta de dentro do app vira popup sobre a tela atual (a de trás fica desfocada). */
export default async function LocalizacaoPopup({ searchParams }: { searchParams: Promise<{ voltar?: string }> }) {
  const { voltar } = await searchParams;
  const destino = voltar && ehCaminhoRelativoSeguro(voltar) ? voltar : '/painel';
  const local = await lerLocal();
  return (
    <PopupLocalizacao destino={destino} modo="rota">
      <EscolherLocal voltar={destino} atual={local?.rotulo ?? null} />
    </PopupLocalizacao>
  );
}
