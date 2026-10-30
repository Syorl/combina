import { Pagina } from '@/components/layout/pagina';
import { Secao, Selo } from '@/components/ui/blocos';
import { salvarPerfil } from '@/features/fornecedores/actions';
import { FormPerfil } from '@/features/fornecedores/formularios';
import { STATUS_APROVACAO } from '@/lib/formatar';
import { chamarApi } from '@/lib/api';
import { buscar } from '@/lib/servidor';
import type { PerfilFornecedor } from '@/types/dominio';

const COR = { PENDENTE: 'amarelo', APROVADO: 'verde', REJEITADO: 'vermelho', SUSPENSO: 'vermelho' } as const;

export default async function MeuPerfil() {
  // 404 aqui significa "ainda sem perfil": mostra o formulário de criação.
  const resposta = await chamarApi<PerfilFornecedor>('/fornecedores/meu-perfil');
  const perfil = resposta.ok ? resposta.dados : null;
  if (!perfil && resposta.status !== 404) await buscar('/fornecedores/meu-perfil');

  return (
    <Pagina titulo="Meu perfil">
      {perfil ? (
        <section
          aria-label="Status de aprovação"
          className={`flex flex-col gap-2 rounded-lg border-2 p-4 ${perfil.statusAprovacao === 'APROVADO' ? 'border-green-400 bg-green-50' : perfil.statusAprovacao === 'PENDENTE' ? 'border-amber-400 bg-amber-50' : 'border-red-400 bg-red-50'}`}
        >
          <p className="text-lg font-semibold">
            Status: <Selo cor={COR[perfil.statusAprovacao]}>{STATUS_APROVACAO[perfil.statusAprovacao]}</Selo>
          </p>
          {perfil.statusAprovacao === 'PENDENTE' ? (
            <p className="text-sm">Seu perfil está em análise. Você só aparece no marketplace depois de aprovado.</p>
          ) : null}
          {perfil.motivoStatus && (perfil.statusAprovacao === 'REJEITADO' || perfil.statusAprovacao === 'SUSPENSO') ? (
            <p className="text-sm"><strong>Motivo:</strong> {perfil.motivoStatus}</p>
          ) : null}
          {perfil.statusAprovacao === 'REJEITADO' ? (
            <p className="text-sm">Ajuste seu perfil abaixo e salve para pedir nova análise.</p>
          ) : null}
          {perfil.statusAprovacao === 'SUSPENSO' ? (
            <p className="text-sm">Perfis suspensos não podem ser alterados. Fale com o suporte.</p>
          ) : null}
        </section>
      ) : (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
          Você ainda não tem perfil. Preencha os dados abaixo para enviar à aprovação.
        </p>
      )}
      {perfil?.statusAprovacao === 'SUSPENSO' ? null : (
        <Secao titulo={perfil ? 'Dados do perfil' : 'Criar perfil'}>
          <FormPerfil
            acao={salvarPerfil}
            inicial={
              perfil
                ? {
                    nomeComercial: perfil.nomeComercial,
                    descricao: perfil.descricao,
                    cidade: perfil.cidade,
                    uf: perfil.uf,
                    telefone: perfil.telefone ?? '',
                  }
                : undefined
            }
          />
        </Secao>
      )}
    </Pagina>
  );
}
