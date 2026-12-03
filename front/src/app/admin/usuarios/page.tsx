import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Avatar } from '@/components/ui/avatar';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Paginacao, Secao, Selo, Vazio, classeBotao, classeLink, lerPagina } from '@/components/ui/blocos';
import { bloquearUsuario, desbloquearUsuario } from '@/features/admin/actions';
import { formatarData } from '@/lib/formatar';
import { buscar, exigirUsuario } from '@/lib/servidor';
import type { Pagina as PaginaApi, UsuarioAdmin } from '@/types/dominio';

const PERFIS = { ORGANIZADOR: 'Organizador', FORNECEDOR: 'Fornecedor', ADMIN: 'Administrador' } as const;

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ busca?: string; pagina?: string }> }) {
  const admin = await exigirUsuario('ADMIN');
  const f = await searchParams;
  const busca = f.busca?.trim().slice(0, 120) || undefined;
  const pagina = lerPagina(f.pagina);
  const resposta = await buscar<PaginaApi<UsuarioAdmin>>('/admin/usuarios', { query: { busca, pagina, porPagina: 10 } });

  return (
    <Pagina titulo="Usuários">
      <form method="get" role="search" className="flex flex-wrap items-end gap-3 rounded-[18px] border border-combina-border-base bg-combina-surface p-4">
        <div className="flex min-w-60 flex-1 flex-col gap-1">
          <label htmlFor="busca" className="text-sm font-semibold">Buscar por nome ou e-mail</label>
          <input id="busca" name="busca" defaultValue={busca} maxLength={120} className="rounded-[12px] border border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary" />
        </div>
        <button type="submit" className={classeBotao}>Buscar</button>
      </form>

      {resposta.dados.length === 0 ? (
        <Vazio icone="usuarios">Nenhum usuário encontrado.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((u) => {
            const bloqueado = Boolean(u.bloqueadoEm);
            const protegido = u.perfil === 'ADMIN' || u.id === admin.id;
            return (
              <li key={u.id}>
                <Secao titulo={u.nome}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Avatar nome={u.nome} fotoUrl={u.fotoUrl} tamanho="size-10" />
                    <Selo>{PERFIS[u.perfil]}</Selo>
                    {bloqueado ? <Selo cor="vermelho">Bloqueado</Selo> : <Selo cor="verde">Ativo</Selo>}
                  </div>
                  <Dados
                    itens={[
                      ['E-mail', u.email],
                      ['Cadastro', formatarData(u.criadoEm, false)],
                      ...(bloqueado ? ([['Bloqueado em', formatarData(u.bloqueadoEm as string)], ['Motivo', u.motivoBloqueio ?? '—']] as Array<[string, string]>) : []),
                    ]}
                  />
                  <Link href={`/admin/usuarios/${u.id}`} className={`${classeLink} inline-flex min-h-11 items-center self-start text-sm`}>Abrir ficha completa</Link>
                  {protegido ? (
                    <p className="text-sm text-combina-text-muted">Contas de administrador não podem ser bloqueadas.</p>
                  ) : bloqueado ? (
                    <AcaoConfirmada acao={desbloquearUsuario.bind(null, u.id)} rotulo="Desbloquear" confirmacao={`Desbloquear ${u.nome}? Ela poderá entrar de novo com a mesma senha.`} />
                  ) : (
                    <AcaoConfirmada
                      acao={bloquearUsuario.bind(null, u.id)}
                      rotulo="Bloquear"
                      perigo
                      confirmacao={`Bloquear ${u.nome}? A pessoa perde a sessão na hora, não consegue entrar e, se for fornecedor, sai do marketplace.`}
                      campoMotivo={{ nome: 'motivo', rotulo: 'Motivo do bloqueio', obrigatorio: true }}
                    />
                  )}
                </Secao>
              </li>
            );
          })}
        </ul>
      )}
      <Paginacao base="/admin/usuarios" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} params={{ busca }} />
    </Pagina>
  );
}
