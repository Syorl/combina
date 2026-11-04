import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, classeLink } from '@/components/ui/blocos';

export const metadata = { title: 'Ajuda' };

const TOPICOS: Array<[string, string, string, string]> = [
  ['Algo deu errado num evento contratado', 'Abra uma ocorrência na página da contratação (até 7 dias depois do evento). O repasse ao fornecedor fica congelado até a equipe decidir.', '/ocorrencias', 'Minhas ocorrências'],
  ['Vi algo que não devia (perfil, avaliação, mensagem)', 'Use o botão “Denunciar” no próprio perfil, avaliação ou mensagem. A equipe analisa e você acompanha o andamento.', '/denuncias', 'Minhas denúncias'],
  ['Quero trocar senha, e-mail ou ver onde estou conectado', 'Em Segurança você troca a senha e o e-mail e encerra sessões de outros aparelhos.', '/conta/seguranca', 'Segurança da conta'],
  ['Quero escolher quais avisos receber', 'Cada tipo de aviso pode ser ligado ou desligado por canal; os avisos de segurança ficam sempre ligados.', '/conta/notificacoes', 'Notificações'],
  ['Quero baixar ou apagar meus dados', 'Você baixa uma cópia dos seus dados ou exclui a conta em Privacidade.', '/conta/privacidade', 'Meus dados e privacidade'],
];

/** Central de ajuda dentro do app: para onde ir em cada situação (sem canal de atendimento inventado). */
export default function Ajuda() {
  return (
    <Pagina titulo="Ajuda">
      <Secao titulo="Para onde ir quando…">
        <ul className="flex flex-col divide-y divide-combina-border-light">
          {TOPICOS.map(([titulo, texto, href, rotulo]) => (
            <li key={href} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
              <h3 className="font-extrabold">{titulo}</h3>
              <p className="text-sm text-combina-text-subtle">{texto}</p>
              <Link href={href} className={`${classeLink} inline-flex min-h-11 items-center self-start`}>{rotulo} →</Link>
            </li>
          ))}
        </ul>
      </Secao>
    </Pagina>
  );
}
