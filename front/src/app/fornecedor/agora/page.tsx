import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { Vazio, classeBotao } from '@/components/ui/blocos';
import { PainelAgora } from '@/features/agora-fornecedor/painel';
import { chamarApi } from '@/lib/api';
import type { ChamadoAgora, DisponibilidadeAgora, ItemAgora, OfertaAgora, PedidoAgora, ResumoAgora } from '@/types/agora';

export const metadata = { title: 'Combina Agora' };

const lista = <T,>(dados: unknown): T[] => (Array.isArray(dados) ? (dados as T[]) : Array.isArray((dados as { dados?: unknown } | null)?.dados) ? (dados as { dados: T[] }).dados : []);

export default async function Agora() {
  const base = '/agora/fornecedor';
  const [disp, itens, pedidos, chamados, ofertas, resumo] = await Promise.all([
    chamarApi<DisponibilidadeAgora>(`${base}/disponibilidade`),
    chamarApi<unknown>(`${base}/itens`),
    chamarApi<unknown>(`${base}/pedidos`),
    chamarApi<unknown>(`${base}/chamados`),
    chamarApi<unknown>(`${base}/ofertas`),
    chamarApi<ResumoAgora>(`${base}/resumo`),
  ]);

  if (disp.status === 401) redirect('/auth/login?aviso=sessao-expirada');

  if (!disp.ok || !disp.dados) {
    const semPerfil = disp.status === 403 || disp.status === 404;
    return (
      <Pagina titulo="Combina Agora" descricao="Venda para quem quer pra hoje: abra a loja, receba pedidos e entregue na hora.">
        <Vazio
          icone="loja"
          acao={semPerfil ? <Link href="/fornecedor/perfil" className={classeBotao}>Ir para a minha loja</Link> : undefined}
        >
          {semPerfil ? 'O Combina Agora fica disponível para fornecedores com a loja aprovada. Complete o perfil e a verificação para ativar.' : (disp.erro ?? 'Não foi possível carregar o painel agora. Tente novamente.')}
        </Vazio>
      </Pagina>
    );
  }

  return (
    <Pagina titulo="Combina Agora" descricao="Abra a loja, receba pedidos em tempo real e responda em até 10 minutos.">
      <PainelAgora
        inicial={{
          disp: disp.dados,
          itens: itens.ok ? lista<ItemAgora>(itens.dados) : [],
          fila: { pedidos: pedidos.ok ? lista<PedidoAgora>(pedidos.dados) : [], chamados: chamados.ok ? lista<ChamadoAgora>(chamados.dados) : [], ofertas: ofertas.ok ? lista<OfertaAgora>(ofertas.dados) : [] },
          resumo: resumo.ok ? resumo.dados : null,
        }}
      />
    </Pagina>
  );
}
