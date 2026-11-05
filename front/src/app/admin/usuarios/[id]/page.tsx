import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Avatar } from '@/components/ui/avatar';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { CartaoNumero, Dados, Secao, Selo, classeBotaoSecundario } from '@/components/ui/blocos';
import { bloquearUsuario, desbloquearUsuario } from '@/features/admin/actions';
import { encerrarSessoes } from '@/features/admin/actions-gestao';
import { ResumoAuditoria, ResumoAvaliacoes, ResumoContratacoes, ResumoDenuncias, ResumoOcorrencias, ResumoSessoes } from '@/features/admin/ficha';
import type { FichaUsuario } from '@/features/admin/tipos-gestao';
import { formatarData } from '@/lib/formatar';
import { buscar, exigirUsuario, exigirUuid } from '@/lib/servidor';

export const metadata = { title: 'Ficha do usuário · Admin' };

const PERFIS = { ORGANIZADOR: 'Organizador', FORNECEDOR: 'Fornecedor', ADMIN: 'Administrador' } as const;

export default async function FichaUsuarioPagina({ params }: { params: Promise<{ id: string }> }) {
  const admin = await exigirUsuario('ADMIN');
  const { id } = await params;
  exigirUuid(id);
  const f = await buscar<FichaUsuario>(`/admin/usuarios/${id}/ficha`);
  const u = f.usuario;
  const bloqueado = Boolean(u.bloqueadoEm);
  const protegido = u.perfil === 'ADMIN' || u.id === admin.id;
  const abertas = f.ocorrencias.filter((o) => o.status !== 'RESOLVIDA').length + f.denuncias.recebidas.filter((d) => d.status === 'ABERTA').length;

  return (
    <Pagina
      titulo={u.nome}
      descricao={u.email}
      acoes={<Link href="/admin/usuarios" className={classeBotaoSecundario}>Voltar à lista</Link>}
    >
      <Secao titulo="Conta" acao={bloqueado ? <Selo cor="vermelho">Bloqueado</Selo> : <Selo cor="verde">Ativo</Selo>}>
        <div className="flex flex-wrap items-center gap-3">
          <Avatar nome={u.nome} fotoUrl={u.fotoUrl} tamanho="size-12" />
          <Selo>{PERFIS[u.perfil]}</Selo>
          {u.perfilFornecedor ? <Link href={`/admin/fornecedores/${u.perfilFornecedor.id}`} className="text-sm font-semibold text-combina-primary-dark underline underline-offset-2">Ver ficha de {u.perfilFornecedor.nomeComercial}</Link> : null}
        </div>
        <Dados
          itens={[
            ['Cadastro', formatarData(u.criadoEm, false)],
            ['Telefone', u.telefone ?? '—'],
            ['Termos aceitos', u.aceiteTermosVersao ? `Versão ${u.aceiteTermosVersao}${u.aceiteTermosEm ? ` em ${formatarData(u.aceiteTermosEm, false)}` : ''}` : '—'],
            ...(bloqueado ? ([['Bloqueado em', formatarData(u.bloqueadoEm as string)], ['Motivo', u.motivoBloqueio ?? '—']] as Array<[string, string]>) : []),
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          {protegido ? (
            <p className="text-sm text-combina-text-muted">Contas de administrador não podem ser bloqueadas.</p>
          ) : bloqueado ? (
            <AcaoConfirmada acao={desbloquearUsuario.bind(null, u.id)} rotulo="Desbloquear" confirmacao={`Desbloquear ${u.nome}? A pessoa poderá entrar de novo com a mesma senha.`} />
          ) : (
            <AcaoConfirmada
              acao={bloquearUsuario.bind(null, u.id)}
              rotulo="Bloquear"
              perigo
              confirmacao={`Bloquear ${u.nome}? A pessoa perde a sessão na hora, não consegue entrar e, se for fornecedor, sai do marketplace.`}
              campoMotivo={{ nome: 'motivo', rotulo: 'Motivo do bloqueio', obrigatorio: true }}
            />
          )}
          {f.sessoesAtivas.length > 0 ? (
            <AcaoConfirmada
              acao={encerrarSessoes.bind(null, u.id)}
              rotulo="Encerrar sessões"
              icone="sinoMudo"
              confirmacao={`Encerrar as ${f.sessoesAtivas.length} sessões de ${u.nome}? A pessoa precisará entrar de novo em todos os aparelhos.`}
            />
          ) : null}
        </div>
      </Secao>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CartaoNumero rotulo="Eventos" valor={f.eventos.length} />
        <CartaoNumero rotulo="Contratações" valor={f.contratacoes.length} />
        <CartaoNumero rotulo="Denúncias feitas" valor={f.denuncias.feitas.length} />
        <CartaoNumero rotulo="Pendências abertas" valor={abertas} cor={abertas > 0 ? 'amarelo' : undefined} detalhe="Ocorrências e denúncias recebidas" />
      </div>

      {f.eventos.length > 0 ? (
        <Secao titulo={`Eventos (${f.eventos.length})`}>
          <ul className="flex flex-col divide-y divide-combina-border-light text-sm">
            {f.eventos.slice(0, 8).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <span className="font-bold">{e.nome}</span>
                <span className="text-combina-text-muted">{formatarData(e.data, false)} · {e.cidade}/{e.uf} · {e.status}</span>
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}

      <ResumoContratacoes itens={f.contratacoes} mostrarFornecedor />
      <div className="grid gap-5 lg:grid-cols-2">
        <ResumoAvaliacoes titulo="Avaliações recebidas" itens={f.avaliacoesRecebidas} />
        <ResumoAvaliacoes titulo="Avaliações dadas" itens={f.avaliacoesDadas} />
        <ResumoDenuncias titulo="Denúncias recebidas" itens={f.denuncias.recebidas} />
        <ResumoDenuncias titulo="Denúncias feitas" itens={f.denuncias.feitas} />
      </div>
      <ResumoOcorrencias itens={f.ocorrencias} />
      <ResumoSessoes itens={f.sessoesAtivas} />
      <ResumoAuditoria itens={f.auditoriaRecente} />
    </Pagina>
  );
}
