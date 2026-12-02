'use client';

import { useRef, useState, useTransition } from 'react';
import { CampoData } from '@/components/ui/campo-data';
import { CampoHora } from '@/components/ui/campo-hora';
import { CampoNumero } from '@/components/ui/campo-numero';
import { Alerta, Campo } from '@/components/ui/campos';
import { CampoMoeda } from '@/components/ui/campos-mascarados';
import { CaixaMarcar } from '@/components/ui/controles';
import { AreaTexto, Seletor } from '@/components/ui/form-acao';
import { Icone } from '@/components/ui/icones';
import { CampoLocal } from '@/features/localizacao/campo-local';
import { CATEGORIAS, TIPOS_EVENTO, formatarBRL, lerValorBRL, paraInputData } from '@/lib/formatar';
import type { EventoRascunho } from '@/types/dominio';
import { descartarRascunho, publicarRascunho, salvarEtapa } from './rascunho-actions';

const ETAPAS = ['O básico', 'Quando', 'Onde', 'Convidados e orçamento', 'Serviços e revisão'] as const;
const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';
const CHAVE_LOCAL = 'combina:assistente:em-andamento';

interface Valores {
  nome: string;
  tipoEvento: string;
  descricao: string;
  semData: boolean;
  data: string;
  horarioInicio: string;
  horarioFim: string;
  municipioId: number | null;
  cidadeRotulo: string;
  bairro: string;
  endereco: string;
  convidados: string;
  orcamento: string;
  necessidades: string[];
}

function salvarEstadoLocal(valores: Valores, etapaAtual: number, rascunhoId?: string) {
  try {
    sessionStorage.setItem(CHAVE_LOCAL, JSON.stringify({ valores, etapa: etapaAtual, id: rascunhoId, em: Date.now() }));
  } catch {
    /* sem sessionStorage */
  }
}

function lerEstadoLocal(rascunhoId?: string): { valores: Valores; etapa: number; id?: string } | null {
  try {
    const bruto = sessionStorage.getItem(CHAVE_LOCAL);
    if (!bruto) return null;
    const dados = JSON.parse(bruto) as { valores: Valores; etapa: number; id?: string; em: number };
    if (Date.now() - dados.em > 24 * 3600 * 1000) {
      sessionStorage.removeItem(CHAVE_LOCAL);
      return null;
    }
    if (rascunhoId && dados.id && dados.id !== rascunhoId) return null;
    return dados;
  } catch {
    return null;
  }
}

function limparEstadoLocal() {
  try {
    sessionStorage.removeItem(CHAVE_LOCAL);
  } catch {
    /* ignora */
  }
}

function deRascunho(r: EventoRascunho | null, cidadeSugerida: { codigo: number; rotulo: string } | null): Valores {
  return {
    nome: r?.nome ?? '',
    tipoEvento: r?.tipoEvento ?? '',
    descricao: r?.descricao ?? '',
    semData: r?.semData ?? false,
    data: r?.data ? paraInputData(r.data) : '',
    horarioInicio: r?.horarioInicio ?? '',
    horarioFim: r?.horarioFim ?? '',
    municipioId: r?.municipioId ?? cidadeSugerida?.codigo ?? null,
    cidadeRotulo: r?.cidade && r.uf ? `${r.cidade}, ${r.uf}` : (cidadeSugerida?.rotulo ?? ''),
    bairro: r?.bairro ?? '',
    endereco: r?.endereco ?? '',
    convidados: r?.convidadosEstimados ? String(r.convidadosEstimados) : '',
    orcamento: r?.orcamentoTotal ? String(r.orcamentoTotal).replace('.', ',') : '',
    necessidades: Array.isArray(r?.necessidades) ? (r.necessidades as string[]) : [],
  };
}

