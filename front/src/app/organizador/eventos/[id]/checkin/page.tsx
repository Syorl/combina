import { Pagina } from '@/components/layout/pagina';
import { CartaoNumero, Secao, Vazio } from '@/components/ui/blocos';
import { AtualizarAoVivo, PainelCheckin } from '@/features/convidados/checkin';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { ListaConvidados } from '@/types/dominio';

export const metadata = { title: 'Check-in' };

/** Check-in no dia: equipe e organizador leem o QR do convite ou buscam pelo nome. A lista se atualiza sozinha. */
export default async function Checkin({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  const lista = await buscar<ListaConvidados>(`/eventos/${evento.id}/convidados`);
  const { contadores: n, evento: dados } = lista;
  const esperados = n.pessoasConfirmadas;

  return (
    <Pagina titulo={`Check-in: ${evento.nome}`} trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Check-in' }}>
      <AbasEvento evento={evento} atual="checkin" />
      <AtualizarAoVivo segundos={10} />

      <section aria-label="Chegadas" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <CartaoNumero rotulo="Chegaram" valor={n.chegaram} cor="azul" detalhe="convites com check-in" />
        <CartaoNumero rotulo="Confirmados" valor={n.confirmados} cor="verde" detalhe={`${esperados} pessoa(s) esperada(s)`} />
        <CartaoNumero rotulo="Na lista" valor={n.convidados} />
      </section>

      <Secao
        titulo={dados.diaDoEvento ? 'Quem chegou' : 'Lista do dia'}
        descricao={dados.diaDoEvento ? 'Leia o QR do convite com a câmera ou busque pelo nome. A lista atualiza sozinha a cada 10 segundos.' : undefined}
      >
        {!dados.diaDoEvento ? (
          <Vazio icone="calendario">
            O check-in abre no dia do evento{dados.data ? ` (${formatarData(dados.data, false)})` : ''}. Até lá, você pode conferir a lista.
          </Vazio>
        ) : null}
        {lista.convidados.length === 0 ? (
          <Vazio icone="usuarios">Ninguém na lista de convidados.</Vazio>
        ) : (
          <PainelCheckin eventoId={evento.id} convidados={lista.convidados} diaDoEvento={dados.diaDoEvento && evento.status === 'ATIVO'} />
        )}
      </Secao>
    </Pagina>
  );
}
