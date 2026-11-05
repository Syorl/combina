'use client';

import { AnimatePresence, m } from 'motion/react';
import { useActionState, useState } from 'react';
import { classeBotao, classeBotaoSecundario } from '@/components/ui/blocos';
import { CampoData } from '@/components/ui/campo-data';
import { CampoHora } from '@/components/ui/campo-hora';
import { Alerta, Botao, Campo } from '@/components/ui/campos';
import { CaixaMarcar, EscolhaOculta } from '@/components/ui/controles';
import { Icone } from '@/components/ui/icones';
import { CenaCasamento, CenaCorporativo, CenaFesta } from '@/features/inicio/cenas';
import { CampoLocal } from '@/features/localizacao/campo-local';
import type { EstadoForm } from '@/types/auth';
import { criarPrimeiroEvento } from './actions';

/** Os três grandes ganham cena; os demais tipos ficam em pílulas (todos são rádios do mesmo grupo). */
const GRANDES: Array<[string, string, (p: { className?: string }) => React.ReactNode]> = [
  ['Casamento', 'Meu casamento', CenaCasamento],
  ['Aniversário', 'Meu aniversário', CenaFesta],
  ['Corporativo', 'Evento da empresa', CenaCorporativo],
];
const OUTROS: Array<[string, string]> = [['Formatura', 'Minha formatura'], ['Batizado', 'Batizado'], ['Chá de bebê', 'Chá de bebê'], ['Outro', 'Meu evento']];
const CONVIDADOS: Array<[string, string]> = [['30', 'Até 30'], ['80', '30 a 100'], ['150', '100 a 200'], ['300', 'Mais de 200']];
const PASSOS = ['Tipo', 'Data', 'Lugar'];

/**
 * Onboarding do organizador: 3 passos visuais num formulário só (todos os campos ficam montados, então o envio leva
 * tudo). Avança sem recarregar; o envio cria o evento de verdade (POST /eventos) e abre a jornada dele.
 * A troca de passo desliza 24 px com fade; com movimento reduzido, só fade (MotionConfig do app).
 */
