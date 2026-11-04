import { Cenario } from '@/features/localizacao/cenario';
import { EscolherLocal } from '@/features/localizacao/escolher-local';
import { PopupLocalizacao } from '@/features/localizacao/popup-localizacao';
import { ehCaminhoRelativoSeguro } from '@/lib/formatar';
import { lerLocal } from '@/lib/local';

export const metadata = { title: 'Localização' };

/** Acesso direto pela URL: o mesmo popup de vidro, sobre um esboço do app desfocado. */
export default async function Localizacao({ searchParams }: { searchParams: Promise<{ voltar?: string }> }) {
  const { voltar } = await searchParams;
  const destino = voltar && ehCaminhoRelativoSeguro(voltar) ? voltar : '/painel';
  const local = await lerLocal();
  return (
    <main>
      <Cenario />
      <PopupLocalizacao destino={destino} modo="pagina">
        <EscolherLocal voltar={destino} atual={local?.rotulo ?? null} />
      </PopupLocalizacao>
    </main>
  );
}
