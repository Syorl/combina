import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Selo, Vazio, classeBotao, classeBotaoSecundario } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { SeloNota } from '@/components/ui/selo-nota';
import { chamarApi } from '@/lib/api';
import { STATUS_CONTRATACAO, STATUS_SOLICITACAO, formatarBRL, formatarData } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type { Contratacao, Pagina as PaginaApi, Solicitacao } from '@/types/dominio';

export const metadata = { title: 'Pedidos' };

type Cor = 'verde' | 'amarelo' | 'vermelho' | 'cinza' | 'azul' | 'terracota';

interface Pedido {
  id: string;
  href: string;
  fornecedor: {
    id: string;
    nome: string;
    logoUrl?: string | null;
    notaMedia?: number | null;
    totalAvaliacoes?: number;
    novoNoCombina?: boolean;
  };
  titulo: string;
  detalhe: string;
  status: string;
  cor: Cor;
  data: string;
  /** Data do evento, que vai no canhoto do ingresso. */
  dataEvento: string;
  emAndamento: boolean;
  avaliar: boolean;
}

const COR_SOLICITACAO: Record<Solicitacao['status'], Cor> = { PENDENTE: 'amarelo', RESPONDIDA: 'terracota', RECUSADA: 'vermelho', CANCELADA: 'cinza', CONTRATADA: 'verde' };
const COR_CONTRATACAO: Record<Contratacao['status'], Cor> = { PRE_RESERVADA: 'amarelo', ATIVA: 'verde', CANCELADA: 'vermelho', EXPIRADA: 'cinza' };

function deContratacao(c: Contratacao): Pedido {
  const passou = new Date(c.evento.data) < new Date();
  const jaAvaliou = c.avaliacoes.some((a) => a.autor === 'ORGANIZADOR');
  const ativa = c.status === 'PRE_RESERVADA' || c.status === 'ATIVA';
  const status = c.status === 'ATIVA' && passou ? 'Evento realizado' : c.status === 'PRE_RESERVADA' && !c.sinalPagoEm ? 'Aguardando o sinal' : STATUS_CONTRATACAO[c.status];
  return {
    id: `c-${c.id}`,
    href: `/organizador/contratacoes/${c.id}`,
    fornecedor: {
      id: c.perfilFornecedor.id,
      nome: c.perfilFornecedor.nomeComercial,
      logoUrl: c.perfilFornecedor.logoUrl,
      notaMedia: c.perfilFornecedor.notaMedia,
      totalAvaliacoes: c.perfilFornecedor.totalAvaliacoes,
      novoNoCombina: c.perfilFornecedor.novoNoCombina,
    },
    titulo: c.evento.nome,
    detalhe: `${formatarData(c.evento.data, false)}, ${formatarBRL(c.valor)}`,
    status,
    cor: c.status === 'ATIVA' && passou ? 'azul' : COR_CONTRATACAO[c.status],
    data: c.evento.data,
    dataEvento: c.evento.data,
    emAndamento: ativa && !passou,
    avaliar: c.status === 'ATIVA' && passou && !jaAvaliou,
  };
}

function deSolicitacao(s: Solicitacao): Pedido | null {
  // O pedido que virou contratação aparece como contratação.
  if (s.status === 'CONTRATADA' || !s.perfilFornecedor) return null;
  return {
    id: `s-${s.id}`,
    href: `/organizador/solicitacoes/${s.id}`,
    fornecedor: {
      id: s.perfilFornecedor.id,
      nome: s.perfilFornecedor.nomeComercial,
      notaMedia: s.perfilFornecedor.notaMedia,
      totalAvaliacoes: s.perfilFornecedor.totalAvaliacoes,
      novoNoCombina: s.perfilFornecedor.novoNoCombina,
    },
    titulo: s.evento.nome,
    detalhe: `Pedido de orçamento de ${formatarData(s.criadoEm, false)}`,
    status: STATUS_SOLICITACAO[s.status],
    cor: COR_SOLICITACAO[s.status],
    data: s.criadoEm,
    dataEvento: s.evento.data,
    emAndamento: s.status === 'PENDENTE' || s.status === 'RESPONDIDA',
    avaliar: false,
  };
}

const ABAS = [
  ['andamento', 'Em andamento'],
  ['historico', 'Histórico'],
] as const;

/**
 * Pedidos do organizador: abas "Em andamento" e "Histórico" e um ingresso por pedido (data do evento no canhoto,
 * status colorido e as ações no próprio ingresso: Acompanhar, Avaliar, Pedir de novo). Junta orçamentos e contratações.
 */
