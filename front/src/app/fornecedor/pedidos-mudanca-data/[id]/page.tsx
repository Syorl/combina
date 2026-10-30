import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, classeLink } from '@/components/ui/blocos';
import { responderMudancaData } from '@/features/mudanca-data/actions';
import { FormRespostaData } from '@/features/mudanca-data/formularios';
import { chamarApi } from '@/lib/api';
import { formatarData } from '@/lib/formatar';
import { exigirUuid } from '@/lib/servidor';
import type { Notificacao, Pagina as PaginaApi } from '@/types/dominio';

export const metadata = { title: 'Pedido de mudança de data' };

export default async function PedidoMudancaData({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  // A API não tem GET deste pedido: o contexto (evento e nova data) vem do texto da própria notificação.
  const r = await chamarApi<PaginaApi<Notificacao>>('/notificacoes', { query: { porPagina: 50 } });
  const aviso = r.ok ? r.dados?.dados.find((n) => n.link.endsWith(`/${id}`)) : undefined;

  return (
    <Pagina titulo="Pedido de mudança de data">
      <Secao titulo="O que foi pedido">
        {aviso ? (
          <>
            <p className="text-sm">{aviso.mensagem}</p>
            <p className="text-xs text-combina-text-muted">Recebido em {formatarData(aviso.criadoEm)}</p>
          </>
        ) : (
          <p className="text-sm text-combina-text-muted">Um organizador pediu para mudar a data de um evento que você atende. Responda abaixo; o prazo é de 72 horas.</p>
        )}
      </Secao>
      <Secao titulo="Sua resposta">
        <FormRespostaData acao={responderMudancaData.bind(null, id)} />
      </Secao>
      <Link href="/painel" className={`${classeLink} inline-flex min-h-11 items-center`}>← Voltar ao início</Link>
    </Pagina>
  );
}
