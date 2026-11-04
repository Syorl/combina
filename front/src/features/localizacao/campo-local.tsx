'use client';

import { useState } from 'react';
import { classeCampo } from '@/components/ui/campos';
import { buscarCep } from './actions';
import { CampoBairro } from './campo-bairro';
import { CampoCidade } from './campo-cidade';

interface Props {
  rotuloCidade: string;
  inicial?: { codigo: number; rotulo: string; bairro?: string } | null;
  ajudaCidade?: string;
  /** Mostra o campo de CEP, que preenche cidade e bairro. O CEP e o logradouro não são enviados nem guardados. */
  comCep?: boolean;
  /** Avisa o formulário pai (ex.: assistente com estado próprio) quando cidade ou bairro mudam. */
  aoMudar?: (v: { municipioId: number | null; cidadeRotulo: string; bairro: string }) => void;
}

const mascaraCep = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

/** Cidade + bairro (e CEP opcional que preenche os dois). A cidade segue valendo só se escolhida da lista. */
export function CampoLocal({ rotuloCidade, inicial, ajudaCidade, comCep = true, aoMudar }: Props) {
  const [cidade, setCidade] = useState<{ codigo: number; rotulo: string } | null>(inicial ? { codigo: inicial.codigo, rotulo: inicial.rotulo } : null);
  const [versao, setVersao] = useState(0); // remonta o campo de cidade quando o CEP a preenche
  const [bairro, setBairro] = useState(inicial?.bairro ?? '');
  const [cep, setCep] = useState('');
  const [estado, setEstado] = useState<{ carregando: boolean; erro?: string; ok?: string }>({ carregando: false });

  const mudou = (municipioId: number | null, cidadeRotulo: string, b: string) => aoMudar?.({ municipioId, cidadeRotulo, bairro: b });

  async function consultar(valor: string) {
    setEstado({ carregando: true });
    const r = await buscarCep(valor);
    if (!r.endereco) return setEstado({ carregando: false, erro: r.erro });
    const rotulo = `${r.endereco.cidade}, ${r.endereco.uf}`;
    setCidade({ codigo: r.endereco.codigoIbge, rotulo });
    setVersao((n) => n + 1);
    setBairro(r.endereco.bairro);
    mudou(r.endereco.codigoIbge, rotulo, r.endereco.bairro);
    setEstado({ carregando: false, ok: `Encontramos ${rotulo}${r.endereco.bairro ? `, bairro ${r.endereco.bairro}` : ''}. Você pode trocar o bairro.` });
  }

  return (
    <>
      {comCep ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="cep" className="text-sm font-semibold text-combina-dark">CEP (opcional)</label>
          <input
            id="cep"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="00000-000"
            maxLength={9}
            aria-describedby="cep-ajuda"
            aria-busy={estado.carregando}
            value={cep}
            onChange={(e) => {
              const v = mascaraCep(e.target.value);
              setCep(v);
              setEstado({ carregando: false });
              if (v.length === 9) void consultar(v);
            }}
            className={classeCampo}
          />
          <p id="cep-ajuda" role={estado.erro ? 'alert' : 'status'} className={`text-[13px] leading-[18px] ${estado.erro ? 'font-medium text-combina-danger-text' : 'text-combina-text-muted'}`}>
            {estado.carregando ? 'Buscando o CEP...' : (estado.erro ?? estado.ok ?? 'Preenche a cidade e o bairro. Não guardamos o CEP nem a rua.')}
          </p>
        </div>
      ) : null}
      <CampoCidade
        key={versao}
        nome="municipioId"
        rotulo={rotuloCidade}
        obrigatorio
        inicial={cidade}
        ajuda={ajudaCidade}
        aoEscolher={(c) => {
          const rotulo = `${c.nome}, ${c.uf}`;
          setCidade({ codigo: c.codigoIbge, rotulo });
          setBairro('');
          mudou(c.codigoIbge, rotulo, '');
        }}
      />
      <CampoBairro
        municipioId={cidade?.codigo ?? null}
        valor={bairro}
        aoMudar={(t) => {
          setBairro(t);
          mudou(cidade?.codigo ?? null, cidade?.rotulo ?? '', t);
        }}
      />
    </>
  );
}
