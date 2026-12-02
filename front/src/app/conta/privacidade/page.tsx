import Link from 'next/link';
import { Icone } from '@/components/ui/icones';
import { Pagina } from '@/components/layout/pagina';
import { Secao, classeLink } from '@/components/ui/blocos';
import { excluirConta } from '@/features/conta/actions';
import { ExcluirConta } from '@/features/conta/form-excluir';

export const metadata = { title: 'Meus dados' };

export default function Privacidade() {
  return (
    <Pagina titulo="Meus dados e privacidade">
      <Secao titulo="Exportar meus dados">
        <p className="text-sm">Baixe uma cópia dos seus dados no Combina (cadastro, eventos, contratações, avaliações, ocorrências e favoritos) em um arquivo JSON.</p>
        {/* POST para o BFF: o servidor chama a API com o token e devolve o arquivo para baixar. */}
        <form method="post" action="/bff/exportar-dados">
          <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
            <Icone nome="download" tamanho={16} /> Baixar meus dados (JSON)
          </button>
        </form>
      </Secao>

      <Secao titulo="Excluir minha conta">
        <p className="text-sm">Você pode apagar a conta quando quiser. Seus dados pessoais são anonimizados; contratos ativos e ocorrências abertas precisam ser resolvidos antes.</p>
        <ExcluirConta acao={excluirConta} />
      </Secao>
      <Link href="/conta/senha" className={`${classeLink} inline-flex min-h-11 items-center`}>Alterar senha</Link>
    </Pagina>
  );
}
