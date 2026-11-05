import Link from 'next/link';
import { Dados, Secao, Selo, Vazio } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { verificarFornecedor } from '@/features/admin/actions';
import { decidirVerificacao } from '@/features/verificacao/actions';
import { FormDecisaoVerificacao } from '@/features/verificacao/form-decisao';
import { chamarApi } from '@/lib/api';
import { ehUuid, formatarCnpj, formatarData } from '@/lib/formatar';
import type {
  FornecedorPublico,
  ItemFilaAdmin,
  Pagina as PaginaApi,
  PerfilFornecedor,
  RegistroAuditoria,
} from '@/types/dominio';

export async function carregarLojasDosPedidos(itens: ItemFilaAdmin[]): Promise<Record<string, FornecedorPublico>> {
  const ids = Array.from(
    new Set(
      itens
        .map((i) => (typeof i.dados?.perfilFornecedorId === 'string' ? i.dados.perfilFornecedorId : ''))
        .filter((id) => ehUuid(id)),
    ),
  );
  const pares = await Promise.all(
    ids.map(async (id) => {
      const r = await chamarApi<FornecedorPublico>(`/fornecedores/${id}`);
      return [id, r.ok && r.dados ? r.dados : null] as const;
    }),
  );
  const mapa: Record<string, FornecedorPublico> = {};
  for (const [id, loja] of pares) {
    if (loja) mapa[id] = loja;
  }
  return mapa;
}

