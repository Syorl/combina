import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, classeBotaoSecundario } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { DesenhoSelo, SeloConfianca } from '@/components/ui/selos-confianca';
import { solicitarVerificacao } from '@/features/verificacao/actions';
import { FormPedidoVerificacao } from '@/features/verificacao/form-pedido';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { StatusVerificacaoFornecedor } from '@/types/dominio';

export const metadata = { title: 'Selo Verificado' };

const MINIMO_FOTOS = 3;

type Situacao = 'feito' | 'atual' | 'falhou' | 'depois';

/** Etapa do caminho até o selo: o estado vem em texto e ícone, não só na cor. */
function Etapa({ titulo, texto, situacao, ultima = false }: { titulo: string; texto: string; situacao: Situacao; ultima?: boolean }) {
  const marca = {
    feito: 'bg-combina-success-text text-white',
    atual: 'border-2 border-combina-dark bg-combina-surface text-combina-dark',
    falhou: 'bg-combina-danger-text text-white',
    depois: 'border-2 border-dashed border-combina-border-focus bg-combina-surface text-combina-text-muted',
  }[situacao];
  const rotulo = { feito: 'concluída', atual: 'agora', falhou: 'precisa de ajuste', depois: 'depois' }[situacao];
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!ultima ? <span aria-hidden="true" className={`absolute left-[15px] top-8 h-[calc(100%-32px)] w-0.5 ${situacao === 'feito' ? 'bg-combina-success-text' : 'bg-combina-border-base'}`} /> : null}
      <span aria-hidden="true" className={`relative z-[1] flex size-8 shrink-0 items-center justify-center rounded-full ${marca}`}>
        {situacao === 'feito' ? <Icone nome="check" tamanho={16} /> : situacao === 'falhou' ? <Icone nome="fechar" tamanho={16} /> : <span className="block size-2 rounded-full bg-current" />}
      </span>
      <div className="flex flex-col gap-0.5 pt-1">
        <p className="font-extrabold">{titulo} <span className="sr-only">({rotulo})</span></p>
        <p className="text-sm text-combina-text-subtle">{texto}</p>
      </div>
    </li>
  );
}

