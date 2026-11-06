import type { NomeIcone } from '@/components/ui/icones';

export type PerfilBusca = 'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN';

export interface Comando {
  id: string;
  grupo: 'Ações rápidas' | 'Páginas';
  titulo: string;
  detalhe: string;
  icone: NomeIcone;
  /** Destino; sem ele o comando executa uma ação local (`acao`). */
  href?: string;
  acao?: 'tema';
  palavras: string;
  perfis: PerfilBusca[];
}

/**
 * Checagem simples do Combina Agora: as rotas do Agora (f8) ainda não estão na `main`. Troque para `true` quando as f8
 * forem juntadas; enquanto isso as ações, páginas e o atalho `g a` do Agora ficam escondidos (sem links quebrados).
 */
export const AGORA_PRONTO = false;

const todos: PerfilBusca[] = ['ORGANIZADOR', 'FORNECEDOR', 'ADMIN'];

export const COMANDOS: Comando[] = [
  { id: 'a-agora', grupo: 'Ações rápidas', titulo: 'Pra agora', detalhe: 'Pedir algo para hoje', icone: 'estrela', href: '/agora', palavras: 'agora hoje pedir entrega urgente', perfis: ['ORGANIZADOR'] },
  { id: 'a-evento', grupo: 'Ações rápidas', titulo: 'Novo evento', detalhe: 'Começar a planejar', icone: 'mais', href: '/organizador/eventos/novo', palavras: 'criar evento festa planejar', perfis: ['ORGANIZADOR'] },
  { id: 'a-loja', grupo: 'Ações rápidas', titulo: 'Abrir loja (fornecedor)', detalhe: 'Combina Agora: receber pedidos', icone: 'loja', href: '/fornecedor/agora', palavras: 'abrir loja aberto agora pedidos receber', perfis: ['FORNECEDOR'] },
  { id: 'a-tema', grupo: 'Ações rápidas', titulo: 'Alternar tema', detalhe: 'Claro ou escuro', icone: 'lua', acao: 'tema', palavras: 'tema escuro claro modo noite aparência', perfis: todos },

  { id: 'p-painel', grupo: 'Páginas', titulo: 'Início', detalhe: 'Seu painel', icone: 'casa', href: '/painel', palavras: 'inicio home painel', perfis: todos },
  { id: 'p-eventos', grupo: 'Páginas', titulo: 'Meus eventos', detalhe: 'g e', icone: 'calendario', href: '/organizador/eventos', palavras: 'eventos festas', perfis: ['ORGANIZADOR'] },
  { id: 'p-marketplace', grupo: 'Páginas', titulo: 'Fornecedores', detalhe: 'Buscar e comparar', icone: 'busca', href: '/organizador/marketplace', palavras: 'fornecedores marketplace buscar contratar', perfis: ['ORGANIZADOR'] },
  { id: 'p-favoritos', grupo: 'Páginas', titulo: 'Favoritos', detalhe: 'Fornecedores salvos', icone: 'estrela', href: '/organizador/favoritos', palavras: 'favoritos salvos', perfis: ['ORGANIZADOR'] },
  { id: 'p-contr-o', grupo: 'Páginas', titulo: 'Contratações', detalhe: 'Contratos e pagamentos', icone: 'documento', href: '/organizador/contratacoes', palavras: 'contratacoes contratos pagamentos', perfis: ['ORGANIZADOR'] },
  { id: 'p-loja', grupo: 'Páginas', titulo: 'Minha loja', detalhe: 'Perfil público', icone: 'loja', href: '/fornecedor/perfil', palavras: 'loja perfil', perfis: ['FORNECEDOR'] },
  { id: 'p-servicos', grupo: 'Páginas', titulo: 'Serviços', detalhe: 'O que você oferece', icone: 'caixa', href: '/fornecedor/servicos', palavras: 'servicos catalogo', perfis: ['FORNECEDOR'] },
  { id: 'p-solic', grupo: 'Páginas', titulo: 'Pedidos recebidos', detalhe: 'Solicitações de orçamento', icone: 'documento', href: '/fornecedor/solicitacoes', palavras: 'pedidos solicitacoes orcamentos', perfis: ['FORNECEDOR'] },
  { id: 'p-agenda', grupo: 'Páginas', titulo: 'Agenda', detalhe: 'g e', icone: 'calendario', href: '/fornecedor/agenda', palavras: 'agenda datas', perfis: ['FORNECEDOR'] },
  { id: 'p-contr-f', grupo: 'Páginas', titulo: 'Contratações', detalhe: 'Contratos e repasses', icone: 'carteira', href: '/fornecedor/contratacoes', palavras: 'contratacoes contratos repasses', perfis: ['FORNECEDOR'] },
  { id: 'p-agora-f', grupo: 'Páginas', titulo: 'Combina Agora', detalhe: 'g a', icone: 'estrela', href: '/fornecedor/agora', palavras: 'agora loja pedidos', perfis: ['FORNECEDOR'] },
  { id: 'p-agora-o', grupo: 'Páginas', titulo: 'Pra agora', detalhe: 'g a', icone: 'estrela', href: '/agora', palavras: 'agora hoje', perfis: ['ORGANIZADOR'] },
  { id: 'p-conversas', grupo: 'Páginas', titulo: 'Conversas', detalhe: 'g c', icone: 'mensagem', href: '/conversas', palavras: 'conversas mensagens chat', perfis: ['ORGANIZADOR', 'FORNECEDOR'] },
  { id: 'p-notif', grupo: 'Páginas', titulo: 'Notificações', detalhe: 'Avisos do app', icone: 'sino', href: '/notificacoes', palavras: 'notificacoes avisos', perfis: ['ORGANIZADOR', 'FORNECEDOR'] },
  { id: 'p-conta', grupo: 'Páginas', titulo: 'Minha conta', detalhe: 'Perfil e segurança', icone: 'usuario', href: '/conta', palavras: 'conta perfil seguranca senha', perfis: todos },
  { id: 'p-adm-atencao', grupo: 'Páginas', titulo: 'Atenção', detalhe: 'O que precisa de você', icone: 'alerta', href: '/admin/atencao', palavras: 'atencao pendencias', perfis: ['ADMIN'] },
  { id: 'p-adm-forn', grupo: 'Páginas', titulo: 'Fornecedores (admin)', detalhe: 'Aprovação e gestão', icone: 'loja', href: '/admin/fornecedores', palavras: 'fornecedores aprovacao', perfis: ['ADMIN'] },
  { id: 'p-adm-usuarios', grupo: 'Páginas', titulo: 'Usuários', detalhe: 'Contas da plataforma', icone: 'usuarios', href: '/admin/usuarios', palavras: 'usuarios contas', perfis: ['ADMIN'] },
  { id: 'p-adm-denuncias', grupo: 'Páginas', titulo: 'Denúncias', detalhe: 'Moderação', icone: 'escudo', href: '/admin/denuncias', palavras: 'denuncias moderacao', perfis: ['ADMIN'] },
];

