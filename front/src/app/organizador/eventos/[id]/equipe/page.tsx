import { notFound } from 'next/navigation';
import { Avatar } from '@/components/ui/avatar';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Secao, Selo, Vazio } from '@/components/ui/blocos';
import { convidarMembro, removerMembro } from '@/features/equipe/actions';
import { FormConvite } from '@/features/equipe/formularios';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { buscar } from '@/lib/servidor';
import type { EquipeEvento } from '@/types/dominio';

export default async function Equipe({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  if (!evento.souDono) notFound();
  const equipe = await buscar<EquipeEvento>(`/eventos/${evento.id}/equipe`);
  const ativo = evento.status === 'ATIVO';

  return (
    <Pagina titulo={`Equipe: ${evento.nome}`} trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Equipe' }}>
      <AbasEvento evento={evento} atual="equipe" />
      <p className="text-sm text-combina-text-muted">
        Membros da equipe veem o evento e editam tarefas e cronograma. Eles não contratam, não cancelam, não veem orçamento nem pagamentos.
      </p>

      <Secao titulo="Pessoas">
        <p className="flex items-center gap-2 text-sm"><Avatar nome={equipe.dono.nome} fotoUrl={equipe.dono.fotoUrl} tamanho="size-8" /> <span><span className="font-semibold text-combina-text-muted">Organizador</span> {equipe.dono.nome}</span></p>
        {equipe.membros.length === 0 ? (
          <Vazio icone="usuarios">Nenhum membro ainda. Convide alguém que já tenha conta de organizador.</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {equipe.membros.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 border-b border-combina-border-light pb-3 last:border-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 font-medium"><Avatar nome={m.nome} fotoUrl={m.fotoUrl} tamanho="size-8" /> <span>{m.nome} <span className="text-sm font-normal text-combina-text-muted">· {m.email}</span></span></p>
                  <Selo cor={m.status === 'ATIVO' ? 'verde' : 'amarelo'}>{m.status === 'ATIVO' ? 'Ativo' : 'Convite pendente'}</Selo>
                </div>
                <AcaoConfirmada
                  acao={removerMembro.bind(null, evento.id, m.id)}
                  rotulo={m.status === 'ATIVO' ? 'Remover da equipe' : 'Cancelar convite'}
                  perigo
                  confirmacao={m.status === 'ATIVO' ? `Remover ${m.nome}? O acesso é cancelado na hora.` : `Cancelar o convite para ${m.nome}?`}
                />
              </li>
            ))}
          </ul>
        )}
      </Secao>

      {ativo ? (
        <Secao titulo="Convidar por e-mail">
          <FormConvite acao={convidarMembro.bind(null, evento.id)} />
        </Secao>
      ) : null}
    </Pagina>
  );
}
