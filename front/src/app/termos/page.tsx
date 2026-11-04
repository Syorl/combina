import type { Metadata } from 'next';
import Link from 'next/link';
import { DocumentoLegal, type SecaoLegal } from '@/components/legal/documento-legal';
import { CONTATO_ENCARREGADO } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Termos de uso',
  description: 'Regras de uso do Combina, projeto acadêmico de planejamento de eventos.',
  alternates: { canonical: '/termos' },
};

const secoes: SecaoLegal[] = [
  {
    id: 'sobre',
    titulo: 'O que é o Combina',
    corpo: (
      <>
        <p>
          O Combina é uma plataforma que aproxima <strong>organizadores</strong> de eventos e <strong>fornecedores</strong> (buffet, fotografia, decoração e outros): o organizador cria o evento, encontra fornecedores, pede orçamento, compara propostas, contrata e acompanha tarefas, cronograma e orçamento.
        </p>
        <p>
          <strong>Este é um projeto acadêmico</strong>, feito como trabalho de faculdade. Não há empresa por trás, domínio definitivo nem atendimento comercial. Os fornecedores e eventos de demonstração são fictícios.
        </p>
      </>
    ),
  },
  {
    id: 'pagamentos',
    titulo: 'Pagamentos simulados',
    corpo: (
      <>
        <p>
          Todo pagamento no Combina é <strong>simulado</strong>: o sinal, o saldo e os reembolsos são apenas registros no sistema. <strong>Nenhum valor real é cobrado, retido ou transferido</strong> e o Combina não guarda dados de cartão.
        </p>
        <p>Os contratos fechados pela plataforma servem para demonstrar o fluxo; não substituem um contrato real entre as partes.</p>
      </>
    ),
  },
  {
    id: 'conta',
    titulo: 'Conta e perfis',
    corpo: (
      <ul>
        <li>Cada conta tem um perfil só: organizador, fornecedor ou administrador. Quem quiser os dois papéis cria duas contas.</li>
        <li>Você deve informar dados verdadeiros e manter a sua senha em segredo. Tudo o que for feito com a sua conta é de sua responsabilidade.</li>
        <li>Fornecedores passam por aprovação da equipe antes de aparecer na busca.</li>
        <li>
          Você pode ver e encerrar as sessões abertas em <Link href="/conta/seguranca">Conta &gt; Segurança</Link>.
        </li>
      </ul>
    ),
  },
  {
    id: 'regras',
    titulo: 'Como usar',
    corpo: (
      <>
        <p>Ao usar o Combina você concorda em não:</p>
        <ul>
          <li>publicar conteúdo falso, ofensivo, discriminatório ou que viole direitos de terceiros;</li>
          <li>usar a conversa, as avaliações ou os pedidos de orçamento para spam ou golpes;</li>
          <li>tentar acessar dados de outras pessoas, burlar limites do sistema ou sobrecarregá-lo;</li>
          <li>enviar imagens que você não tem direito de usar (fotos do portfólio, logo, capa e foto de perfil).</li>
        </ul>
      </>
    ),
  },
  {
    id: 'organizador-fornecedor',
    titulo: 'Organizador e fornecedor',
    corpo: (
      <>
        <p>
          A relação de contratação é entre organizador e fornecedor. O Combina oferece as ferramentas (solicitação, proposta, conversa, agenda, cancelamento com regras de reembolso simuladas e avaliação dos dois lados), mas não garante a qualidade nem a entrega de nenhum serviço.
        </p>
        <p>
          Para o outro lado conseguir atender o pedido, ele passa a ver os dados necessários: o fornecedor vê o nome do organizador, o evento (data, cidade) e as mensagens trocadas; o endereço exato do evento só é liberado depois do pagamento do sinal.
        </p>
      </>
    ),
  },
  {
    id: 'moderacao',
    titulo: 'Denúncias e moderação',
    corpo: (
      <p>
        Perfis, avaliações e mensagens podem ser denunciados. A equipe pode ocultar conteúdo, suspender fornecedores e encerrar contas que descumpram estes termos. Ações sensíveis ficam registradas em um histórico de auditoria, por segurança.
      </p>
    ),
  },
  {
    id: 'responsabilidade',
    titulo: 'Limites de responsabilidade',
    corpo: (
      <p>
        Por ser um projeto acadêmico, o Combina é oferecido <strong>no estado em que está</strong>, sem garantia de disponibilidade e sujeito a mudanças ou a ser desligado a qualquer momento. Dados de demonstração podem ser apagados sem aviso.
      </p>
    ),
  },
  {
    id: 'alteracoes',
    titulo: 'Mudanças e contato',
    corpo: (
      <>
        <p>Estes termos podem mudar; a versão e a data de vigência ficam no topo desta página. Mudanças relevantes serão avisadas no próprio app.</p>
        <p>
          Dúvidas: {CONTATO_ENCARREGADO}. Veja também a <Link href="/privacidade">Política de privacidade</Link>.
        </p>
      </>
    ),
  },
];

export default function Termos() {
  return (
    <DocumentoLegal
      titulo="Termos de uso"
      resumo="Projeto acadêmico: nada aqui tem valor comercial e todos os pagamentos são simulados."
      secoes={secoes}
      outro={{ href: '/privacidade', rotulo: 'Ler a Política de privacidade' }}
    />
  );
}
