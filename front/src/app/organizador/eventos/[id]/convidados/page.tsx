import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { CartaoNumero, Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import {
  atualizarConvidado,
  criarConvidado,
  enviarLembretesConvite,
  enviarRestricoesAoBuffet,
  gerarLinkConvidado,
  importarConvidados,
  removerConvidado,
  salvarMensagemConvite,
} from '@/features/convidados/actions';
import { FormConvidado, FormImportar, FormMensagemConvite, LinkConvidado } from '@/features/convidados/formularios';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { chamarApi } from '@/lib/api';
import { buscar } from '@/lib/servidor';
import type { Convidado, ListaConvidados, RestricoesConvidados } from '@/types/dominio';

export const metadata = { title: 'Convidados' };

const RESPOSTA: Record<Convidado['resposta'], [string, 'verde' | 'amarelo' | 'cinza' | 'vermelho']> = {
  CONFIRMADO: ['Vai', 'verde'],
  TALVEZ: ['Talvez', 'amarelo'],
  PENDENTE: ['Sem resposta', 'cinza'],
  RECUSADO: ['Não vai', 'vermelho'],
};

export default async function Convidados({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  const lista = await buscar<ListaConvidados>(`/eventos/${evento.id}/convidados`);
  const { contadores: n, souDono } = lista;
  const ativo = evento.status === 'ATIVO';
  const editavel = souDono && ativo;
  const restricoes = souDono ? await chamarApi<RestricoesConvidados>(`/eventos/${evento.id}/convidados/restricoes`) : null;
  const dadosRestricoes = restricoes?.ok ? restricoes.dados : null;
  const linkPublico = lista.evento.conviteCodigo ? `/convite/${lista.evento.conviteCodigo}` : null;

  return (
    <Pagina
      trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Convidados' }}
      titulo={`Convidados: ${evento.nome}`}
      acoes={<Link href={`/organizador/eventos/${evento.id}/checkin`} className={classeLink}>Abrir check-in</Link>}
    >
      <AbasEvento evento={evento} atual="convidados" />

      <section aria-label="Resumo das respostas" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CartaoNumero rotulo="Convidados" valor={n.convidados} detalhe={n.talvez ? `${n.talvez} talvez` : undefined} />
        <CartaoNumero rotulo="Confirmados" valor={n.confirmados} cor="verde" detalhe={`${n.pessoasConfirmadas} pessoa(s) com acompanhantes`} />
        <CartaoNumero rotulo="Pendentes" valor={n.pendentes} cor="amarelo" />
        <CartaoNumero rotulo="Recusados" valor={n.recusados} cor="vermelho" />
      </section>

      {editavel ? (
        <Secao
          titulo="Convite digital"
          descricao="A página do convite mostra o nome do evento, a data, o horário, o bairro e a sua mensagem. O endereço completo só aparece para quem confirmar."
          acao={linkPublico ? <Link href={linkPublico} target="_blank" className={classeLink}>Ver página do convite</Link> : undefined}
        >
          <FormMensagemConvite acao={salvarMensagemConvite.bind(null, evento.id)} inicial={lista.evento.conviteMensagem} />
          <div className="flex flex-col gap-2 border-t border-combina-border-light pt-4">
            <p className="text-sm text-combina-text-muted">
              Cada convidado tem um link próprio: use &quot;Link do convite&quot; na lista para copiar ou mandar no WhatsApp. Quem tem e-mail pode receber o convite e lembretes por e-mail (no máximo um por dia).
            </p>
            <div>
              <AcaoConfirmada
                acao={enviarLembretesConvite.bind(null, evento.id)}
                rotulo="Enviar convite por e-mail"
                icone="mensagem"
                confirmacao="Enviar o convite (ou um lembrete) por e-mail para quem tem e-mail na lista e ainda não recusou?"
              />
            </div>
          </div>
        </Secao>
      ) : null}

      <Secao titulo="Lista" descricao={souDono ? undefined : 'Você vê a lista como membro da equipe; só o organizador altera.'}>
        {lista.convidados.length === 0 ? (
          <Vazio icone="usuarios">{editavel ? 'Ninguém na lista ainda. Adicione abaixo ou importe colando os nomes.' : 'Ninguém na lista ainda.'}</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {lista.convidados.map((c) => {
              const [rotulo, cor] = RESPOSTA[c.resposta];
              return (
                <li key={c.id} className="flex flex-col gap-2 py-3 first:pt-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="font-bold">
                        {c.nome}
                        {c.acompanhantes > 0 ? <span className="font-semibold text-combina-text-muted"> +{c.acompanhantes}</span> : null}
                      </p>
                      <p className="break-words text-sm text-combina-text-muted">
                        {[c.grupo, c.contato, c.acompanhantesPermitidos ? `até ${c.acompanhantesPermitidos} acompanhante(s)` : null].filter(Boolean).join(' · ') || 'Sem contato'}
                      </p>
                      {c.restricaoAlimentar ? <p className="text-sm"><span className="font-semibold">Restrição:</span> {c.restricaoAlimentar}</p> : null}
                    </div>
                    <span className="flex flex-wrap gap-1.5">
                      <Selo cor={cor}>{rotulo}</Selo>
                      {c.checkinEm ? <Selo cor="azul">Chegou</Selo> : null}
                    </span>
                  </div>
                  {editavel ? (
                    <div className="flex flex-wrap items-start gap-2">
                      <LinkConvidado nome={c.nome} gerar={gerarLinkConvidado.bind(null, evento.id, c.id)} />
                      <details className="group w-full sm:w-auto">
                        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-full px-4 text-sm font-bold text-combina-primary-dark hover:underline">Editar</summary>
                        <div className="mt-2 rounded-2xl border border-combina-border-light p-4">
                          <FormConvidado acao={atualizarConvidado.bind(null, evento.id, c.id)} enviar="Salvar convidado" inicial={c} sufixo={c.id} />
                        </div>
                      </details>
                      <AcaoConfirmada
                        acao={removerConvidado.bind(null, evento.id, c.id)}
                        rotulo="Remover"
                        perigo
                        confirmacao={`Remover ${c.nome} da lista? Os links dele deixam de funcionar.`}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Secao>

      {editavel ? (
        <>
          <Secao titulo="Adicionar convidado">
            <FormConvidado acao={criarConvidado.bind(null, evento.id)} enviar="Adicionar convidado" />
          </Secao>
          <Secao titulo="Importar lista" descricao="Cole os nomes (um por linha) ou carregue um CSV simples. Linhas com problema ficam de fora e avisamos quais foram.">
            <FormImportar acao={importarConvidados.bind(null, evento.id)} />
          </Secao>
        </>
      ) : null}

      {souDono && dadosRestricoes ? (
        <Secao
          titulo="Restrições alimentares"
          descricao={dadosRestricoes.total === 0 ? 'Nenhum convidado informou restrição alimentar até agora.' : `${dadosRestricoes.total} convidado(s) informaram restrição.`}
        >
          {dadosRestricoes.total > 0 ? (
            <>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-2xl bg-combina-background p-4 font-sans text-sm leading-6">{dadosRestricoes.texto}</pre>
              {dadosRestricoes.buffets.length === 0 ? (
                <p className="text-sm text-combina-text-muted">Quando você contratar um buffet, dá para mandar esta lista no chat com um clique.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {dadosRestricoes.buffets.map((b) => (
                    <AcaoConfirmada
                      key={b.solicitacaoId}
                      acao={enviarRestricoesAoBuffet.bind(null, evento.id, b.solicitacaoId)}
                      rotulo={`Enviar para ${b.nomeComercial}`}
                      icone="mensagem"
                      confirmacao={`Enviar a lista de restrições no chat com ${b.nomeComercial}?`}
                    />
                  ))}
                </div>
              )}
            </>
          ) : null}
        </Secao>
      ) : null}
    </Pagina>
  );
}
