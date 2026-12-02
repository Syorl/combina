import { Pagina } from '@/components/layout/pagina';
import { Secao } from '@/components/ui/blocos';
import type { PreferenciaNaoPerturbe, PreferenciaNotificacao } from '@/features/conta/acoes';
import { FormNaoPerturbe } from '@/features/conta/form-nao-perturbe';
import { FormNotificacoes } from '@/features/conta/form-notificacoes';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Notificações' };

export default async function Notificacoes() {
  const [prefs, naoPerturbe] = await Promise.all([
    buscar<PreferenciaNotificacao[]>('/conta/preferencias-notificacao'),
    buscar<PreferenciaNaoPerturbe>('/conta/nao-perturbe'),
  ]);
  return (
    <Pagina titulo="Notificações">
      <Secao titulo="Como você quer ser avisado">
        <p className="text-sm text-combina-text-muted">
          Escolha, para cada tipo de aviso, se ele aparece no app, por e-mail e por push neste aparelho. Avisos de segurança ficam sempre ativos. Para silenciar uma conversa específica, use o botão dentro do chat.
        </p>
        <FormNotificacoes inicial={prefs} />
      </Secao>
      <Secao titulo="Não perturbe" descricao="Avisos do mesmo tipo e do mesmo evento em 10 minutos já chegam juntos (ex.: “3 novas propostas para Aniversário da Ana”).">
        <FormNaoPerturbe inicial={naoPerturbe} />
      </Secao>
    </Pagina>
  );
}
