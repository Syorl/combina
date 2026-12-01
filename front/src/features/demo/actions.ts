'use server';

import { redirect } from 'next/navigation';
import { chamarApi } from '@/lib/api';
import { iniciarSessao } from '@/lib/sessao';
import type { Usuario } from '@/types/auth';

interface RespostaCenario {
  ok: boolean;
  mensagem: string;
  cenario: {
    organizadorId: string;
    eventoId: string;
    propostasCompararQtd: number;
    contratacaoId: string;
    grupoAgoraId: string;
    fornecedorAgoraId: string;
    adminAtencaoItensQtd: number;
  };
}

interface RespostaToken {
  token: string;
  expiraEmSegundos: number;
  papel: string;
  usuario: {
    id: string;
    nome: string;
    email: string;
    perfil: string;
  };
}

interface RespostaLogin {
  accessToken: string;
  usuario: Usuario;
}

export async function montarCenarioDemoAction(): Promise<{
  ok: boolean;
  mensagem?: string;
  erro?: string;
}> {
  const resposta = await chamarApi<RespostaCenario>('/dev/demo/cenario', {
    metodo: 'POST',
  });

  if (!resposta.ok || !resposta.dados) {
    return {
      ok: false,
      erro: resposta.erro || 'Falha ao montar o cenário de demonstração.',
    };
  }

  return {
    ok: true,
    mensagem: resposta.dados.mensagem,
  };
}

export async function entrarDemoAction(
  papel: 'organizador' | 'fornecedor' | 'admin',
): Promise<{ erro?: string }> {
  // 1. Gera token de uso único (60 s) na API
  const respostaToken = await chamarApi<RespostaToken>('/dev/demo/token', {
    metodo: 'POST',
    corpo: { papel },
  });

  if (!respostaToken.ok || !respostaToken.dados) {
    return {
      erro: respostaToken.erro || 'Falha ao solicitar token de acesso rápido.',
    };
  }

  const { token } = respostaToken.dados;

  // 2. Faz login com o token de uso único
  const respostaLogin = await chamarApi<RespostaLogin>('/dev/demo/login', {
    metodo: 'POST',
    corpo: { token },
  });

  if (!respostaLogin.ok || !respostaLogin.dados) {
    return {
      erro: respostaLogin.erro || 'Falha ao autenticar com token de demonstração.',
    };
  }

  // 3. Grava o cookie de sessão do front
  await iniciarSessao(respostaLogin.dados.accessToken);

  // 4. Redireciona para o destino adequado conforme o papel
  if (papel === 'admin') {
    redirect('/admin/atencao');
  } else if (papel === 'fornecedor') {
    redirect('/fornecedor/painel');
  } else {
    redirect('/organizador/eventos');
  }
}
