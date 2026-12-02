import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Celebracao } from '@/components/ui/celebracao';
import { Icone } from '@/components/ui/icones';
import { LinkVoltar, classeBotaoSecundario } from '@/components/ui/blocos';
import { formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Contratacao, ContratoDigital } from '@/types/dominio';
import { aceitarContrato } from './actions';
import { FormAceite } from './form-aceite';

type Visao = 'organizador' | 'fornecedor';

const dataLonga = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));

/** Hash em 8 grupos de 8: fácil de conferir de olho com o que está no PDF. */
const gruposHash = (h: string) => h.match(/.{1,8}/g) ?? [h];

/**
 * As duas assinaturas como os dois círculos do logo: o disco é o organizador, o anel é o fornecedor. Quem ainda não
 * aceitou aparece tracejado e afastado; com os dois aceites eles se sobrepõem como no logo. Quando o segundo aceite
 * acabou de acontecer, eles deslizam um até o outro (CSS, desligado com movimento reduzido).
 */
function Encontro({ organizador, fornecedor, recem }: { organizador: boolean; fornecedor: boolean; recem: boolean }) {
  const juntos = organizador && fornecedor;
  const xDisco = juntos ? 104 : 78;
  const xAnel = juntos ? 152 : 178;
  return (
    <svg viewBox="0 0 256 150" className={`contrato-encontro w-full max-w-[280px] ${juntos && recem ? 'contrato-encontro-recem' : ''}`} aria-hidden="true">
      <g className="contrato-disco">
        <circle
          cx={xDisco}
          cy="75"
          r="56"
          fill={organizador ? 'var(--color-combina-primary)' : 'none'}
          stroke="var(--color-combina-primary)"
          strokeWidth={organizador ? 0 : 3}
          strokeDasharray={organizador ? undefined : '7 7'}
        />
      </g>
      <g className="contrato-anel">
        <circle cx={xAnel} cy="75" r="50" fill="none" stroke="var(--color-combina-dark)" strokeWidth={fornecedor ? 12 : 3} strokeDasharray={fornecedor ? undefined : '7 7'} />
      </g>
    </svg>
  );
}