export function CartaoPedidoVerificacao({
  item,
  loja,
}: {
  item: ItemFilaAdmin;
  loja?: FornecedorPublico | null;
}) {
  const dados = item.dados ?? {};
  const perfilFornecedorId = typeof dados.perfilFornecedorId === 'string' && ehUuid(dados.perfilFornecedorId)
    ? dados.perfilFornecedorId
    : undefined;
  const cnpj = typeof dados.cnpj === 'string' ? dados.cnpj : '';
  const razaoSocial = typeof dados.razaoSocial === 'string' ? dados.razaoSocial : '—';
  const telefone = typeof dados.telefoneVerificado === 'string' ? dados.telefoneVerificado : '—';
  const comprovante =
    typeof dados.comprovanteEnderecoDescricao === 'string'
      ? dados.comprovanteEnderecoDescricao
      : (item.descricao ?? '—');
  const fotos = loja?.fotos ?? [];
  const nomeLoja = loja?.nomeComercial ?? item.titulo.replace(/^Verificação\s*·\s*/i, '');

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-combina-border-base bg-combina-surface p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Selo cor="amarelo">Pedido de verificação</Selo>
          <span className="text-xs text-combina-text-muted">
            {item.protocolo} · Enviado em {formatarData(item.criadoEm)}
          </span>
        </div>
        {perfilFornecedorId ? (
          <Link
            href={`/fornecedores/loja/${perfilFornecedorId}`}
            className="text-xs font-bold text-combina-primary-dark underline focus-visible:outline-2 focus-visible:outline-combina-primary"
          >
            Ver página da loja
          </Link>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="text-base font-extrabold text-combina-dark">{nomeLoja}</h3>
        {loja ? (
          <p className="text-xs text-combina-text-subtle">
            {loja.cidade}/{loja.uf}
            {loja.bairro ? ` · ${loja.bairro}` : ''} · Raio de atendimento: {loja.raioAtendimentoKm} km
          </p>
        ) : null}
      </div>

      <Dados
        itens={[
          ['CNPJ', <span key="cnpj" className="font-mono font-semibold">{formatarCnpj(cnpj)}</span>],
          ['Razão social', razaoSocial],
          ['Telefone verificado', telefone],
          ['Comprovante de endereço', comprovante],
          [
            'Solicitante',
            item.solicitante?.nome
              ? `${item.solicitante.nome}${item.solicitante.email ? ` (${item.solicitante.email})` : ''}`
              : '—',
          ],
          ...(loja
            ? ([
                ['Dados da loja', loja.descricao || '—'],
                ['Avaliações na vitrine', `${loja.totalAvaliacoes} (${loja.notaMedia ?? 'sem média'})`],
              ] as Array<[string, React.ReactNode]>)
            : []),
        ]}
      />

      <div className="flex flex-col gap-2 rounded-xl border border-combina-border-base bg-combina-background p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-combina-text-muted">
            <Icone nome="camera" tamanho={15} />
            Fotos do portfólio ({fotos.length})
          </span>
          <Selo cor={fotos.length >= 3 ? 'verde' : 'amarelo'}>
            {fotos.length >= 3 ? 'Requisito mínimo atingido (3+)' : `${fotos.length} de 3 fotos`}
          </Selo>
        </div>
        {fotos.length === 0 ? (
          <p className="text-xs text-combina-text-muted">
            As fotos públicas da loja estão vinculadas ao cadastro do fornecedor (mínimo de 3 fotos com descrição exigido pela API).
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {fotos.slice(0, 6).map((f) => (
              <li
                key={f.id}
                className="flex flex-col gap-1.5 overflow-hidden rounded-xl border border-combina-border-base bg-combina-surface p-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={f.urlMiniatura || f.url}
                  alt={f.descricaoAlt}
                  loading="lazy"
                  className="h-28 w-full rounded-lg bg-combina-background object-cover"
                />
                <p className="line-clamp-2 text-xs font-medium text-combina-dark">{f.descricaoAlt}</p>
                {f.tipoEvento ? <span className="text-[11px] text-combina-text-muted">{f.tipoEvento}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <FormDecisaoVerificacao
        acao={decidirVerificacao.bind(null, item.id)}
        acaoVerificar={perfilFornecedorId ? verificarFornecedor.bind(null, perfilFornecedorId) : undefined}
        nomeLoja={nomeLoja}
      />
    </div>
  );
}

interface ItemHistoricoVerificacao {
  id: string;
  fornecedorNome: string;
  fornecedorLocal?: string;
  status: 'APROVADO' | 'REJEITADO';
  motivo?: string | null;
  atorNome: string;
  criadoEm: string;
}

export async function SecaoVerificacaoFornecedores() {
  const [filaRes, audVerificadoRes, audDecididaRes, fornecedoresAprovadosRes] = await Promise.all([
    chamarApi<PaginaApi<ItemFilaAdmin>>('/admin/fila', { query: { tipo: 'VERIFICACAO', limite: 50 } }),
    chamarApi<PaginaApi<RegistroAuditoria>>('/admin/auditoria', { query: { acao: 'ADMIN_FORNECEDOR_VERIFICADO', porPagina: 25 } }),
    chamarApi<PaginaApi<RegistroAuditoria>>('/admin/auditoria', { query: { acao: 'ADMIN_VERIFICACAO_DECIDIDA', porPagina: 25 } }),
    chamarApi<PaginaApi<PerfilFornecedor>>('/admin/fornecedores', { query: { status: 'APROVADO', porPagina: 50 } }),
  ]);

  const pedidos = filaRes.ok && filaRes.dados ? filaRes.dados.dados : [];
  const lojasPorId = await carregarLojasDosPedidos(pedidos);

  const fornecedoresAprovados =
    fornecedoresAprovadosRes.ok && fornecedoresAprovadosRes.dados ? fornecedoresAprovadosRes.dados.dados : [];
  const mapaFornecedores = new Map<string, PerfilFornecedor>();
  for (const f of fornecedoresAprovados) mapaFornecedores.set(f.id, f);

  const registrosAuditoria = [
    ...(audVerificadoRes.ok && audVerificadoRes.dados ? audVerificadoRes.dados.dados : []),
    ...(audDecididaRes.ok && audDecididaRes.dados ? audDecididaRes.dados.dados : []),
  ].sort((a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime());

  const historico: ItemHistoricoVerificacao[] = [];
  const fornecedoresJaNoHistorico = new Set<string>();

  for (const reg of registrosAuditoria) {
    const perfilId =
      typeof reg.detalhes?.perfilFornecedorId === 'string'
        ? reg.detalhes.perfilFornecedorId
        : (reg.alvoId ?? '');
    if (perfilId && reg.acao === 'ADMIN_VERIFICACAO_DECIDIDA' && reg.detalhes?.status === 'APROVADO' && fornecedoresJaNoHistorico.has(perfilId)) {
      continue;
    }
    if (perfilId) fornecedoresJaNoHistorico.add(perfilId);
    const forn = perfilId ? mapaFornecedores.get(perfilId) : undefined;
    const status = reg.detalhes?.status === 'REJEITADO' ? 'REJEITADO' : 'APROVADO';
    historico.push({
      id: reg.id,
      fornecedorNome: forn ? forn.nomeComercial : `Fornecedor ${perfilId ? `#${perfilId.slice(0, 8)}` : ''}`.trim(),
      fornecedorLocal: forn ? `${forn.cidade}/${forn.uf}` : undefined,
      status,
      motivo: typeof reg.detalhes?.motivoRejeicao === 'string' ? reg.detalhes.motivoRejeicao : null,
      atorNome: reg.atorNome ?? 'Equipe Combina',
      criadoEm: reg.criadoEm,
    });
  }

  for (const forn of fornecedoresAprovados) {
    if (forn.verificado && !fornecedoresJaNoHistorico.has(forn.id)) {
      historico.push({
        id: `verificado-${forn.id}`,
        fornecedorNome: forn.nomeComercial,
        fornecedorLocal: `${forn.cidade}/${forn.uf}`,
        status: 'APROVADO',
        atorNome: 'Equipe Combina',
        criadoEm: '',
      });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Secao
        titulo={`Pedidos de verificação (${pedidos.length})`}
        acao={<Selo cor={pedidos.length > 0 ? 'amarelo' : 'verde'}>{pedidos.length === 1 ? '1 pendente' : `${pedidos.length} pendentes`}</Selo>}
      >
        {pedidos.length === 0 ? (
          <Vazio icone="escudo">Nenhum pedido de verificação aguardando análise no momento.</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {pedidos.map((p) => {
              const idLoja = typeof p.dados?.perfilFornecedorId === 'string' ? p.dados.perfilFornecedorId : '';
              return (
                <li key={p.id}>
                  <CartaoPedidoVerificacao item={p} loja={lojasPorId[idLoja]} />
                </li>
              );
            })}
          </ul>
        )}
      </Secao>

      <Secao
        titulo="Histórico de verificações"
        acao={<Selo cor="cinza">{historico.length} {historico.length === 1 ? 'registro' : 'registros'}</Selo>}
      >
        {historico.length === 0 ? (
          <p className="text-sm text-combina-text-muted">Nenhuma verificação registrada até o momento.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {historico.map((h) => (
              <li
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-combina-border-base bg-combina-background px-3.5 py-2.5 text-sm"
              >
                <div className="flex flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-combina-dark">{h.fornecedorNome}</span>
                    {h.fornecedorLocal ? <span className="text-xs text-combina-text-muted">{h.fornecedorLocal}</span> : null}
                    <Selo cor={h.status === 'APROVADO' ? 'verde' : 'vermelho'}>
                      {h.status === 'APROVADO' ? 'Verificado' : 'Rejeitado'}
                    </Selo>
                  </div>
                  {h.motivo ? <p className="text-xs text-combina-text-subtle">Motivo: {h.motivo}</p> : null}
                </div>
                <span className="text-xs text-combina-text-muted">
                  Por {h.atorNome}{h.criadoEm ? ` · ${formatarData(h.criadoEm)}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </div>
  );
}
