'use client';

import { useActionState, useState } from 'react';
import { Secao, Selo, Vazio } from '@/components/ui/blocos';
import {
  advertirFornecedorAgora,
  encerrarOfertaAgora,
  ocultarAvaliacaoAgora,
  pausarFornecedorAgora,
} from './actions';
import type {
  AvaliacaoDenunciada,
  FornecedorAtencao,
  OfertaAtiva,
  PainelQualidadeDados,
} from './tipos';

interface Props {
  dados: PainelQualidadeDados;
}

function ModalAcaoFornecedor({
  fornecedor,
  tipo,
  aoFechar,
}: {
  fornecedor: FornecedorAtencao;
  tipo: 'advertir' | 'pausar';
  aoFechar: () => void;
}) {
  const [estado, acao, pendente] = useActionState(
    async (_: unknown, formData: FormData) => {
      const fn = tipo === 'advertir' ? advertirFornecedorAgora : pausarFornecedorAgora;
      const res = await fn(fornecedor.id, {}, formData);
      if (!res.erro) {
        setTimeout(aoFechar, 800);
      }
      return res;
    },
    null,
  );

  return (
    <form
      action={acao}
      className={`flex flex-col gap-3 rounded-2xl border p-4 text-sm ${
        tipo === 'pausar' ? 'border-combina-danger-text/25 bg-combina-danger-bg' : 'border-combina-warning-text/25 bg-combina-warning-bg'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="font-bold text-combina-dark">
          {tipo === 'advertir' ? 'Advertir' : 'Pausar Agora:'} {fornecedor.nomeComercial}
        </span>
        <button
          type="button"
          onClick={aoFechar}
          className="text-xs font-semibold text-combina-text-muted hover:text-combina-dark"
        >
          Cancelar
        </button>
      </div>
      <p className="text-xs text-combina-text-subtle">
        {tipo === 'advertir'
          ? 'Uma notificação formal de advertência será enviada à conta do fornecedor e registrada em auditoria.'
          : 'A disponibilidade imediata do fornecedor no Agora será encerrada imediatamente.'}
      </p>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-combina-dark">
          Motivo {tipo === 'advertir' ? '(obrigatório)' : '(opcional)'}
        </span>
        <input
          name="motivo"
          type="text"
          required={tipo === 'advertir'}
          maxLength={300}
          placeholder="Ex.: Taxa elevada de recusas e pedidos expirados"
          className="rounded-xl border border-combina-border-focus bg-white px-3 py-2 text-sm text-combina-dark focus:outline-none focus:ring-2 focus:ring-combina-primary"
        />
      </label>
      {estado?.erro ? <p className="text-xs font-bold text-combina-danger-text">{estado.erro}</p> : null}
      {estado?.mensagem ? <p className="text-xs font-bold text-combina-success-text">{estado.mensagem}</p> : null}
      <button
        type="submit"
        disabled={pendente}
        className={`inline-flex min-h-10 items-center justify-center rounded-full px-4 py-2 font-bold text-combina-surface transition disabled:opacity-50 ${
          tipo === 'pausar'
            ? 'bg-combina-danger-text hover:bg-combina-danger-dark'
            : 'bg-combina-warning-text hover:opacity-90'
        }`}
      >
        {pendente
          ? 'Processando...'
          : tipo === 'advertir'
          ? 'Enviar advertência'
          : 'Confirmar e pausar Agora'}
      </button>
    </form>
  );
}

function LinhaAvaliacaoDenunciada({ avaliacao }: { avaliacao: AvaliacaoDenunciada }) {
  const [oculta, setOculta] = useState(Boolean(avaliacao.ocultada));
  const [estado, acao, pendente] = useActionState(
    async (_: unknown, formData: FormData) => {
      const res = await ocultarAvaliacaoAgora(avaliacao.id, {}, formData);
      if (!res.erro) {
        setOculta(true);
      }
      return res;
    },
    null,
  );

  if (oculta) {
    return (
      <li className="rounded-xl bg-combina-background p-3 text-xs text-combina-text-muted">
        Avaliação #{avaliacao.id.slice(0, 8)} ocultada da vitrine pública.
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-combina-border bg-combina-surface p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-combina-dark">★ {avaliacao.nota}/5</span>
          <span className="text-xs text-combina-text-muted">
            {avaliacao.itemNome ? `${avaliacao.itemNome} · ` : ''}Por {avaliacao.autorNome} para {avaliacao.fornecedorNome}
          </span>
        </div>
        <Selo cor="vermelho">Denunciada</Selo>
      </div>

      <p className="rounded-xl bg-combina-background p-2.5 text-xs text-combina-dark">
        &ldquo;{avaliacao.comentario ?? 'Sem comentário em texto'}&rdquo;
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-combina-text-subtle">
        <span>
          <strong>Motivo da denúncia:</strong> {avaliacao.motivoDenuncia ?? 'Avaliação sinalizada para revisão'}
        </span>
        <form action={acao} className="flex items-center gap-2">
          <input type="hidden" name="motivo" value="Moderação admin: violação de diretrizes" />
          {estado?.erro ? <span className="font-bold text-combina-danger-text">{estado.erro}</span> : null}
          <button
            type="submit"
            disabled={pendente}
            className="rounded-full border border-combina-danger-text/40 px-3 py-1 font-bold text-combina-danger-text transition hover:bg-combina-danger-bg disabled:opacity-50"
          >
            {pendente ? 'Ocultando...' : 'Ocultar avaliação'}
          </button>
        </form>
      </div>
    </li>
  );
}

function LinhaOfertaAtiva({ oferta }: { oferta: OfertaAtiva }) {
  const [encerrada, setEncerrada] = useState(false);
  const [_estado, acao, pendente] = useActionState(
    async (_: unknown, formData: FormData) => {
      const res = await encerrarOfertaAgora(oferta.id, {}, formData);
      if (!res.erro) {
        setEncerrada(true);
      }
      return res;
    },
    null,
  );

  if (encerrada) {
    return (
      <tr className="bg-combina-background text-xs text-combina-text-muted">
        <td colSpan={5} className="py-2.5 text-center">
          Oferta &ldquo;{oferta.titulo}&rdquo; encerrada com sucesso.
        </td>
      </tr>
    );
  }

  return (
    <tr className="hover:bg-combina-background/50">
      <td className="py-3 pr-3">
        <div className="flex flex-col">
          <span className="font-bold text-combina-dark">{oferta.titulo}</span>
          <span className="text-xs text-combina-text-muted">{oferta.fornecedorNome}</span>
        </div>
      </td>
      <td className="py-3 pr-3 tabular-nums font-semibold text-combina-dark">
        {oferta.precoPromocional ?? '—'}
      </td>
      <td className="py-3 pr-3">
        {oferta.descontoPercentual ? (
          <Selo cor="verde">{oferta.descontoPercentual}% OFF</Selo>
        ) : (
          <span className="text-xs text-combina-text-muted">—</span>
        )}
      </td>
      <td className="py-3 pr-3 text-xs tabular-nums text-combina-text-subtle">
        Resta {oferta.minutosRestantes} min ({new Date(oferta.validaAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })})
      </td>
      <td className="py-3 text-right">
        <form action={acao} className="inline-block">
          <input type="hidden" name="motivo" value="Encerrada por moderação administrativa" />
          <button
            type="submit"
            disabled={pendente}
            className="rounded-full border border-combina-border-focus px-3 py-1 text-xs font-bold text-combina-text-subtle transition hover:border-combina-danger-text hover:text-combina-danger-text disabled:opacity-50"
          >
            {pendente ? 'Encerrando...' : 'Encerrar oferta'}
          </button>
        </form>
      </td>
    </tr>
  );
}

export function PainelQualidade({ dados }: Props) {
  const [acaoFornecedor, setAcaoFornecedor] = useState<{
    fornecedor: FornecedorAtencao;
    tipo: 'advertir' | 'pausar';
  } | null>(null);

  const fornecedoresAtencao = dados.fornecedoresAtencao ?? [];
  const avaliacoesDenunciadas = dados.avaliacoesItensDenunciadas ?? [];
  const ofertasAtivas = dados.ofertasAtivas ?? [];

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Fornecedores que exigem atenção */}
      <Secao
        titulo={`Fornecedores com alta recusa ou expiração (${fornecedoresAtencao.length})`}
        descricao="Fornecedores com índice problemático de cancelamentos, recusas ou expirações no Agora."
      >
        {acaoFornecedor ? (
          <ModalAcaoFornecedor
            fornecedor={acaoFornecedor.fornecedor}
            tipo={acaoFornecedor.tipo}
            aoFechar={() => setAcaoFornecedor(null)}
          />
        ) : null}

        {fornecedoresAtencao.length === 0 ? (
          <Vazio icone="loja">Nenhum fornecedor com taxas críticas no momento.</Vazio>
        ) : (
          <div tabIndex={0} role="region" aria-label="Tabela de fornecedores com alta recusa ou expiração" className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-combina-primary">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-combina-border-focus text-xs font-bold text-combina-text-subtle">
                <tr>
                  <th className="py-2.5 pr-3">Fornecedor</th>
                  <th className="py-2.5 pr-3">Bairro</th>
                  <th className="py-2.5 pr-3">Pedidos</th>
                  <th className="py-2.5 pr-3">Recusas / Expirações</th>
                  <th className="py-2.5 pr-3">Taxa de problema</th>
                  <th className="py-2.5 text-right">Moderação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-combina-border-light">
                {fornecedoresAtencao.map((f) => (
                  <tr key={f.id} className="hover:bg-combina-background/50">
                    <td className="py-3 pr-3 font-bold text-combina-dark">
                      {f.nomeComercial}
                    </td>
                    <td className="py-3 pr-3 text-combina-text-subtle">
                      {f.bairroNome ?? '—'}
                    </td>
                    <td className="py-3 pr-3 tabular-nums text-combina-text-muted">
                      {f.totalPedidos}
                    </td>
                    <td className="py-3 pr-3 tabular-nums font-semibold text-combina-danger-text">
                      {f.totalRecusas} recusas / {f.totalExpiracoes} expirações
                    </td>
                    <td className="py-3 pr-3">
                      <Selo cor={f.taxaProblemaPct > 30 ? 'vermelho' : 'amarelo'}>
                        {f.taxaProblemaPct.toFixed(1)}%
                      </Selo>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAcaoFornecedor({ fornecedor: f, tipo: 'advertir' })}
                          className="rounded-full border border-combina-warning-text/40 px-2.5 py-1 text-xs font-bold text-combina-warning-text transition hover:bg-combina-warning-bg"
                        >
                          Advertir
                        </button>
                        <button
                          type="button"
                          onClick={() => setAcaoFornecedor({ fornecedor: f, tipo: 'pausar' })}
                          className="rounded-full border border-combina-danger-text/40 px-2.5 py-1 text-xs font-bold text-combina-danger-text transition hover:bg-combina-danger-bg"
                        >
                          Pausar Agora
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>

      {/* 2. Avaliações denunciadas de itens */}
      <Secao
        titulo={`Avaliações de itens denunciadas (${avaliacoesDenunciadas.length})`}
        descricao="Denúncias registradas por usuários ou fornecedores para revisão e ocultação preventiva."
      >
        {avaliacoesDenunciadas.length === 0 ? (
          <Vazio icone="escudo">Nenhuma avaliação denunciada pendente de moderação.</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {avaliacoesDenunciadas.map((a) => (
              <LinhaAvaliacaoDenunciada key={a.id} avaliacao={a} />
            ))}
          </ul>
        )}
      </Secao>

      {/* 3. Ofertas relâmpago ativas */}
      <Secao
        titulo={`Ofertas relâmpago ativas (${ofertasAtivas.length})`}
        descricao="Promoções temporárias atualmente visíveis na vitrine do Combina Agora."
      >
        {ofertasAtivas.length === 0 ? (
          <Vazio icone="caixa">Nenhuma oferta relâmpago ativa no momento.</Vazio>
        ) : (
          <div tabIndex={0} role="region" aria-label="Tabela de ofertas relâmpago ativas" className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-combina-primary">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-combina-border-focus text-xs font-bold text-combina-text-subtle">
                <tr>
                  <th className="py-2.5 pr-3">Oferta / Fornecedor</th>
                  <th className="py-2.5 pr-3">Preço</th>
                  <th className="py-2.5 pr-3">Desconto</th>
                  <th className="py-2.5 pr-3">Validade</th>
                  <th className="py-2.5 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-combina-border-light">
                {ofertasAtivas.map((o) => (
                  <LinhaOfertaAtiva key={o.id} oferta={o} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>
    </div>
  );
}
