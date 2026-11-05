import { Pagina } from '@/components/layout/pagina';
import { Secao } from '@/components/ui/blocos';
import type { PreferenciaNotificacao } from '@/features/conta/acoes';
import { FormNotificacoes } from '@/features/conta/form-notificacoes';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Notificações' };

export default async function Notificacoes() {
  const prefs = await buscar<PreferenciaNotificacao[]>('/conta/preferencias-notificacao');
  return (
    <Pagina titulo="Notificações">
      <Secao titulo="Como você quer ser avisado">
        <p className="text-sm text-combina-text-muted">
          Escolha, para cada tipo de aviso, se ele aparece no app, por e-mail e por push neste aparelho. Avisos de segurança ficam sempre ativos. Para silenciar uma conversa específica, use o botão dentro do chat.
        </p>
        <FormNotificacoes inicial={prefs} />
      </Secao>
    </Pagina>
  );
}
