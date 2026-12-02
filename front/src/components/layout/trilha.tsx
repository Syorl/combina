'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { lembrarPagina } from '@/lib/recentes';
import { CabecalhoSecundario } from './cabecalho-secundario';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Nomes dos trechos da URL que viram migalha. Trechos sem nome aqui (ex.: `gastos`, sem página própria) ficam de fora. */
const ROTULOS: Record<string, string> = {
  eventos: 'Meus eventos',
  marketplace: 'Fornecedores',
  favoritos: 'Favoritos',
  contratacoes: 'Contratações',
  solicitacoes: 'Pedidos',
  servicos: 'Serviços',
  pacotes: 'Pacotes',
  agenda: 'Agenda',
  perfil: 'Minha loja',
  portfolio: 'Portfólio',
  avaliacoes: 'Avaliações',
  financeiro: 'Financeiro',
  metricas: 'Métricas',
  verificacao: 'Verificação',
  'pedidos-mudanca-data': 'Mudança de data',
  cronograma: 'Cronograma',
  orcamento: 'Orçamento',
  tarefas: 'Tarefas',
  equipe: 'Equipe',
  comparar: 'Comparar',
  editar: 'Editar',
  'mudar-data': 'Mudar a data',
  'dia-d': 'Dia D',
  novo: 'Novo',
  substitutos: 'Substitutos',
  contrato: 'Contrato',
  conta: 'Minha conta',
  seguranca: 'Segurança',
  notificacoes: 'Notificações',
  privacidade: 'Privacidade',
  pagamentos: 'Pagamentos',
  senha: 'Senha',
  ocorrencias: 'Ocorrências',
  denuncias: 'Denúncias',
  fila: 'Fila',
  fornecedores: 'Fornecedores',
  usuarios: 'Usuários',
  auditoria: 'Auditoria',
  convidados: 'Convidados',
  checkin: 'Check-in',
  cupons: 'Cupons',
  agora: 'Agora',
  pedidos: 'Pedidos',
  grupos: 'Grupos',
};

/*
 * Nomes de páginas de detalhe (ex.: o nome do evento em /organizador/eventos/<id>), lembrados na sessão da aba para
 * as migalhas das subpáginas dizerem "Meus eventos › Casamento › Orçamento" em vez de "Detalhes".
 */
const CHAVE_NOMES = 'combina:nomes-trilha';
const MAX_NOMES = 60;
let nomes: Record<string, string> | null = null;
const ouvintes = new Set<() => void>();
const VAZIO: Record<string, string> = {};

function lerNomes(): Record<string, string> {
  if (nomes) return nomes;
  try {
    const bruto = JSON.parse(sessionStorage.getItem(CHAVE_NOMES) ?? '{}') as Record<string, unknown>;
    nomes = Object.fromEntries(Object.entries(bruto).filter(([k, v]) => k.startsWith('/') && typeof v === 'string').map(([k, v]) => [k, (v as string).slice(0, 80)]));
  } catch {
    nomes = {};
  }
  return nomes;
}

function lembrarNomes(novos: Record<string, string>) {
  const atual = lerNomes();
  if (Object.entries(novos).every(([k, v]) => atual[k] === v)) return;
  const juntos = Object.entries({ ...atual, ...novos }).slice(-MAX_NOMES);
  nomes = Object.fromEntries(juntos);
  try {
    sessionStorage.setItem(CHAVE_NOMES, JSON.stringify(nomes));
  } catch {
    /* sem armazenamento: só vale nesta tela */
  }
  ouvintes.forEach((o) => o());
}

const useNomes = () =>
  useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => void ouvintes.delete(o);
    },
    lerNomes,
    () => VAZIO,
  );

/** Trechos que são só pasta (não têm página): somem da trilha. */
const PASTAS = new Set(['organizador', 'fornecedor', 'admin']);

interface Migalha {
  rotulo: string;
  href: string;
}

function migalhas(caminho: string, conhecidos: Record<string, string>): Migalha[] {
  const lista: Migalha[] = [{ rotulo: 'Início', href: '/painel' }];
  let href = '';
  for (const t of caminho.split('/').filter(Boolean)) {
    href += `/${t}`;
    if (PASTAS.has(t)) continue;
    const rotulo = UUID.test(t) ? (conhecidos[href] ?? 'Detalhes') : ROTULOS[t];
    if (rotulo) lista.push({ rotulo, href });
  }
  return lista;
}

/**
 * Trilha de navegação da página.
 * - Computador: migalhas (Início › Meus eventos › Casamento › Orçamento); cada nó intermediário é link com foco visível.
 * - Celular: nas páginas secundárias (dois níveis ou mais abaixo do Início), o `CabecalhoSecundario` com ← para o nível de cima.
 * `nomes`: nomes dos níveis de cima que a página já conhece (href → nome). `rotulo`: nome curto da última migalha
 * (ex.: "Orçamento" quando o título é "Orçamento: Casamento"). Também registra a página para o "continuar de onde parou".
 */
export function Trilha({ titulo, rotulo, nomes: deFora, acao }: { titulo: string; rotulo?: string; nomes?: Record<string, string>; acao?: React.ReactNode }) {
  const caminho = usePathname();
  const lembrados = useNomes();
  useEffect(() => lembrarPagina(caminho, titulo), [caminho, titulo]);
  // A própria página de detalhe vira nome para as subpáginas dela; e os nomes que ela conhece também ficam guardados.
  const chaveFora = JSON.stringify(deFora ?? {});
  useEffect(() => {
    const novos: Record<string, string> = JSON.parse(chaveFora);
    if (UUID.test(caminho.split('/').pop() ?? '')) novos[caminho] = rotulo ?? titulo;
    if (Object.keys(novos).length) lembrarNomes(novos);
  }, [caminho, titulo, rotulo, chaveFora]);

  const conhecidos = { ...lembrados, ...deFora };
  // A última migalha é a própria página: mostra o nome dela em vez do rótulo genérico.
  const lista = migalhas(caminho, conhecidos);
  const trilha = [...lista.slice(0, -1), { rotulo: rotulo ?? titulo, href: caminho }];
  if (caminho === '/painel' || trilha.length < 2) return null;
  const pai = trilha[trilha.length - 2];

  return (
    <>
      {trilha.length >= 3 ? <CabecalhoSecundario titulo={titulo} voltar={pai} acao={acao} /> : null}
      <nav aria-label="Você está em" className="hidden md:block">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-combina-text-muted">
          {trilha.map((m, i) => (
            <li key={`${m.href}-${i}`} className="flex min-w-0 items-center gap-1">
              {i > 0 ? <span aria-hidden="true">›</span> : null}
              {i === trilha.length - 1 ? (
                <span aria-current="page" className="max-w-[28ch] truncate font-bold text-combina-dark">{m.rotulo}</span>
              ) : (
                <Link href={m.href} className="inline-flex min-h-11 max-w-[24ch] items-center truncate rounded-lg px-1.5 font-semibold hover:text-combina-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-combina-primary">{m.rotulo}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
