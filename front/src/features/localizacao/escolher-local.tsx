'use client';

import { useState, useTransition } from 'react';
import { Icone } from '@/components/ui/icones';
import { Alerta } from '@/components/ui/campos';
import { escolherLocal, removerLocal, usarMinhaLocalizacao, type Cidade } from './actions';
import { CampoBairro } from './campo-bairro';
import { CampoCidade } from './campo-cidade';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

/** Tela de localização: GPS (só depois do clique) ou busca de cidade. A escolha vira um cookie com o código IBGE. */
export function EscolherLocal({ voltar, atual }: { voltar: string; atual: string | null }) {
  const [erro, setErro] = useState<string | null>(null);
  const [emAndamento, iniciar] = useTransition();
  const [procurando, setProcurando] = useState(false);
  const [cidade, setCidade] = useState<Cidade | null>(null);
  const [bairro, setBairro] = useState('');

  function aoClicarGps() {
    setErro(null);
    if (!('geolocation' in navigator)) {
      setErro('Seu navegador não permite descobrir a localização. Escolha a cidade na busca.');
      return;
    }
    setProcurando(true);
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        iniciar(async () => {
          const r = await usarMinhaLocalizacao(posicao.coords.latitude, posicao.coords.longitude, voltar);
          if (r?.erro) setErro(r.erro);
          setProcurando(false);
        });
      },
      (falha) => {
        setProcurando(false);
        setErro(falha.code === falha.PERMISSION_DENIED ? 'Sem permissão para usar a localização. Você pode escolher a cidade na busca.' : 'Não foi possível descobrir a sua localização. Escolha a cidade na busca.');
      },
      // Precisão baixa basta (só precisamos da cidade) e economiza bateria.
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Alerta erro={erro ?? undefined} />
      <section aria-labelledby="gps" className="flex flex-col gap-2">
        <h2 id="gps" className="text-lg font-extrabold">Usar minha localização</h2>
        <p className="text-sm text-combina-text-muted">
          Só pedimos a localização depois do seu clique. Usamos para achar a cidade e não guardamos a coordenada.
        </p>
        <button
          type="button"
          onClick={aoClicarGps}
          disabled={procurando || emAndamento}
          className={`inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-xl bg-combina-primary px-5 font-bold text-white hover:bg-combina-primary-hover disabled:opacity-60 ${foco}`}
        >
          <Icone nome="pino" tamanho={18} />
          {procurando || emAndamento ? 'Procurando...' : 'Usar minha localização'}
        </button>
      </section>

      <section aria-labelledby="cidade" className="flex flex-col gap-2 border-t border-combina-border-light pt-5">
        <h2 id="cidade" className="text-lg font-extrabold">Ou escolha a cidade</h2>
        <CampoCidade
          nome="cidade"
          rotulo="Cidade"
          aoEscolher={(c) => {
            setCidade(c);
            setBairro('');
          }}
        />
        {cidade ? (
          <>
            <CampoBairro municipioId={cidade.codigoIbge} valor={bairro} aoMudar={setBairro} ajuda="Opcional: o bairro deixa a lista do mais perto para o mais longe mais precisa." />
            <button
              type="button"
              disabled={emAndamento}
              onClick={() =>
                iniciar(async () => {
                  const r = await escolherLocal(cidade.codigoIbge, cidade.nome, bairro, voltar);
                  if (r?.erro) setErro(r.erro);
                })
              }
              className={`inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-xl bg-combina-primary px-5 font-bold text-white hover:bg-combina-primary-hover disabled:opacity-60 ${foco}`}
            >
              {emAndamento ? 'Salvando...' : `Usar ${cidade.nome}${bairro.trim() ? `, ${bairro.trim()}` : ''}`}
            </button>
          </>
        ) : null}
      </section>

      {atual ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-combina-background px-4 py-3">
          <p className="text-sm">Local atual: <strong>{atual}</strong></p>
          <button
            type="button"
            onClick={() => iniciar(async () => { await removerLocal(voltar); })}
            className={`min-h-11 rounded-xl px-3 text-sm font-bold text-combina-primary-dark underline ${foco}`}
          >
            Limpar local
          </button>
        </div>
      ) : null}
    </div>
  );
}
