import { Cabecalho } from '@/components/layout/pagina';
import { BarraInferiorAdmin, BarraLateralAdmin, type ItemAdmin } from '@/features/admin/navegacao-admin';
import type { ItemNavegacao } from '@/components/layout/navegacao';
import type { Atencao } from '@/features/admin/tipos';
import { chamarApi } from '@/lib/api';
import { exigirUsuario } from '@/lib/servidor';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario('ADMIN');
  // Falha nos contadores não derruba a área: a navegação aparece sem números.
  const r = await chamarApi<Atencao>('/admin/atencao');
  const c = r.ok ? r.dados?.contadores : undefined;
  const itens: ItemAdmin[] = [
    { href: '/admin/atencao', rotulo: 'Atenção', icone: 'alerta', contador: c?.total },
    { href: '/admin/agora', rotulo: 'Agora', icone: 'raio' },
    { href: '/admin/financeiro', rotulo: 'Financeiro', icone: 'carteira', contador: c?.repassesALiberar },
    { href: '/admin/contratacoes', rotulo: 'Contratações', icone: 'documento', contador: c?.pagamentosVencidos },
    { href: '/admin/agenda', rotulo: 'Agenda', icone: 'calendario', contador: c?.eventosComPendencia },
    { href: '/admin/fornecedores', rotulo: 'Fornecedores', icone: 'loja', contador: c ? c.fornecedoresAguardando + c.verificacoesPendentes : undefined },
    { href: '/admin/fila', rotulo: 'Fila', icone: 'inbox' },
    { href: '/admin/usuarios', rotulo: 'Usuários', icone: 'usuarios' },
    { href: '/admin/denuncias', rotulo: 'Moderação', icone: 'escudo', contador: c?.denunciasAbertas },
    { href: '/admin/ocorrencias', rotulo: 'Ocorrências', icone: 'ajuda', contador: c?.ocorrenciasAbertas },
    { href: '/admin/relatorios', rotulo: 'Relatórios', icone: 'download' },
    { href: '/admin/metricas', rotulo: 'Métricas', icone: 'grafico' },
    { href: '/admin/auditoria', rotulo: 'Auditoria', icone: 'olho' },
    { href: '/admin/qualidade', rotulo: 'Qualidade', icone: 'estrela' },
    { href: '/admin/cupons', rotulo: 'Cupons', icone: 'cupom' },
    { href: '/admin/comunicados', rotulo: 'Comunicados', icone: 'sino' },
    { href: '/admin/catalogo', rotulo: 'Catálogo', icone: 'caixa' },
    { href: '/admin/lgpd', rotulo: 'LGPD', icone: 'documento' },
    { href: '/admin/configuracoes', rotulo: 'Configurações', icone: 'engrenagem' },
    { href: '/admin/saude', rotulo: 'Saúde', icone: 'check' },
  ];
  const fila = c ? c.denunciasAbertas + c.ocorrenciasAbertas + c.verificacoesPendentes + c.fornecedoresAguardando : undefined;
  // Barra do celular: as quatro áreas de todo dia; o resto fica no "Mais". `/admin/agora` é a área do Agora (f9-04).
  const principais: ItemNavegacao[] = [
    { href: '/admin/atencao', rotulo: 'Painel', icone: 'casa', contador: c?.total, tambem: ['/admin/metricas'] },
    { href: '/admin/fila', rotulo: 'Fila', icone: 'inbox', contador: fila, tambem: ['/admin/denuncias', '/admin/ocorrencias'] },
    { href: '/admin/agora', rotulo: 'Agora', icone: 'raio', destaque: true },
    { href: '/admin/usuarios', rotulo: 'Usuários', icone: 'usuarios' },
  ];
  return (
    <div data-perfil="admin" className="min-h-dvh">
      <Cabecalho usuario={usuario} barraInferior={<BarraInferiorAdmin principais={principais} itens={itens} />} />
      <div className="mx-auto flex w-full max-w-[1440px] md:px-4">
        <BarraLateralAdmin itens={itens} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
