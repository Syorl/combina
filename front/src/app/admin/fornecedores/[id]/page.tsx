import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { CartaoNumero, Dados, Reputacao, Secao, Selo, classeBotaoSecundario } from '@/components/ui/blocos';
import { aprovarFornecedor, bloquearUsuario, desbloquearUsuario, rejeitarFornecedor, suspenderFornecedor, verificarFornecedor } from '@/features/admin/actions';
import { encerrarSessoes } from '@/features/admin/actions-gestao';
import { ResumoAuditoria, ResumoAvaliacoes, ResumoContratacoes, ResumoDenuncias, ResumoOcorrencias, ResumoSessoes } from '@/features/admin/ficha';
import { brl } from '@/features/admin/tipos';
import type { FichaFornecedor } from '@/features/admin/tipos-gestao';
import { CATEGORIAS, STATUS_APROVACAO, formatarData } from '@/lib/formatar';
import { buscar, exigirUsuario, exigirUuid } from '@/lib/servidor';

export const metadata = { title: 'Ficha do fornecedor · Admin' };

export default async function FichaFornecedorPagina({ params }: { params: Promise<{ id: string }> }) {
  await exigirUsuario('ADMIN');
  const { id } = await params;
  exigirUuid(id);
  const f = await buscar<FichaFornecedor>(`/admin/fornecedores/${id}/ficha`);
  const p = f.fornecedor;
  const bloqueado = Boolean(p.usuario.bloqueadoEm);
  const aprovado = p.statusAprovacao === 'APROVADO';
  const verificado = p.verificacao?.status === 'APROVADO';
  const m = f.metricas;

  return (
    <Pagina titulo={p.nomeComercial} descricao={`${p.cidade}/${p.uf} · ${p.usuario.email}`} acoes={<Link href="/admin/fornecedores" className={classeBotaoSecundario}>Voltar à lista</Link>}>
      <Secao
        titulo="Cadastro"
        acao={
          <span className="flex flex-wrap gap-2">
            <Selo cor={aprovado ? 'verde' : p.statusAprovacao === 'PENDENTE' ? 'amarelo' : 'vermelho'}>{(STATUS_APROVACAO as Record<string, string>)[p.statusAprovacao] ?? p.statusAprovacao}</Selo>
            {bloqueado ? <Selo cor="vermelho">Conta bloqueada</Selo> : null}
          </span>
        }
      >
        <Dados
          itens={[
            ['Responsável', p.usuario.nome],
            ['Telefone', p.usuario.telefone ?? '—'],
            ['Verificação', p.verificacao ? `${({ PENDENTE: 'Pendente', APROVADO: 'Aprovada', REJEITADO: 'Rejeitada' } as Record<string, string>)[p.verificacao.status] ?? p.verificacao.status}${p.verificacao.analisadoEm ? ` em ${formatarData(p.verificacao.analisadoEm, false)}` : ''}` : 'Sem pedido'],
            ...(p.motivoStatus ? ([['Motivo do status', p.motivoStatus]] as Array<[string, string]>) : []),
            ...(bloqueado ? ([['Motivo do bloqueio', p.usuario.motivoBloqueio ?? '—']] as Array<[string, string]>) : []),
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          {!aprovado ? <AcaoConfirmada acao={aprovarFornecedor.bind(null, p.id)} rotulo="Aprovar" /> : null}
          {!verificado ? <AcaoConfirmada acao={verificarFornecedor.bind(null, p.id)} rotulo="Verificar" confirmacao="Dar o selo Verificado a este fornecedor?" /> : null}
          {p.statusAprovacao !== 'REJEITADO' ? (
            <AcaoConfirmada acao={rejeitarFornecedor.bind(null, p.id)} rotulo="Rejeitar" perigo confirmacao="Rejeitar este cadastro?" campoMotivo={{ nome: 'motivo', rotulo: 'Motivo', obrigatorio: true }} />
          ) : null}
          {aprovado ? (
            <AcaoConfirmada acao={suspenderFornecedor.bind(null, p.id)} rotulo="Suspender" perigo confirmacao="Suspender tira o fornecedor do marketplace." campoMotivo={{ nome: 'motivo', rotulo: 'Motivo', obrigatorio: true }} />
          ) : null}
          {bloqueado ? (
            <AcaoConfirmada acao={desbloquearUsuario.bind(null, p.usuarioId)} rotulo="Desbloquear conta" confirmacao="Desbloquear a conta deste fornecedor?" />
          ) : (
            <AcaoConfirmada acao={bloquearUsuario.bind(null, p.usuarioId)} rotulo="Bloquear conta" perigo confirmacao="Bloquear a conta derruba a sessão e remove o fornecedor do marketplace." campoMotivo={{ nome: 'motivo', rotulo: 'Motivo do bloqueio', obrigatorio: true }} />
          )}
          {f.sessoesAtivas.length > 0 ? (
            <AcaoConfirmada acao={encerrarSessoes.bind(null, p.usuarioId)} rotulo="Encerrar sessões" icone="sinoMudo" confirmacao="Encerrar todas as sessões deste fornecedor?" />
          ) : null}
          <Link href={`/admin/usuarios/${p.usuarioId}`} className="text-sm font-semibold text-combina-primary-dark underline underline-offset-2">Ficha da conta</Link>
        </div>
      </Secao>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CartaoNumero rotulo="Nota média" valor={m.notaMedia === null ? '—' : m.notaMedia.toFixed(1).replace('.', ',')} detalhe={`${m.totalAvaliacoes} avaliações`} />
        <CartaoNumero rotulo="Contratações" valor={m.totalContratacoes} detalhe={`${m.contratacoesAtivas} ativas`} />
        <CartaoNumero rotulo="Ocorrências" valor={m.totalOcorrencias} cor={m.totalOcorrencias >= 2 ? 'amarelo' : undefined} />
        <CartaoNumero rotulo="Denúncias" valor={m.totalDenuncias} cor={m.totalDenuncias > 0 ? 'vermelho' : undefined} />
      </div>
      <Reputacao notaMedia={m.notaMedia} totalAvaliacoes={m.totalAvaliacoes} />

      <Secao titulo={`Serviços (${f.servicos.length})`}>
        {f.servicos.length === 0 ? (
          <p className="text-sm text-combina-text-muted">Nenhum serviço cadastrado.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light text-sm">
            {f.servicos.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <span className="font-bold">{s.titulo} <span className="font-normal text-combina-text-muted">· {(CATEGORIAS as Record<string, string>)[s.categoria] ?? s.categoria}</span></span>
                <span className="flex items-center gap-2 tabular-nums">{s.precoBase !== null ? brl(Number(s.precoBase)) : '—'}{s.ativo ? null : <Selo cor="cinza">Inativo</Selo>}</span>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <ResumoContratacoes itens={f.contratacoes} />
      <div className="grid gap-5 lg:grid-cols-2">
        <ResumoAvaliacoes titulo="Avaliações recebidas" itens={f.avaliacoesRecebidas} />
        <ResumoDenuncias titulo="Denúncias" itens={f.denuncias} />
      </div>
      <ResumoOcorrencias itens={f.ocorrencias} />
      <ResumoSessoes itens={f.sessoesAtivas} />
      <ResumoAuditoria itens={f.auditoriaRecente} />
    </Pagina>
  );
}