export default async function Verificacao() {
  const v = await buscar<StatusVerificacaoFornecedor>('/fornecedores/verificacao');
  const pedido = v.verificacao;
  const fotosOk = v.fotosValidas >= MINIMO_FOTOS;
  const faltamFotos = Math.max(0, MINIMO_FOTOS - v.fotosValidas);
  const pendente = pedido?.status === 'PENDENTE';
  const rejeitado = pedido?.status === 'REJEITADO';
  const podePedir = !v.verificado && !pendente;

  const etapaFotos: Situacao = fotosOk ? 'feito' : 'atual';
  const etapaDados: Situacao = v.verificado || pendente ? 'feito' : rejeitado ? 'falhou' : fotosOk ? 'atual' : 'depois';
  const etapaAnalise: Situacao = v.verificado ? 'feito' : pendente ? 'atual' : rejeitado ? 'falhou' : 'depois';
  const etapaSelo: Situacao = v.verificado ? 'feito' : 'depois';

  return (
    <Pagina titulo="Selo Verificado">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="flex flex-col gap-5">
          {v.verificado ? (
            <section aria-label="Selo ativo" className="flex items-center gap-4 rounded-[28px] bg-combina-info-bg p-6 text-combina-info-text [--selo-vazado:var(--color-combina-info-bg)]">
              <DesenhoSelo tipo="verificado" tamanho={56} className="shrink-0" />
              <div>
                <h2 className="text-xl font-display font-bold">Sua empresa está verificada</h2>
                <p className="text-sm text-combina-dark">O selo aparece na sua loja, na busca, no comparador de propostas e na vitrine pública.</p>
              </div>
            </section>
          ) : null}

          <Secao titulo="Caminho até o selo">
            <ol className="flex flex-col">
              <Etapa
                titulo="Três fotos do portfólio com descrição"
                situacao={etapaFotos}
                texto={fotosOk ? `${v.fotosValidas} fotos descritas. Pronto.` : `Você tem ${v.fotosValidas} de ${MINIMO_FOTOS}. Faltam ${faltamFotos}.`}
              />
              <Etapa
                titulo="Dados da empresa"
                situacao={etapaDados}
                texto={pedido && !rejeitado ? `Enviados em ${formatarData(pedido.criadoEm)}.` : rejeitado ? 'Corrija o que a equipe apontou e envie de novo.' : 'CNPJ, razão social, telefone e comprovante de endereço.'}
              />
              <Etapa
                titulo="Análise da equipe"
                situacao={etapaAnalise}
                texto={pendente ? 'Em análise. Você recebe uma notificação com a decisão.' : rejeitado ? `Pedido recusado: ${pedido?.motivoRejeicao ?? 'motivo não informado'}.` : v.verificado ? 'Dados conferidos.' : 'A equipe confere o CNPJ, os dados e o comprovante.'}
              />
              <Etapa titulo="Selo na sua loja" situacao={etapaSelo} texto={v.verificado ? 'Ativo.' : 'Aparece assim que o pedido for aprovado.'} ultima />
            </ol>
          </Secao>

          {!fotosOk && !v.verificado ? (
            <section aria-label="Fotos do portfólio" className="flex flex-col gap-3 rounded-2xl border-2 border-combina-warning-text/30 bg-combina-warning-bg p-5 text-combina-dark">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="flex gap-1.5">
                  {Array.from({ length: MINIMO_FOTOS }, (_, i) => (
                    <span key={i} className={`flex size-9 items-center justify-center rounded-xl ${i < v.fotosValidas ? 'bg-combina-success-text text-white' : 'border-2 border-dashed border-combina-warning-text/50 text-combina-warning-text'}`}>
                      <Icone nome={i < v.fotosValidas ? 'check' : 'camera'} tamanho={16} />
                    </span>
                  ))}
                </span>
                <h2 className="font-display font-bold tracking-[-0.01em]">Faltam {faltamFotos} {faltamFotos === 1 ? 'foto descrita' : 'fotos descritas'}</h2>
              </div>
              <p className="text-sm">
                O pedido só é aceito com pelo menos {MINIMO_FOTOS} fotos do portfólio que tenham descrição (o que aparece na foto, em uma frase). As descrições mostram trabalho real
                para a equipe e são lidas por quem usa leitor de tela.
              </p>
              <Link href="/fornecedor/portfolio" className={`${classeBotaoSecundario} self-start`}>Descrever fotos no portfólio</Link>
            </section>
          ) : null}

          {podePedir ? (
            <Secao titulo={rejeitado ? 'Enviar de novo' : 'Pedir o selo'}>
              {!fotosOk ? <p className="text-sm text-combina-text-muted">Você já pode preencher; o envio só passa com as {MINIMO_FOTOS} fotos descritas.</p> : null}
              <FormPedidoVerificacao acao={solicitarVerificacao} />
            </Secao>
          ) : null}
        </div>

        <aside aria-label="Como o selo aparece" className="flex flex-col gap-3 rounded-[18px] border border-combina-border-base bg-combina-surface p-5 lg:sticky lg:top-6">
          <h2 className="text-lg font-display font-bold">Como o selo aparece</h2>
          <p className="text-sm text-combina-text-subtle">Na busca e na sua loja, ao lado do nome. Toque nele para ver a explicação que o organizador lê:</p>
          <div className="flex flex-wrap gap-2 rounded-2xl bg-combina-background p-4">
            <SeloConfianca tipo="verificado" />
            <SeloConfianca tipo="rapido" />
          </div>
          <p className="text-sm text-combina-text-muted">
            O &quot;Responde rápido&quot; não precisa de pedido: ele aparece sozinho quando metade dos seus pedidos dos últimos 30 dias tem resposta em menos de 2 horas.
          </p>
        </aside>
      </div>
    </Pagina>
  );
}