export function PrimeiroEvento({ hoje }: { hoje: string }) {
  const [estado, executar, pendente] = useActionState<EstadoForm, FormData>(criarPrimeiroEvento, {});
  const [passo, setPasso] = useState(0);
  const [direcao, setDirecao] = useState(1);
  const [tipo, setTipo] = useState('');
  const [nome, setNome] = useState('');
  const [semData, setSemData] = useState(false);
  const [data, setData] = useState('');
  const [hora, setHora] = useState('18:00');
  const [convidados, setConvidados] = useState('');
  const [local, setLocal] = useState<{ municipioId: number | null; cidadeRotulo: string; bairro: string }>({ municipioId: null, cidadeRotulo: '', bairro: '' });

  const escolherTipo = (t: string, sugestao: string) => {
    setTipo(t);
    if (!nome || [...GRANDES, ...OUTROS].some(([, s]) => s === nome)) setNome(sugestao);
  };
  const podeAvancar = passo === 0 ? Boolean(tipo && nome.trim()) : passo === 1 ? semData || Boolean(data) : Boolean(local.municipioId);
  const ir = (n: number) => { setDirecao(n > passo ? 1 : -1); setPasso(n); };

  const cartaoTipo = (ativo: boolean) =>
    `flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 bg-combina-surface text-left transition-[border-color,box-shadow] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-combina-primary ${ativo ? 'border-combina-primary shadow-marca' : 'border-transparent shadow-card hover:border-combina-border-focus'}`;
  const pilula = (ativo: boolean) =>
    `inline-flex min-h-11 cursor-pointer items-center rounded-full border-[1.5px] px-4 text-sm font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-combina-primary ${ativo ? 'border-combina-primary bg-combina-primary text-white' : 'border-combina-border-focus bg-combina-surface hover:border-combina-dark'}`;

  return (
    <form action={executar} className="flex flex-col gap-6">
      <ol className="flex gap-2" aria-label="Progresso">
        {PASSOS.map((p, i) => (
          <li key={p} className="flex flex-1 flex-col gap-1.5" aria-current={i === passo ? 'step' : undefined}>
            <span className={`h-1.5 rounded-full transition-colors ${i <= passo ? 'bg-combina-primary' : 'bg-combina-border-base'}`} />
            <span className={`text-xs font-bold ${i === passo ? 'text-combina-dark' : 'text-combina-text-muted'}`}>{i + 1}. {p}{i < passo ? <span className="sr-only"> (feito)</span> : null}</span>
          </li>
        ))}
      </ol>

      <Alerta erro={estado.erro} />

      <div className="relative">
        <AnimatePresence mode="wait" initial={false} custom={direcao}>
          <m.div
            key={passo}
            custom={direcao}
            initial={{ opacity: 0, x: 24 * direcao }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 * direcao, transition: { duration: 0.15 } }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {passo === 0 ? (
              <fieldset className="flex flex-col gap-5">
                <legend className="mb-4 text-[28px] font-extrabold leading-9 tracking-[-0.6px]">Que festa vamos planejar?</legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {GRANDES.map(([t, sugestao, Cena]) => (
                    <label key={t} className={cartaoTipo(tipo === t)}>
                      <EscolhaOculta tipo="radio" name="tipoEscolha" value={t} checked={tipo === t} onChange={() => escolherTipo(t, sugestao)} className="sr-only" />
                      <span className="flex aspect-[16/9] items-center justify-center bg-combina-background px-4 pt-3"><Cena className="h-full w-full" /></span>
                      <span className="flex items-center justify-between gap-2 p-4 text-lg font-extrabold">
                        {t}
                        {tipo === t ? <span className="flex size-6 items-center justify-center rounded-full bg-combina-primary text-white"><Icone nome="check" tamanho={14} /></span> : null}
                      </span>
                    </label>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {OUTROS.map(([t, sugestao]) => (
                    <label key={t} className={pilula(tipo === t)}>
                      <EscolhaOculta tipo="radio" name="tipoEscolha" value={t} checked={tipo === t} onChange={() => escolherTipo(t, sugestao)} className="sr-only" />
                      {t}
                    </label>
                  ))}
                </div>
                {tipo ? <Campo rotulo="Como vamos chamar o evento?" id="nomeVisivel" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} ajuda="Dá para mudar depois." /> : null}
              </fieldset>
            ) : passo === 1 ? (
              <fieldset className="flex flex-col gap-5">
                <legend className="mb-4 text-[28px] font-extrabold leading-9 tracking-[-0.6px]">Quando vai ser?</legend>
                {!semData ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <CampoData rotulo="Data" id="dataVisivel" min={hoje} value={data} onChange={(val) => setData(val)} />
                    <CampoHora rotulo="Horário (opcional)" id="horaVisivel" value={hora} onChange={(val) => setHora(val)} />
                  </div>
                ) : null}
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
                  <CaixaMarcar checked={semData} onChange={(e) => setSemData(e.target.checked)} />
                  Ainda não sei a data
                </label>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-semibold">Quantos convidados, mais ou menos? <span className="font-normal text-combina-text-muted">(opcional)</span></span>
                  <div className="flex flex-wrap gap-2">
                    {CONVIDADOS.map(([v, rotulo]) => (
                      <label key={v} className={pilula(convidados === v)}>
                        <EscolhaOculta tipo="radio" name="convidadosEscolha" value={v} checked={convidados === v} onChange={() => setConvidados(v)} className="sr-only" />
                        {rotulo}
                      </label>
                    ))}
                  </div>
                </div>
              </fieldset>
            ) : (
              <fieldset className="flex flex-col gap-5">
                <legend className="mb-4 text-[28px] font-extrabold leading-9 tracking-[-0.6px]">Onde vai ser?</legend>
                <CampoLocal rotuloCidade="Cidade" comCep={false} ajudaCidade="Mostramos primeiro os fornecedores que atendem aqui." aoMudar={setLocal} />
                <div className="rounded-2xl bg-combina-background p-4 text-sm">
                  <p className="font-extrabold">{nome || 'Seu evento'}</p>
                  <p className="text-combina-text-subtle">
                    {tipo} · {semData || !data ? 'data a definir' : new Date(`${data}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
                    {local.cidadeRotulo ? ` · ${local.bairro ? `${local.bairro}, ` : ''}${local.cidadeRotulo}` : ''}
                  </p>
                </div>
              </fieldset>
            )}
          </m.div>
        </AnimatePresence>
      </div>

      {/* Valores que o servidor lê (os campos visíveis de cada passo desmontam ao trocar de passo). */}
      <input type="hidden" name="tipoEvento" value={tipo} />
      <input type="hidden" name="nome" value={nome} />
      <input type="hidden" name="data" value={semData ? '' : data} />
      <input type="hidden" name="hora" value={semData ? '' : hora} />
      <input type="hidden" name="semData" value={semData ? '1' : ''} />
      <input type="hidden" name="convidadosEstimados" value={convidados} />
      <input type="hidden" name="municipioId" value={local.municipioId ?? ''} />
      <input type="hidden" name="bairro" value={local.bairro} />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-combina-border-light pt-5">
        {passo > 0 ? <button type="button" onClick={() => ir(passo - 1)} className={classeBotaoSecundario}>Voltar</button> : <span />}
        {passo < 2 ? (
          <button type="button" onClick={() => ir(passo + 1)} disabled={!podeAvancar} className={`${classeBotao} disabled:cursor-not-allowed disabled:opacity-50`}>
            Continuar <Icone nome="seta" tamanho={18} />
          </button>
        ) : (
          <Botao carregando={pendente} motivoDesabilitado={podeAvancar ? undefined : 'Escolha a cidade na lista.'}>Criar meu evento</Botao>
        )}
      </div>
    </form>
  );
}