function Assinatura({ papel, nome, em, voce }: { papel: string; nome: string; em: string | null; voce: boolean }) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${em ? 'bg-combina-success-bg text-combina-success-text' : 'border-2 border-dashed border-combina-border-focus text-combina-text-muted'}`}
        aria-hidden="true"
      >
        {em ? <Icone nome="check" tamanho={16} /> : <span className="block size-1.5 rounded-full bg-current" />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-xs font-bold text-combina-text-muted">{papel}{voce ? ' (você)' : ''}</span>
        <span className="truncate font-bold">{nome}</span>
        <span className={`text-sm ${em ? 'text-combina-success-text' : 'text-combina-warning-text'}`}>{em ? `Aceitou em ${formatarData(em)}` : 'Aguardando o aceite'}</span>
      </span>
    </li>
  );
}

/** Título de cláusula: o número é o mesmo do texto integral (1 a 5), por isso a numeração. */
function Clausula({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`clausula-${n}`} className="grid gap-3 border-t border-combina-border-light py-6 first:border-0 first:pt-0 md:grid-cols-[44px_1fr] md:gap-5">
      <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full border-2 border-combina-dark text-sm font-bold">{n}</span>
      <div className="flex min-w-0 flex-col gap-3">
        <h2 id={`clausula-${n}`} className="font-display text-lg font-bold tracking-[-0.2px]">{titulo}</h2>
        {children}
      </div>
    </section>
  );
}

export async function TelaContrato({ id: idBruto, visao }: { id: string; visao: Visao }) {
  const id = exigirUuid(idBruto);
  const [c, k] = await Promise.all([buscar<Contratacao>(`/contratacoes/${id}`), buscar<ContratoDigital>(`/contratacoes/${id}/contrato`)]);
  const souOrganizador = visao === 'organizador';
  const juntos = Boolean(k.aceiteOrganizadorEm && k.aceiteFornecedorEm);
  const vigente = c.status === 'PRE_RESERVADA' || c.status === 'ATIVA';
  const podeAceitar = vigente && !k.meuAceite;
  // Celebração discreta logo depois do segundo aceite (janela de 2 minutos).
  const ultimo = juntos ? Math.max(new Date(k.aceiteOrganizadorEm as string).getTime(), new Date(k.aceiteFornecedorEm as string).getTime()) : 0;
  const recem = juntos && new Date().getTime() - ultimo < 120_000;
  const sinalPct = Math.min(100, Math.max(0, c.percentualSinal));
  const local = c.evento.endereco ? `${c.evento.endereco}, ${c.evento.cidade}/${c.evento.uf}` : `${c.evento.cidade}/${c.evento.uf}`;

  return (
    <Pagina titulo="Contrato">
      {recem ? <Celebracao titulo="Combinou." texto={`O contrato com ${souOrganizador ? c.perfilFornecedor.nomeComercial : c.evento.organizador.nome} foi aceito pelos dois lados.`} /> : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {/* Painel das assinaturas: primeiro no celular, ao lado (fixo) no computador. */}
        <aside aria-label="Aceites" className="flex flex-col gap-4 rounded-[28px] bg-combina-surface p-5 shadow-card lg:sticky lg:top-6 lg:order-2">
          <div className="flex justify-center pt-1">
            <Encontro organizador={Boolean(k.aceiteOrganizadorEm)} fornecedor={Boolean(k.aceiteFornecedorEm)} recem={recem} />
          </div>
          <p className="text-center text-xl font-bold tracking-[-0.3px]">
            {juntos ? 'Aceito pelos dois lados' : k.meuAceite ? 'Falta a outra parte' : 'Falta o seu aceite'}
          </p>
          <ul className="flex flex-col gap-3">
            <Assinatura papel="Organizador" nome={c.evento.organizador.nome} em={k.aceiteOrganizadorEm} voce={souOrganizador} />
            <Assinatura papel="Fornecedor" nome={c.perfilFornecedor.nomeComercial} em={k.aceiteFornecedorEm} voce={!souOrganizador} />
          </ul>
          {podeAceitar ? <FormAceite acao={aceitarContrato.bind(null, visao, id)} /> : null}
          {!vigente && !juntos ? <p className="text-sm text-combina-text-muted">Esta contratação não está mais ativa, então o contrato não recebe novos aceites.</p> : null}
          <a href={`/bff/contrato/${id}`} download className={`${classeBotaoSecundario} gap-2`}>
            <Icone nome="download" tamanho={18} /> Baixar PDF
          </a>
        </aside>

        {/* A folha do contrato: resumo legível das cláusulas, com o texto integral ao final. */}
        <article aria-labelledby="titulo-contrato" className="contrato-folha relative overflow-hidden rounded-[28px] bg-combina-surface shadow-card lg:order-1">
          <header className="flex flex-col gap-1 border-b border-combina-border-light px-5 pb-5 pt-6 md:px-8 md:pt-8">
            <svg viewBox="0 0 64 36" className="mb-2 h-6 w-auto self-start" aria-hidden="true">
              <circle cx="18" cy="18" r="14" fill="var(--color-combina-primary)" />
              <circle cx="34" cy="18" r="12.5" fill="none" stroke="var(--color-combina-dark)" strokeWidth="3.5" />
            </svg>
            <h2 id="titulo-contrato" className="font-display text-[22px] font-bold leading-7 tracking-[-0.4px] md:text-[26px] md:leading-8">Prestação de serviços para {c.evento.nome}</h2>
            <p className="text-sm text-combina-text-muted">
              Contrato nº <strong className="font-bold text-combina-dark">{k.numero}</strong>, emitido em {formatarData(k.criadoEm, false)}
            </p>
          </header>

          <div className="px-5 py-6 md:px-8 md:py-8">
            <Clausula n={1} titulo="As partes">
              <dl className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-combina-background p-4">
                  <dt className="text-xs font-bold text-combina-text-muted">Contratante (organizador)</dt>
                  <dd className="mt-0.5 font-bold">{c.evento.organizador.nome}</dd>
                </div>
                <div className="rounded-2xl bg-combina-background p-4">
                  <dt className="text-xs font-bold text-combina-text-muted">Contratada (fornecedor)</dt>
                  <dd className="mt-0.5 font-bold">{c.perfilFornecedor.nomeComercial}</dd>
                  <dd className="text-sm text-combina-text-muted">{c.perfilFornecedor.cidade}/{c.perfilFornecedor.uf}</dd>
                </div>
              </dl>
            </Clausula>

            <Clausula n={2} titulo="O evento e o serviço">
              <dl className="grid gap-x-6 gap-y-2 text-[15px] sm:grid-cols-[auto_1fr]">
                <dt className="text-combina-text-muted">Evento</dt>
                <dd className="font-semibold">{c.evento.nome}</dd>
                <dt className="text-combina-text-muted">Data</dt>
                <dd className="font-semibold first-letter:uppercase">{dataLonga(c.evento.data)}</dd>
                <dt className="text-combina-text-muted">Local</dt>
                <dd className="font-semibold">{local}</dd>
              </dl>
              <p className="max-w-prose whitespace-pre-line rounded-2xl border-l-4 border-combina-primary bg-combina-background px-4 py-3 text-[15px] leading-[23px] text-combina-text-subtle">{c.proposta.descricao}</p>
            </Clausula>

            <Clausula n={3} titulo="Valores e pagamento">
              <p className="text-[32px] font-bold leading-none tracking-[-0.8px] tabular-nums">{formatarBRL(c.valor)}</p>
              <div aria-hidden="true" className="flex h-3 overflow-hidden rounded-full bg-combina-border-light">
                <span className="block h-full bg-combina-primary" style={{ width: `${sinalPct}%` }} />
              </div>
              <dl className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
                <div className="flex flex-col pl-[18px]">
                  <dt className="relative text-sm text-combina-text-muted">
                    <span aria-hidden="true" className="absolute -left-[18px] top-1.5 block size-2.5 rounded-full bg-combina-primary" />
                    Sinal ({c.percentualSinal}%)
                  </dt>
                  <dd className="font-bold tabular-nums">{formatarBRL(c.valorSinal)}</dd>
                  <dd className="text-sm text-combina-text-muted">Fica em custódia no Combina até o serviço ser prestado.</dd>
                </div>
                <div className="flex flex-col pl-[18px]">
                  <dt className="relative text-sm text-combina-text-muted">
                    <span aria-hidden="true" className="absolute -left-[18px] top-1.5 block size-2.5 rounded-full bg-combina-border-focus" />
                    Saldo ({100 - c.percentualSinal}%)
                  </dt>
                  <dd className="font-bold tabular-nums">{formatarBRL(c.saldoRestante)}</dd>
                  <dd className="text-sm text-combina-text-muted">Pago até o dia do evento{c.saldoVenceEm ? `, com vencimento em ${formatarData(c.saldoVenceEm, false)}` : ''}.</dd>
                </div>
              </dl>
            </Clausula>

            <Clausula n={4} titulo="Se precisar cancelar">
              <ul className="flex flex-col divide-y divide-combina-border-light rounded-2xl border border-combina-border-light">
                {([
                  ['100%', 'O organizador cancela com 7 dias ou mais de antecedência', 'de reembolso do que foi pago'],
                  ['50%', 'O organizador cancela com menos de 7 dias', 'de reembolso do que foi pago'],
                  ['100%', 'O fornecedor cancela, a qualquer momento', 'de reembolso, e a penalidade fica no perfil dele'],
                  ['—', 'Depois da data do evento', 'não é possível cancelar'],
                ] as const).map(([pct, quando, oQue]) => (
                  <li key={quando} className="flex items-center gap-4 px-4 py-3">
                    <span className="w-14 shrink-0 text-xl font-bold tabular-nums">{pct}</span>
                    <span className="flex flex-col text-[15px] leading-5">
                      <span className="font-semibold">{quando}</span>
                      <span className="text-sm text-combina-text-muted">{oQue}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </Clausula>

            <Clausula n={5} titulo="Aceite eletrônico e integridade">
              <p className="max-w-prose text-[15px] leading-[23px] text-combina-text-subtle">
                O contrato é fechado aqui, por aceite eletrônico das duas partes. Depois do primeiro aceite o texto não muda mais.
                O código abaixo é a impressão digital do texto: qualquer alteração gera outro código, e ele é o mesmo impresso no PDF.
              </p>
              <figure className="flex flex-col gap-2">
                <figcaption className="text-xs font-bold text-combina-text-muted">Código SHA-256</figcaption>
                <code className="grid grid-cols-4 gap-x-3 gap-y-1 rounded-2xl bg-combina-background p-4 font-mono text-[13px] leading-5 text-combina-dark sm:grid-cols-8 sm:text-xs">
                  {gruposHash(k.hashSha256).map((g, i) => <span key={i}>{g}</span>)}
                </code>
              </figure>
            </Clausula>

            <details className="group mt-2 rounded-2xl border border-combina-border-base">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-bold">
                Ler o texto integral
                <Icone nome="seta" tamanho={18} className="transition-transform group-open:rotate-90" />
              </summary>
              <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words border-t border-combina-border-light px-4 py-4 font-sans text-sm leading-6 text-combina-text-subtle">{k.termos}</pre>
            </details>
          </div>
        </article>
      </div>

      <LinkVoltar href={`/${visao}/contratacoes/${id}`}>Voltar à contratação</LinkVoltar>
    </Pagina>
  );
}

/** Cartão compacto do contrato na página da contratação: situação dos aceites e o caminho para a tela do contrato. */
export function ResumoContrato({ contrato: k, visao, id }: { contrato: ContratoDigital; visao: Visao; id: string }) {
  const juntos = Boolean(k.aceiteOrganizadorEm && k.aceiteFornecedorEm);
  const texto = juntos ? 'Aceito pelos dois lados.' : k.meuAceite ? 'Você já aceitou. Falta a outra parte.' : 'Leia e aceite o contrato para deixar tudo por escrito.';
  return (
    <section aria-label="Contrato" className={`flex flex-col gap-3 rounded-2xl p-5 shadow-card sm:flex-row sm:items-center ${juntos || k.meuAceite ? 'bg-combina-surface' : 'border-2 border-combina-primary/40 bg-combina-primary-light'}`}>
      <svg viewBox="0 0 64 36" className="h-9 w-auto shrink-0 self-start sm:self-center" aria-hidden="true">
        <circle cx={juntos ? 24 : 16} cy="18" r="14" fill={k.aceiteOrganizadorEm ? 'var(--color-combina-primary)' : 'none'} stroke="var(--color-combina-primary)" strokeWidth={k.aceiteOrganizadorEm ? 0 : 2} strokeDasharray={k.aceiteOrganizadorEm ? undefined : '4 4'} />
        <circle cx={juntos ? 40 : 48} cy="18" r="12.5" fill="none" stroke="var(--color-combina-dark)" strokeWidth={k.aceiteFornecedorEm ? 3.5 : 2} strokeDasharray={k.aceiteFornecedorEm ? undefined : '4 4'} />
      </svg>
      <div className="flex-1">
        <h2 className="font-display text-lg font-bold">Contrato {k.numero}</h2>
        <p className="text-sm text-combina-text-subtle">{texto}</p>
      </div>
      <Link href={`/${visao}/contratacoes/${id}/contrato`} className={`${juntos || k.meuAceite ? classeBotaoSecundario : 'inline-flex min-h-12 items-center justify-center rounded-xl bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover'} shrink-0`}>
        {juntos || k.meuAceite ? 'Ver contrato' : 'Ler e aceitar'}
      </Link>
    </section>
  );
}
