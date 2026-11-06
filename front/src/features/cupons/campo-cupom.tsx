'use client';

import { useEffect, useState, useTransition } from 'react';
import { Icone } from '@/components/ui/icones';
import { formatarBRL } from '@/lib/formatar';
import { aplicarCupomAgora, aplicarCupomProposta, meusCupons, type Cupom, type PreviaCupom } from './actions';

/**
 * Campo "Tenho um cupom" do carrinho do Agora (ou do aceite de proposta). Mostra a prévia que o servidor calculou;
 * quem vale de verdade é o servidor ao fechar o pedido. Se o subtotal mudar, a prévia é refeita.
 */
export function CampoCupom({
  contexto,
  perfilFornecedorId,
  propostaId,
  subtotal,
  aoMudar,
}: {
  contexto: 'AGORA' | 'PROPOSTAS';
  perfilFornecedorId?: string;
  propostaId?: string;
  /** Agora: subtotal do carrinho em reais ("80.00"). */
  subtotal?: string;
  /** Avisa o código aplicado (ou null) e o desconto, para o total e para o pedido. */
  aoMudar: (aplicado: { codigo: string; desconto: string } | null) => void;
}) {
  const [codigo, setCodigo] = useState('');
  const [previa, setPrevia] = useState<PreviaCupom | null>(null);
  const [erro, setErro] = useState<string | undefined>();
  const [ganhos, setGanhos] = useState<Cupom[]>([]);
  const [pendente, iniciar] = useTransition();

  useEffect(() => {
    if (contexto !== 'AGORA') return;
    let vivo = true;
    void meusCupons().then((c) => vivo && setGanhos(c.filter((x) => x.escopo !== 'PROPOSTAS')));
    return () => {
      vivo = false;
    };
  }, [contexto]);

  const aplicar = (texto: string) =>
    iniciar(async () => {
      setErro(undefined);
      const r = contexto === 'AGORA' ? await aplicarCupomAgora(texto, perfilFornecedorId ?? '', subtotal ?? '0') : await aplicarCupomProposta(texto, propostaId ?? '');
      if (!r.ok) {
        setPrevia(null);
        aoMudar(null);
        setErro(r.erro);
        return;
      }
      setPrevia(r.dados);
      aoMudar({ codigo: r.dados.codigo, desconto: r.dados.desconto });
    });

  // Carrinho mudou: refaz a prévia do cupom já aplicado.
  useEffect(() => {
    if (!previa || contexto !== 'AGORA') return;
    const t = setTimeout(() => aplicar(previa.codigo), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refaz só quando o subtotal muda
  }, [subtotal]);

  function remover() {
    setPrevia(null);
    setCodigo('');
    setErro(undefined);
    aoMudar(null);
  }

  if (previa) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-combina-success-bg px-4 py-3 text-combina-success-text">
        <p className="min-w-0 text-sm font-bold">
          <Icone nome="check" tamanho={16} className="mr-1.5 inline" />
          Cupom <span className="tabular-nums">{previa.codigo}</span>: {previa.descricao} (−{formatarBRL(previa.desconto)})
        </p>
        <button type="button" onClick={remover} className="min-h-11 shrink-0 rounded-full px-3 text-sm font-bold underline">Remover</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (codigo.trim().length >= 4) aplicar(codigo);
        }}
        className="flex items-end gap-2"
      >
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-bold" htmlFor="campo-cupom">
          Tem um cupom?
          <input
            id="campo-cupom"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16))}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="CÓDIGO"
            aria-describedby={erro ? 'campo-cupom-erro' : undefined}
            className="rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base font-semibold uppercase tracking-wider"
          />
        </label>
        <button type="submit" disabled={pendente || codigo.trim().length < 4} className="inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-combina-border-focus bg-white px-5 font-bold text-combina-dark hover:bg-combina-background disabled:opacity-50">
          {pendente ? 'Aplicando...' : 'Aplicar'}
        </button>
      </form>
      {erro ? <p id="campo-cupom-erro" role="alert" className="text-sm font-semibold text-combina-danger-text">{erro}</p> : null}
      {ganhos.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Seus cupons">
          <span className="text-xs font-bold text-combina-text-muted">Seus cupons:</span>
          {ganhos.map((c) => (
            <button key={c.id} type="button" onClick={() => aplicar(c.codigo)} className="min-h-11 rounded-full bg-combina-primary-light px-4 text-sm font-bold text-combina-primary-dark">
              {c.codigo} · {c.tipo === 'PERCENTUAL' ? `${Number(c.valor)}%` : formatarBRL(c.valor)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
