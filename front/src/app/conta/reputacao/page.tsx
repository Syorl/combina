import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, Vazio, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { SeloNota } from '@/components/ui/selo-nota';
import { chamarApi } from '@/lib/api';
import { exigirUsuario } from '@/lib/servidor';
import type { ReputacaoUsuario } from '@/types/dominio';

export const metadata = { title: 'Minha reputação' };

function formatarMesAno(iso: string): string {
  try {
    const texto = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  } catch {
    return '—';
  }
}

const DICAS_ORGANIZADOR = [
  {
    titulo: 'Comunicação clara desde o início',
    texto: 'Descreva bem o evento, número de convidados e expectativas nas mensagens e solicitações.',
  },
  {
    titulo: 'Endereço e horários sempre certos',
    texto: 'No Combina Agora e no Dia D, confira o endereço e esteja disponível para receber a entrega ou a equipe.',
  },
  {
    titulo: 'Pagamentos em dia e sem cancelamento em cima da hora',
    texto: 'Pagar sinal/saldo nos prazos e avisar com antecedência mantém sua nota alta e ajuda no selo Organizador confiável.',
  },
  {
    titulo: 'Avalie após cada experiência',
    texto: 'As avaliações são duplo-cegas: quando você avalia o fornecedor, a nota que ele deu para você aparece na hora.',
  },
];

const DICAS_FORNECEDOR = [
  {
    titulo: 'Responda rápido aos pedidos',
    texto: 'Aceitar pedidos do Agora em minutos e enviar propostas ágeis aumenta sua conversão e conta para o selo Responde rápido.',
  },
  {
    titulo: 'Cumpra a proposta e os horários combinados',
    texto: 'Pontualidade e fidelidade ao que foi combinado geram as etiquetas mais valorizadas pelos clientes.',
  },
  {
    titulo: 'Capriche na entrega e no atendimento',
    texto: 'Embalagem cuidadosa, temperatura certa e cordialidade transformam clientes em recorrentes.',
  },
  {
    titulo: 'Evite cancelamentos após aceitar',
    texto: 'Cancelamentos feitos pelo fornecedor reduzem sua visibilidade e ficam registrados nos últimos 90 dias.',
  },
];