export default async function Pedidos({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  await exigirUsuario('ORGANIZADOR');
  const aba = (await searchParams).aba === 'historico' ? 'historico' : 'andamento';
  const [contratacoes, solicitacoes] = await Promise.all([
    chamarApi<PaginaApi<Contratacao>>('/contratacoes', { query: { porPagina: 50 } }),
    chamarApi<PaginaApi<Solicitacao>>('/solicitacoes/enviadas', { query: { porPagina: 50 } }),
  ]);
  const falhou = !contratacoes.ok && !solicitacoes.ok;
  const todos = [
    ...(contratacoes.ok ? (contratacoes.dados?.dados ?? []) : []).map(deContratacao),
    ...(solicitacoes.ok ? (solicitacoes.dados?.dados ?? []) : []).map(deSolicitacao).filter((p): p is Pedido => Boolean(p)),
  ];
  const andamento = todos.filter((p) => p.emAndamento).sort((a, b) => a.data.localeCompare(b.data));
  const historico = todos.filter((p) => !p.emAndamento).sort((a, b) => b.data.localeCompare(a.data));
  const lista = aba === 'andamento' ? andamento : historico;
  const contagem = { andamento: andamento.length, historico: historico.length };

  return (
    <Pagina
      titulo="Pedidos"
      acoes={
        <Link href="/conversas" className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-combina-primary-dark hover:bg-combina-primary-light">
          <Icone nome="mensagem" tamanho={18} /> Conversas
        </Link>
      }
    >
      <nav aria-label="Situação dos pedidos" className="flex gap-1 rounded-full border border-combina-border-base bg-combina-background p-1 md:self-start">
        {ABAS.map(([chave, rotulo]) => {
          const atual = chave === aba;
          return (
            <Link
              key={chave}
              href={chave === 'andamento' ? '/organizador/pedidos' : '/organizador/pedidos?aba=historico'}
              aria-current={atual ? 'page' : undefined}
              className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-5 text-sm transition-colors md:flex-none ${atual ? 'bg-combina-surface font-semibold text-combina-dark ring-1 ring-combina-border-base' : 'font-semibold text-combina-text-subtle hover:text-combina-dark'}`}
            >
              {rotulo}
              <span className="tabular-nums text-combina-text-muted">{contagem[chave]}</span>
            </Link>
          );
        })}
      </nav>

      {falhou ? (
        <Vazio icone="alerta">Não foi possível carregar os pedidos agora. Puxe a tela para baixo para tentar de novo.</Vazio>
      ) : lista.length === 0 ? (
        aba === 'andamento' ? (
          <Vazio icone="documento" acao={<Link href="/organizador/marketplace" className={classeBotao}>Buscar fornecedores</Link>}>
            Nenhum pedido em andamento. Peça orçamentos a fornecedores e acompanhe tudo por aqui.
          </Vazio>
        ) : (
          <Vazio icone="documento">Os pedidos concluídos, recusados e cancelados aparecem aqui.</Vazio>
        )
      ) : (
        <ul aria-label={aba === 'andamento' ? 'Pedidos em andamento' : 'Histórico de pedidos'} className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
          {lista.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 rounded-[24px] bg-combina-surface p-4 shadow-card">
              <div className="flex items-start gap-3">
                <LogoFornecedor logoUrl={p.fornecedor.logoUrl} tamanho="size-12" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-bold">{p.fornecedor.nome}</span>
                    {p.fornecedor.totalAvaliacoes !== undefined || p.fornecedor.novoNoCombina !== undefined ? (
                      <SeloNota
                        media={p.fornecedor.notaMedia}
                        total={p.fornecedor.totalAvaliacoes}
                        novoNoCombina={p.fornecedor.novoNoCombina}
                        modo="mini"
                      />
                    ) : null}
                  </span>
                  <span className="truncate text-sm text-combina-text-subtle">{p.titulo}</span>
                  <span className="truncate text-[13px] text-combina-text-muted">{p.detalhe}</span>
                </div>
                <Selo cor={p.cor}>{p.status}</Selo>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-combina-border-light pt-3">
                {p.avaliar ? (
                  <Link href={`${p.href}#avaliacao`} className={`${classeBotao} min-h-11 flex-1 px-4 text-sm`}>
                    <Icone nome="estrela" tamanho={16} /> Avaliar
                  </Link>
                ) : null}
                {p.emAndamento ? (
                  <Link href={p.href} className={`${classeBotao} min-h-11 flex-1 px-4 text-sm`}>Acompanhar</Link>
                ) : (
                  <Link href={`/organizador/marketplace/${p.fornecedor.id}`} className={`${p.avaliar ? classeBotaoSecundario : classeBotao} min-h-11 flex-1 px-4 text-sm`}>
                    <Icone nome="repetir" tamanho={16} /> Pedir de novo
                  </Link>
                )}
                {!p.emAndamento ? (
                  <Link href={p.href} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold text-combina-primary-dark hover:bg-combina-primary-light">Detalhes</Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  );
}