/** Atalhos "g depois letra" por perfil. */
const ATALHOS_G_BASE: Record<PerfilBusca, Record<string, { href: string; rotulo: string }>> = {
  ORGANIZADOR: {
    e: { href: '/organizador/eventos', rotulo: 'Meus eventos' },
    a: { href: '/agora', rotulo: 'Pra agora' },
    c: { href: '/conversas', rotulo: 'Conversas' },
  },
  FORNECEDOR: {
    e: { href: '/fornecedor/agenda', rotulo: 'Agenda de eventos' },
    a: { href: '/fornecedor/agora', rotulo: 'Combina Agora' },
    c: { href: '/conversas', rotulo: 'Conversas' },
  },
  ADMIN: {},
};

/** Texto sem acento e em minúsculas, mantendo o mesmo tamanho (para destacar o trecho achado no texto original). */
export function simplificar(texto: string): string {
  return Array.from(texto, (c) => c.normalize('NFD')[0].toLowerCase()).join('');
}

export function filtrarComandos(perfil: PerfilBusca, termo: string): Comando[] {
  const alvo = simplificar(termo.trim());
  return COMANDOS.filter((c) => c.perfis.includes(perfil) && (AGORA_PRONTO || !c.href?.includes('agora')) && (!alvo || simplificar(`${c.titulo} ${c.palavras}`).includes(alvo)));
}

export function atalhosG(perfil: PerfilBusca): Record<string, { href: string; rotulo: string }> {
  const todosDoPerfil = ATALHOS_G_BASE[perfil];
  return AGORA_PRONTO ? todosDoPerfil : Object.fromEntries(Object.entries(todosDoPerfil).filter(([, v]) => !v.href.includes('agora')));
}
