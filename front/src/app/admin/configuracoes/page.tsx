import { Pagina } from '@/components/layout/pagina';
import { Secao } from '@/components/ui/blocos';
import { FormConfiguracoes } from '@/features/admin/form-configuracoes';
import type { Configuracoes } from '@/features/admin/tipos-gestao';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Configurações · Admin' };

export default async function ConfiguracoesPagina() {
  const atuais = await buscar<Configuracoes>('/admin/configuracoes');
  return (
    <Pagina titulo="Configurações" descricao="Regras de pagamento, prazos e limites da plataforma. Cada campo tem uma faixa segura; a mudança vale só para o que for criado depois.">
      <Secao titulo="Regras da plataforma">
        <FormConfiguracoes atuais={atuais} />
      </Secao>
    </Pagina>
  );
}