export default async function MinhaReputacaoPage() {
  const usuario = await exigirUsuario();
  const r = await chamarApi<ReputacaoUsuario>(`/usuarios/${usuario.id}/reputacao`);
  const rep = r.ok ? r.dados : null;

  const ehFornecedor = usuario.perfil === 'FORNECEDOR';
  const dicas = ehFornecedor ? DICAS_FORNECEDOR : DICAS_ORGANIZADOR;
  const dist = rep?.distribuicao ?? {
    estrela5: 0,
    estrela4: 0,
    estrela3: 0,
    estrela2: 0,
    estrela1: 0,
  };
  const linhasEstrelas: Array<[number, number]> = [
    [5, dist.estrela5],
    [4, dist.estrela4],
    [3, dist.estrela3],
    [2, dist.estrela2],
    [1, dist.estrela1],
  ];
  const total = rep?.total ?? 0;
  const faltam = Math.max(0, 3 - total);

  return (
    <Pagina
      titulo="Minha reputação"
      descricao={
        ehFornecedor
          ? 'Sua nota consolidada somando contratações de eventos e pedidos do Combina Agora.'
          : 'Como os fornecedores avaliam você nas contratações e nos pedidos do Combina Agora.'
      }
    >
      {!rep ? (
        <Vazio icone="estrela">Não foi possível carregar sua reputação agora. Tente atualizar a página.</Vazio>
      ) : (
        <>
          <Secao titulo="Resumo geral" tom="destaque">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="flex flex-col gap-2">
                {rep.novoNoCombina || rep.media === null ? (
                  <>
                    <div className="flex items-center gap-2">
                      <SeloNota media={null} total={rep.total} novoNoCombina modo="padrao" testId="selo-reputacao-principal" />
                    </div>
                    <p className="text-sm text-combina-text-subtle">
                      Sua nota média aparece assim que você completar <strong>3 avaliações reveladas</strong>.{' '}
                      {faltam === 1 ? 'Falta só 1 avaliação!' : `Faltam ${faltam} avaliações.`}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-2.5 w-44 overflow-hidden rounded-full bg-white/80">
                        <div
                          className="h-full rounded-full bg-combina-primary transition-all"
                          style={{ width: `${Math.min(100, Math.round((total / 3) * 100))}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold tabular-nums text-combina-primary-dark">
                        {Math.min(total, 3)}/3
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-baseline gap-3">
                      <span
                        data-testid="nota-reputacao-grande"
                        className="inline-flex items-center gap-2 font-display text-5xl font-bold tracking-tight text-combina-dark tabular-nums"
                      >
                        <svg
                          width="36"
                          height="36"
                          viewBox="0 0 24 24"
                          fill="#FFC23D"
                          stroke="#D4950A"
                          strokeWidth="1.2"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="shrink-0"
                        >
                          <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3L5.8 21 7 14.2 2 9.3l6.9-1z" />
                        </svg>
                        {rep.media.toFixed(1).replace('.', ',')}
                      </span>
                      <span className="text-sm font-semibold text-combina-text-subtle tabular-nums">
                        {rep.total} {rep.total === 1 ? 'avaliação revelada' : 'avaliações reveladas'}
                      </span>
                    </div>
                    <p className="text-sm text-combina-text-subtle">
                      Somando <strong>{rep.totalContratacoes ?? 0}</strong> de eventos e{' '}
                      <strong>{rep.totalAgora ?? 0}</strong> do Combina Agora.
                    </p>
                  </>
                )}
              </div>

              <div className="flex flex-col gap-1 rounded-[18px] bg-combina-surface px-4 py-3 text-sm shadow-card">
                <span className="text-xs font-semibold text-combina-text-muted">Membro desde</span>
                <span className="font-display font-bold text-combina-dark">{formatarMesAno(rep.membroDesde)}</span>
              </div>
            </div>
          </Secao>

          <div className="grid gap-5 md:grid-cols-2 md:gap-6">
            <Secao titulo="Distribuição de estrelas" descricao="Apenas avaliações já reveladas entram na contagem.">
              {total === 0 ? (
                <Vazio icone="estrela">
                  Você ainda não tem avaliações reveladas. Assim que concluir um evento ou pedido, elas aparecem aqui.
                </Vazio>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {linhasEstrelas.map(([estrelas, qtd]) => {
                    const pct = total > 0 ? Math.round((qtd / total) * 100) : 0;
                    return (
                      <li key={estrelas} className="flex items-center gap-3 text-sm">
                        <span className="inline-flex w-10 shrink-0 items-center gap-1 font-display font-semibold tabular-nums text-combina-dark">
                          {estrelas}
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="#FFC23D" stroke="#D4950A" strokeWidth="1" aria-hidden="true">
                            <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3L5.8 21 7 14.2 2 9.3l6.9-1z" />
                          </svg>
                        </span>
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-combina-background">
                          <div
                            className="h-full rounded-full bg-combina-serpentina transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-12 shrink-0 text-right text-xs font-bold tabular-nums text-combina-text-muted">
                          {qtd} ({pct}%)
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Secao>

            <Secao
              titulo="O que mais elogiam em você"
              descricao="As 3 etiquetas que mais aparecem nas avaliações reveladas."
            >
              {rep.etiquetasTop.length === 0 ? (
                <Vazio icone="check">
                  As etiquetas aparecem quando {ehFornecedor ? 'clientes' : 'fornecedores'} destacam seus pontos fortes ao avaliar.
                </Vazio>
              ) : (
                <ul className="flex flex-wrap gap-2.5">
                  {rep.etiquetasTop.map((et) => (
                    <li
                      key={et.codigo}
                      className="inline-flex items-center gap-2 rounded-full border border-combina-primary/30 bg-combina-primary-light px-4 py-2 text-sm font-bold text-combina-primary-dark"
                    >
                      <Icone nome="check" tamanho={15} />
                      <span>{et.rotulo}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-extrabold tabular-nums text-combina-dark">
                        {et.total}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {ehFornecedor ? (
                <p className="text-sm text-combina-text-muted">
                  Quer ver os comentários públicos dos clientes?{' '}
                  <Link href="/fornecedor/avaliacoes" className={classeLink}>
                    Ver avaliações recebidas
                  </Link>
                </p>
              ) : null}
            </Secao>
          </div>

          <Secao
            titulo="Como melhorar sua reputação"
            descricao={
              ehFornecedor
                ? 'Boas práticas que aumentam sua nota e destacam sua loja nas buscas.'
                : 'Boas práticas que deixam os fornecedores mais confiantes ao aceitar seus pedidos.'
            }
          >
            <ul className="grid gap-3 sm:grid-cols-2">
              {dicas.map((d) => (
                <li
                  key={d.titulo}
                  className="flex flex-col gap-1 rounded-2xl border border-combina-border-light bg-combina-background p-4"
                >
                  <p className="text-sm font-extrabold text-combina-dark">{d.titulo}</p>
                  <p className="text-sm leading-5 text-combina-text-subtle">{d.texto}</p>
                </li>
              ))}
            </ul>
          </Secao>
        </>
      )}
    </Pagina>
  );
}