/** Data (dia + horário de início, no horário de Brasília) como ISO para a API. */
function isoDaData(v: Valores): string | undefined {
  if (v.semData || !v.data) return undefined;
  const d = new Date(`${v.data}T${v.horarioInicio || '12:00'}:00-03:00`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/**
 * Criar evento em 5 etapas. Cada "Continuar" salva o rascunho na API (o id fica num cookie), então dá para fechar e
 * voltar de onde parou. Só "Publicar" cria o evento de verdade (a API valida nome e data futura).
 */
export function AssistenteEvento({ rascunho, cidadeSugerida }: { rascunho: EventoRascunho | null; cidadeSugerida: { codigo: number; rotulo: string } | null }) {
  const [v, setV] = useState<Valores>(() => {
    const doServidor = deRascunho(rascunho, cidadeSugerida);
    const local = typeof window !== 'undefined' ? lerEstadoLocal(rascunho?.id) : null;
    if (!local) return doServidor;
    // O que a pessoa já digitou localmente nunca é sobrescrito por valores vazios do servidor
    return {
      nome: local.valores.nome || doServidor.nome,
      tipoEvento: local.valores.tipoEvento || doServidor.tipoEvento,
      descricao: local.valores.descricao || doServidor.descricao,
      semData: local.valores.semData ?? doServidor.semData,
      data: local.valores.data || doServidor.data,
      horarioInicio: local.valores.horarioInicio || doServidor.horarioInicio,
      horarioFim: local.valores.horarioFim || doServidor.horarioFim,
      municipioId: local.valores.municipioId ?? doServidor.municipioId,
      cidadeRotulo: local.valores.cidadeRotulo || doServidor.cidadeRotulo,
      bairro: local.valores.bairro || doServidor.bairro,
      endereco: local.valores.endereco || doServidor.endereco,
      convidados: local.valores.convidados || doServidor.convidados,
      orcamento: local.valores.orcamento || doServidor.orcamento,
      necessidades: local.valores.necessidades?.length ? local.valores.necessidades : doServidor.necessidades,
    };
  });
  const [etapa, setEtapa] = useState(() => {
    const local = typeof window !== 'undefined' ? lerEstadoLocal(rascunho?.id) : null;
    if (local?.etapa) return Math.min(5, Math.max(1, local.etapa));
    return Math.min(5, Math.max(1, rascunho?.etapaAtual ?? 1));
  });
  const [id, setId] = useState<string | undefined>(rascunho?.id);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const [statusSalvamento, setStatusSalvamento] = useState<'ocioso' | 'salvando' | 'salvo'>('ocioso');
  const [horarioSalvo, setHorarioSalvo] = useState<string | null>(null);
  const timerSalvarRef = useRef<NodeJS.Timeout | null>(null);

  const set = <K extends keyof Valores>(k: K, valor: Valores[K]) => {
    setStatusSalvamento('salvando');
    if (timerSalvarRef.current) clearTimeout(timerSalvarRef.current);
    timerSalvarRef.current = setTimeout(() => {
      const agora = new Date();
      const hhMm = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setHorarioSalvo(hhMm);
      setStatusSalvamento('salvo');
    }, 1000);

    setV((a) => {
      const prox = { ...a, [k]: valor };
      salvarEstadoLocal(prox, etapa, id);
      return prox;
    });
  };

  const valorOrcamento = v.orcamento ? lerValorBRL(v.orcamento) : null;

  function validar(n: number): string | null {
    if (n === 1 && v.nome.trim().length < 2) return 'Dê um nome ao evento (pelo menos 2 letras).';
    if (n === 2 && !v.semData && !v.data) return 'Escolha a data ou marque "Ainda não sei a data".';
    if (n === 3 && !v.municipioId) return 'Escolha a cidade na lista.';
    if (n === 4 && v.orcamento && valorOrcamento === null) return 'Informe o orçamento no formato 15.000,00.';
    if (n === 4 && v.convidados && !(Number(v.convidados) >= 1)) return 'Informe a quantidade de convidados (1 ou mais).';
    return null;
  }

  function corpo(proxima: number) {
    return {
      id,
      nome: v.nome.trim() || undefined,
      tipoEvento: v.tipoEvento || undefined,
      descricao: v.descricao.trim() || undefined,
      semData: v.semData,
      data: isoDaData(v),
      horarioInicio: v.semData ? undefined : v.horarioInicio || undefined,
      horarioFim: v.semData ? undefined : v.horarioFim || undefined,
      municipioId: v.municipioId ?? undefined,
      bairro: v.bairro.trim() || undefined,
      endereco: v.endereco.trim() || undefined,
      convidadosEstimados: v.convidados ? Number(v.convidados) : undefined,
      orcamentoTotal: valorOrcamento ? Number(valorOrcamento) : undefined,
      necessidades: v.necessidades,
      etapaAtual: proxima,
    };
  }

  function continuar() {
    const problema = validar(etapa);
    if (problema) return setErro(problema);
    setErro(null);
    const proxima = Math.min(5, etapa + 1);
    const etapaAnterior = etapa;
    setEtapa(proxima);
    salvarEstadoLocal(v, proxima, id);
    iniciar(async () => {
      const r = await salvarEtapa(corpo(proxima));
      if (!r.ok) return setErro(r.erro);
      setId(r.id);
      salvarEstadoLocal(v, proxima, r.id);
      setSalvo(`Etapa ${etapaAnterior} salva no rascunho.`);
      const agora = new Date();
      const hhMm = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setHorarioSalvo(hhMm);
      setStatusSalvamento('salvo');
    });
  }

  function publicar() {
    for (let n = 1; n <= 4; n++) {
      const p = validar(n);
      if (p) {
        setEtapa(n);
        salvarEstadoLocal(v, n, id);
        return setErro(p);
      }
    }
    setErro(null);
    iniciar(async () => {
      const r = await salvarEtapa(corpo(5));
      if (!r.ok) return setErro(r.erro);
      const pub = await publicarRascunho(r.id);
      if (pub && 'erro' in pub) setErro(pub.erro);
      else limparEstadoLocal();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <ol aria-label="Etapas" className="grid grid-cols-5 gap-1.5">
        {ETAPAS.map((nome, i) => (
          <li key={nome} aria-current={etapa === i + 1 ? 'step' : undefined} className="flex flex-col gap-1">
            <span aria-hidden="true" className={`h-1.5 rounded-full transition-colors ${i + 1 <= etapa ? 'bg-combina-primary' : 'bg-combina-border-base'}`} />
            <span className={`hidden text-[11px] font-bold leading-4 md:block ${etapa === i + 1 ? 'text-combina-dark' : 'text-combina-text-muted'}`}>{nome}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-combina-text-muted" aria-live="polite">
          Etapa {etapa} de 5: <span className="text-combina-dark">{ETAPAS[etapa - 1]}</span>
        </p>
        <div aria-live="polite" className="flex min-h-6 items-center">
          {statusSalvamento === 'salvando' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-combina-primary-light px-2.5 py-0.5 text-xs font-semibold text-combina-primary-dark">
              <span className="size-2 motion-safe:animate-ping rounded-full bg-combina-primary" />
              Salvando...
            </span>
          )}
          {statusSalvamento === 'salvo' && horarioSalvo && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-combina-success-bg px-2.5 py-0.5 text-xs font-semibold text-combina-success-text">
              <Icone nome="check" tamanho={14} />
              Rascunho salvo às {horarioSalvo}
            </span>
          )}
        </div>
      </div>

      {rascunho && !salvo ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-combina-info-bg p-3 text-sm text-combina-info-text">
          <span>Rascunho retomado. Você parou na etapa {rascunho.etapaAtual}.</span>
          <form action={descartarRascunho} onSubmit={() => limparEstadoLocal()}>
            <button type="submit" className={`min-h-11 font-bold underline ${foco}`}>Descartar e começar de novo</button>
          </form>
        </div>
      ) : null}
      <Alerta erro={erro ?? undefined} mensagem={!erro && salvo ? salvo : undefined} />

      <section aria-label={ETAPAS[etapa - 1]} className="flex flex-col gap-4 rounded-2xl bg-combina-surface p-5 shadow-card">
        {etapa === 1 ? (
          <>
            <Campo rotulo="Nome do evento" id="nome" required maxLength={120} value={v.nome} onChange={(e) => set('nome', e.target.value)} />
            <Seletor id="tipoEvento" rotulo="Tipo de evento" vazio="Escolha (opcional)" opcoes={TIPOS_EVENTO.map((t): [string, string] => [t, t])} value={v.tipoEvento} onChange={(e) => set('tipoEvento', e.target.value)} />
            <AreaTexto id="descricao" rotulo="Conte um pouco sobre o evento (opcional)" maxLength={2000} value={v.descricao} onChange={(e) => set('descricao', e.target.value)} />
          </>
        ) : null}

        {etapa === 2 ? (
          <>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
              <CaixaMarcar checked={v.semData} onChange={(e) => set('semData', e.target.checked)} />
              Ainda não sei a data
            </label>
            {!v.semData ? (
              <>
                <CampoData rotulo="Data" id="data" required value={v.data} onChange={(val) => set('data', val)} />
                <div className="grid grid-cols-2 gap-3">
                  <CampoHora rotulo="Início" id="horarioInicio" value={v.horarioInicio} onChange={(val) => set('horarioInicio', val)} />
                  <CampoHora rotulo="Fim" id="horarioFim" value={v.horarioFim} onChange={(val) => set('horarioFim', val)} />
                </div>
              </>
            ) : (
              <p className="rounded-xl bg-combina-background p-3 text-sm">Sem data você já pode montar o evento e conversar com fornecedores, mas só consegue publicar com uma data futura.</p>
            )}
          </>
        ) : null}

        {etapa === 3 ? (
          <>
            <CampoLocal
              rotuloCidade="Cidade"
              inicial={v.municipioId ? { codigo: v.municipioId, rotulo: v.cidadeRotulo, bairro: v.bairro } : null}
              aoMudar={(x) => setV((a) => ({ ...a, municipioId: x.municipioId ?? a.municipioId, cidadeRotulo: x.cidadeRotulo || a.cidadeRotulo, bairro: x.bairro }))}
            />
            <Campo rotulo="Endereço (opcional)" id="endereco" maxLength={255} value={v.endereco} onChange={(e) => set('endereco', e.target.value)} ajuda="Só os fornecedores contratados veem o endereço, depois do sinal." />
          </>
        ) : null}

        {etapa === 4 ? (
          <>
            <CampoNumero rotulo="Convidados (estimativa)" id="convidados" min={1} step={10} value={v.convidados} onChange={(val) => set('convidados', val)} />
            <CampoMoeda rotulo="Orçamento total em R$ (opcional)" id="orcamento" value={v.orcamento} onChange={(e) => set('orcamento', e.target.value)} ajuda="Ex.: 15.000,00. Você acompanha quanto já contratou e pagou na página do evento." />
          </>
        ) : null}

        {etapa === 5 ? (
          <>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-semibold">Quais serviços você vai precisar?</legend>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                {Object.entries(CATEGORIAS).map(([chave, rotulo]) => (
                  <label key={chave} className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] px-3 text-sm font-bold has-[:checked]:border-combina-primary has-[:checked]:bg-combina-primary-light ${v.necessidades.includes(chave) ? '' : 'border-combina-border-focus bg-white'}`}>
                    <CaixaMarcar
                      checked={v.necessidades.includes(chave)}
                      onChange={(e) => set('necessidades', e.target.checked ? [...v.necessidades, chave] : v.necessidades.filter((x) => x !== chave))}
                    />
                    {rotulo}
                  </label>
                ))}
              </div>
            </fieldset>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-combina-border-light pt-4 text-sm">
              <dt className="font-semibold text-combina-text-muted">Evento</dt><dd>{v.nome || '—'}{v.tipoEvento ? ` · ${v.tipoEvento}` : ''}</dd>
              <dt className="font-semibold text-combina-text-muted">Quando</dt><dd>{v.semData ? 'Data a definir' : `${v.data ? v.data.split('-').reverse().join('/') : '—'}${v.horarioInicio ? ` às ${v.horarioInicio}` : ''}${v.horarioFim ? ` até ${v.horarioFim}` : ''}`}</dd>
              <dt className="font-semibold text-combina-text-muted">Onde</dt><dd>{v.cidadeRotulo || '—'}{v.bairro ? ` · ${v.bairro}` : ''}</dd>
              <dt className="font-semibold text-combina-text-muted">Convidados</dt><dd>{v.convidados || '—'}</dd>
              <dt className="font-semibold text-combina-text-muted">Orçamento</dt><dd>{valorOrcamento ? formatarBRL(valorOrcamento) : '—'}</dd>
              <dt className="font-semibold text-combina-text-muted">Serviços</dt><dd>{v.necessidades.length ? v.necessidades.map((n) => CATEGORIAS[n as keyof typeof CATEGORIAS]).join(', ') : 'Nenhum marcado'}</dd>
            </dl>
          </>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setErro(null);
            setEtapa((e) => {
              const ant = Math.max(1, e - 1);
              salvarEstadoLocal(v, ant, id);
              return ant;
            });
          }}
          disabled={etapa === 1 || pendente}
          className={`min-h-12 rounded-xl border-[1.5px] border-combina-border-focus bg-white px-5 font-bold disabled:opacity-50 ${foco}`}
        >
          Voltar
        </button>
        {etapa < 5 ? (
          <button type="button" onClick={continuar} disabled={pendente} className={`min-h-12 rounded-xl bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-60 ${foco}`}>
            {pendente ? 'Salvando...' : 'Continuar'}
          </button>
        ) : (
          <button type="button" onClick={publicar} disabled={pendente} className={`min-h-12 rounded-xl bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-60 ${foco}`}>
            {pendente ? 'Publicando...' : 'Publicar evento'}
          </button>
        )}
      </div>
    </div>
  );
}
