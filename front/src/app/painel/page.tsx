import Link from 'next/link';
import { Cabecalho, MENUS, Pagina } from '@/components/layout/pagina';
import { Dados, Secao, classeLink } from '@/components/ui/blocos';
import { exigirUsuario } from '@/lib/servidor';

const ROTULOS = { ORGANIZADOR: 'Organizador', FORNECEDOR: 'Fornecedor', ADMIN: 'Administrador' } as const;

export default async function Painel() {
  const usuario = await exigirUsuario();
  return (
    <>
      <Cabecalho usuario={usuario} />
      <Pagina titulo="Painel">
        <Secao titulo="Sua conta">
          <Dados itens={[['Nome', usuario.nome], ['E-mail', usuario.email], ['Perfil', ROTULOS[usuario.perfil]]]} />
        </Secao>
        <Secao titulo="Acessar">
          <ul className="flex flex-col gap-2">
            {MENUS[usuario.perfil].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={classeLink}>{item.rotulo}</Link>
              </li>
            ))}
          </ul>
        </Secao>
      </Pagina>
    </>
  );
}
