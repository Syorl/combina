import { redirect } from 'next/navigation';
import { Cenario } from '@/features/localizacao/cenario';
import { ehCaminhoRelativoSeguro } from '@/lib/formatar';
import { obterUsuario } from '@/lib/sessao';
import { PopupAcesso, type AbaAcesso } from './popup-acesso';

const AVISOS: Record<string, string> = {
  'senha-redefinida': 'Senha redefinida. Entre com a nova senha.',
  'sessao-expirada': 'Sua sessão expirou. Entre novamente.',
  'conta-excluida': 'Conta excluída. Seus dados pessoais foram anonimizados.',
};

export interface BuscaAcesso {
  aviso?: string;
  voltar?: string;
  /** Código de indicação vindo do link `?indicacao=` (só letras e números; a API valida de novo). */
  indicacao?: string;
}

const codigoIndicacao = (v?: string): string | undefined => (v && /^[A-Za-z0-9]{3,20}$/.test(v) ? v.toUpperCase() : undefined);

/** Só caminhos internos (nunca URL externa, `//host` nem outra tela de acesso): evita open redirect e laço de login. */
export const voltarSeguro = (v?: string): string | undefined => (v && ehCaminhoRelativoSeguro(v) && !v.startsWith('/auth') ? v : undefined);

/**
 * Entrar / criar conta / recuperar senha como popup. Aberto por cima da página atual (`modo="rota"`, rota interceptada)
 * ou direto pela URL (`modo="pagina"`, sobre o cenário desfocado, nunca um fundo vazio).
 */
export async function PaginaAcesso({ aba, modo, busca }: { aba: AbaAcesso; modo: 'rota' | 'pagina'; busca: BuscaAcesso }) {
  // Já entrou (ex.: clicou num atalho de visitante estando logado): vai direto para onde queria ir.
  if (await obterUsuario()) redirect(voltarSeguro(busca.voltar) ?? '/painel');
  const popup = <PopupAcesso inicial={aba} modo={modo} voltar={voltarSeguro(busca.voltar)} indicacao={codigoIndicacao(busca.indicacao)} aviso={busca.aviso ? AVISOS[busca.aviso] : undefined} />;
  if (modo === 'rota') return popup;
  return (
    <main>
      <Cenario />
      {popup}
    </main>
  );
}
