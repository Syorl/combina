import { CartaoNumero, Secao, Selo } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { formatarBRL, formatarMinutos } from '@/lib/formatar';
import { SELOS_AGORA, type ResumoAgora, type SeloAgora } from '@/types/agora';

const SELOS_DO_FORNECEDOR: SeloAgora[] = ['RESPONDE_RAPIDO', 'SUPER_FORNECEDOR'];

export function Resumo({ resumo }: { resumo: ResumoAgora | null }) {
  if (!resumo) return <p role="status" className="rounded-xl bg-combina-warning-bg px-4 py-3 text-sm font-semibold text-combina-warning-text">Não foi possível carregar o resumo agora. Tente atualizar a página.</p>;
  const tempo = resumo.tempoMedioAceiteSeg === null ? '—' : formatarMinutos(resumo.tempoMedioAceiteSeg / 60);
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <CartaoNumero rotulo="Pedidos de hoje" valor={resumo.pedidosHoje} detalhe={resumo.concluidosHoje !== undefined ? `${resumo.concluidosHoje} concluídos` : undefined} />
        <CartaoNumero rotulo="Faturamento do dia" valor={formatarBRL(resumo.faturamentoSimulado)} detalhe="Simulado: sem pagamento real" />
        <CartaoNumero rotulo="Tempo médio de aceite" valor={tempo} detalhe={resumo.tempoMedioAceiteSeg === null ? 'Ainda sem pedidos aceitos' : 'Quanto menor, melhor'} />
      </div>

      {resumo.cancelamentosEmCimaDaHora ? (
        <p role="status" className="rounded-xl bg-combina-warning-bg px-4 py-3 text-sm font-semibold text-combina-warning-text">
          Você tem {resumo.cancelamentosEmCimaDaHora} {resumo.cancelamentosEmCimaDaHora === 1 ? 'cancelamento' : 'cancelamentos'} em cima da hora nos últimos 90 dias. Isso aparece na sua reputação.
        </p>
      ) : null}

      <Secao titulo="Seus selos" descricao="Selos aparecem na sua loja e ajudam você a subir na lista de quem está aberto agora.">
        <ul className="grid gap-3 md:grid-cols-2">
          {SELOS_DO_FORNECEDOR.map((id) => {
            const ganhou = resumo.selos.includes(id);
            return (
              <li key={id} className={`flex gap-3 rounded-2xl p-4 ${ganhou ? 'bg-combina-success-bg' : 'bg-combina-background'}`}>
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${ganhou ? 'bg-combina-success-text text-white' : 'bg-combina-border-base text-combina-text-muted'}`}>
                  <Icone nome={ganhou ? 'escudo' : 'estrela'} tamanho={20} />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 font-extrabold">{SELOS_AGORA[id].nome} <Selo cor={ganhou ? 'verde' : 'cinza'}>{ganhou ? 'Conquistado' : 'Ainda não'}</Selo></span>
                  <span className="text-sm leading-5 text-combina-text-subtle">Como conquistar: {SELOS_AGORA[id].como}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </Secao>
    </div>
  );
}
