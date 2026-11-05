import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Paginacao, Secao, Selo, Vazio, lerPagina } from '@/components/ui/blocos';
import { cancelarComunicado } from '@/features/admin/actions-gestao';
import { FormComunicado } from '@/features/admin/form-comunicado';
import { PUBLICOS_COMUNICADO, type Comunicado, type RespostaMeta } from '@/features/admin/tipos-gestao';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Comunicados · Admin' };

function situacao(c: Comunicado) {
  if (c.canceladoEm) return <Selo cor="cinza">Cancelado</Selo>;
  if (c.enviadoEm) return <Selo cor="verde">Enviado em {formatarData(c.enviadoEm)}</Selo>;
  return <Selo cor="amarelo">Agendado para {c.agendadoPara ? formatarData(c.agendadoPara) : '—'}</Selo>;
}

export default async function Comunicados({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const pagina = lerPagina((await searchParams).pagina);
  const r = await buscar<RespostaMeta<Comunicado>>('/admin/comunicados', { query: { pagina, porPagina: 10 } });
  return (
    <Pagina titulo="Comunicados" descricao="Avisos para quem usa a plataforma: chegam como notificação, respeitando as preferências de cada pessoa.">
      <Secao titulo="Novo comunicado">
        <FormComunicado />
      </Secao>

      <Secao titulo="Histórico">
        {r.dados.length === 0 ? (
          <Vazio icone="sino">Nenhum comunicado ainda.</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {r.dados.map((c) => {
              const pendente = !c.enviadoEm && !c.canceladoEm;
              return (
                <li key={c.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold text-combina-dark">{c.titulo}</h3>
                    <Selo cor="azul">{PUBLICOS_COMUNICADO[c.publico]}</Selo>
                    {situacao(c)}
                  </div>
                  <p className="whitespace-pre-line text-sm text-combina-text-subtle">{c.texto}</p>
                  <p className="text-xs text-combina-text-muted">Criado em {formatarData(c.criadoEm)}{c.link ? ` · link ${c.link}` : ''}</p>
                  {pendente ? (
                    <AcaoConfirmada acao={cancelarComunicado.bind(null, c.id)} rotulo="Cancelar envio" perigo icone="fechar" confirmacao={`Cancelar o envio de “${c.titulo}”? Ele não será enviado.`} />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Secao>
      <Paginacao base="/admin/comunicados" pagina={r.meta.pagina} totalPaginas={r.meta.totalPaginas} />
    </Pagina>
  );
}
