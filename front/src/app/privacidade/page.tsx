import type { Metadata } from 'next';
import Link from 'next/link';
import { DocumentoLegal, type SecaoLegal } from '@/components/legal/documento-legal';
import { CONTATO_ENCARREGADO } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Política de privacidade',
  description: 'Quais dados o Combina coleta, para quê, por quanto tempo e como exercer os seus direitos (LGPD).',
  alternates: { canonical: '/privacidade' },
};

const secoes: SecaoLegal[] = [
  {
    id: 'quem',
    titulo: 'Quem somos',
    corpo: (
      <>
        <p>
          O Combina é um <strong>projeto acadêmico</strong> de planejamento de eventos. Esta política explica, em linguagem simples, como tratamos dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD).
        </p>
        <p>Controlador: a equipe do projeto. Encarregado (DPO) e canal de contato: {CONTATO_ENCARREGADO}.</p>
      </>
    ),
  },
  {
    id: 'dados',
    titulo: 'Dados que coletamos',
    corpo: (
      <ul>
        <li><strong>Cadastro:</strong> nome, e-mail, perfil e senha (guardada só como hash, nunca em texto).</li>
        <li><strong>Perfil (opcional):</strong> telefone, bio e foto. Fornecedores: nome comercial, descrição, cidade e bairro-base, raio de atendimento, logo, capa, serviços e fotos do portfólio.</li>
        <li><strong>Eventos:</strong> nome, data, cidade, bairro, endereço (opcional), convidados, orçamento, tarefas e cronograma.</li>
        <li><strong>Uso da plataforma:</strong> solicitações, propostas, contratações, pagamentos simulados, mensagens do chat, avaliações, denúncias, favoritos e notificações.</li>
        <li><strong>Segurança:</strong> registros de ações sensíveis (login, troca de senha, aceite de proposta, cancelamentos) com data, IP e navegador; e a lista das suas sessões abertas (aparelho, navegador e último acesso).</li>
      </ul>
    ),
  },
  {
    id: 'localizacao',
    titulo: 'Localização',
    corpo: (
      <>
        <p>
          Só pedimos a localização do aparelho <strong>depois do seu clique</strong> em &ldquo;Usar minha localização&rdquo;. A coordenada é usada na hora para achar a cidade (e o bairro conhecido mais próximo) e <strong>não é guardada nem registrada</strong>: guardamos apenas o código da cidade e o bairro escolhido, no seu navegador.
        </p>
        <p>
          O CEP digitado serve só para preencher cidade e bairro; <strong>o CEP e a rua não são guardados</strong>. Os outros usuários nunca veem um endereço exato: só o bairro e a cidade.
        </p>
      </>
    ),
  },
  {
    id: 'finalidades',
    titulo: 'Para que usamos (e a base legal)',
    corpo: (
      <ul>
        <li><strong>Prestar o serviço</strong> (criar conta, eventos, pedidos, propostas, contratos simulados, conversa, avaliações): execução de contrato e procedimentos preliminares (art. 7º, V).</li>
        <li><strong>Segurança e prevenção a fraudes</strong> (limites de tentativas, auditoria, sessões): legítimo interesse (art. 7º, IX) e cumprimento de obrigação legal quando aplicável.</li>
        <li><strong>Avisos do app e por e-mail</strong> sobre os seus pedidos e mensagens: execução de contrato; você escolhe o que receber em Conta &gt; Notificações (avisos de segurança ficam sempre ativos).</li>
        <li><strong>Moderação</strong> de denúncias: legítimo interesse.</li>
        <li><strong>Aceite dos termos e desta política</strong> no cadastro: consentimento, que você pode revogar excluindo a conta.</li>
      </ul>
    ),
  },
  {
    id: 'compartilhamento',
    titulo: 'Com quem compartilhamos',
    corpo: (
      <>
        <p>Não vendemos dados e não usamos publicidade nem rastreadores de terceiros.</p>
        <ul>
          <li><strong>Entre organizador e fornecedor</strong>, só o necessário para o pedido: nome, evento (data, cidade, bairro), mensagens e, depois do sinal, o endereço do evento e o telefone do fornecedor.</li>
          <li><strong>Equipe do evento:</strong> quem você convidar vê o evento, as tarefas e a agenda (sem pagamentos).</li>
          <li><strong>Administradores</strong> do projeto, para aprovar fornecedores, moderar denúncias e consultar a auditoria.</li>
          <li><strong>Serviços técnicos:</strong> a consulta de CEP (ViaCEP) e a de bairros (OpenStreetMap/Nominatim) recebem apenas o CEP ou o nome do bairro e da cidade, nunca o seu nome; o mapa usa blocos do OpenStreetMap.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'cookies',
    titulo: 'Cookies e armazenamento local',
    corpo: (
      <>
        <p>Usamos <strong>apenas cookies essenciais e de preferência</strong>, sem análise de audiência nem publicidade:</p>
        <ul>
          <li><strong>sessao</strong>: mantém você conectado (restrito ao servidor, não acessível por scripts).</li>
          <li><strong>tema</strong>: o modo claro, escuro ou do sistema.</li>
          <li><strong>local_ibge</strong> e <strong>local_bairro</strong>: a cidade e o bairro que você escolheu na busca.</li>
        </ul>
        <p>No armazenamento local do navegador guardamos conveniências: rascunhos de formulários, dicas já vistas, itens recentes e o aviso de cookies dispensado. Limpar os dados do site apaga tudo isso.</p>
      </>
    ),
  },
  {
    id: 'retencao',
    titulo: 'Por quanto tempo guardamos',
    corpo: (
      <ul>
        <li>Enquanto a conta existir. Ao <strong>excluir a conta</strong>, os dados pessoais são <strong>anonimizados</strong> (contratos ativos e ocorrências abertas precisam ser resolvidos antes).</li>
        <li>Registros de auditoria e de contratos já fechados podem ser mantidos, sem identificar você, pelo tempo necessário à segurança e à prestação de contas.</li>
        <li>Sessões expiradas e dados de demonstração podem ser apagados a qualquer momento.</li>
      </ul>
    ),
  },
  {
    id: 'direitos',
    titulo: 'Seus direitos e como exercê-los',
    corpo: (
      <>
        <p>Pela LGPD (art. 18) você pode pedir confirmação do tratamento, acesso, correção, anonimização, portabilidade, eliminação, informação sobre compartilhamento e revogar consentimentos. Boa parte você faz sozinho(a), com a conta aberta:</p>
        <ul>
          <li><strong>Exportar seus dados</strong> em JSON e <strong>excluir a conta</strong>: <Link href="/conta/privacidade">Conta &gt; Meus dados e privacidade</Link>.</li>
          <li><strong>Corrigir</strong> nome, telefone, bio e foto: <Link href="/conta">Conta &gt; Meu perfil</Link>.</li>
          <li><strong>Escolher avisos</strong>: <Link href="/conta/notificacoes">Conta &gt; Notificações</Link>.</li>
          <li><strong>Encerrar sessões</strong>: <Link href="/conta/seguranca">Conta &gt; Segurança</Link>.</li>
        </ul>
        <p>Para qualquer outro pedido, escreva para {CONTATO_ENCARREGADO}.</p>
      </>
    ),
  },
  {
    id: 'seguranca',
    titulo: 'Segurança',
    corpo: (
      <p>
        Senhas são guardadas com hash, a sessão fica em cookie restrito ao servidor, as tentativas de acesso são limitadas e as imagens enviadas passam por verificação e remoção de dados escondidos (como a localização das fotos). Nenhum sistema é 100% seguro; em caso de incidente relevante, avisaremos as pessoas afetadas.
      </p>
    ),
  },
  {
    id: 'mudancas',
    titulo: 'Mudanças nesta política',
    corpo: (
      <p>
        A versão e a data de vigência ficam no topo. Mudanças relevantes serão avisadas no app. Leia também os <Link href="/termos">Termos de uso</Link>.
      </p>
    ),
  },
];

export default function Privacidade() {
  return (
    <DocumentoLegal
      titulo="Política de privacidade"
      resumo="Projeto acadêmico: pagamentos simulados, sem rastreadores de terceiros, e a sua localização exata nunca é guardada."
      secoes={secoes}
      outro={{ href: '/termos', rotulo: 'Ler os Termos de uso' }}
    />
  );
}
