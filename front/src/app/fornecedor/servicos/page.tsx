import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoDesfazivel } from '@/components/ui/desfazer';
import { Selo, Vazio, classeBotao, classeLink } from '@/components/ui/blocos';
import { desativarServico, reativarServico } from '@/features/fornecedores/actions';
import { AbasCatalogo } from '@/features/pacotes/abas';
import { CATEGORIAS, formatarBRL } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Servico } from '@/types/dominio';

export default async function MeusServicos() {
  const servicos = await buscar<Servico[]>('/servicos/meus');
  return (
    <Pagina titulo="Meus serviços" acoes={<Link href="/fornecedor/servicos/novo" className={classeBotao}>Novo serviço</Link>}>
      <AbasCatalogo atual="servicos" />
      {servicos.length === 0 ? (
        <Vazio icone="caixa" acao={<Link href="/fornecedor/servicos/novo" className={classeBotao}>Cadastrar primeiro serviço</Link>}>Você ainda não cadastrou serviços. Cadastre ao menos um para receber pedidos de orçamento.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {servicos.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 rounded-[18px] border border-combina-border-base bg-combina-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{s.titulo} <span className="text-sm font-normal text-combina-text-muted">· {CATEGORIAS[s.categoria]}</span></p>
                <Selo cor={s.ativo ? 'verde' : 'cinza'}>{s.ativo ? 'Ativo' : 'Inativo'}</Selo>
              </div>
              <p className="text-sm text-combina-text-muted">{s.precoBase ? `A partir de ${formatarBRL(s.precoBase)}` : 'Preço sob consulta'}</p>
              <div className="flex flex-wrap items-start gap-3">
                <Link href={`/fornecedor/servicos/${s.id}`} className={classeLink}>Editar</Link>
                {s.ativo ? (
                  <AcaoDesfazivel acao={desativarServico.bind(null, s.id)} inversa={reativarServico.bind(null, s.id)} rotulo="Desativar" mensagem="Serviço pausado: saiu do marketplace." perigo />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  );
}
