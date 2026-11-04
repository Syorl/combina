import { Pagina } from '@/components/layout/pagina';
import Link from 'next/link';
import { Secao, Selo, classeBotaoSecundario } from '@/components/ui/blocos';
import { salvarPerfil } from '@/features/fornecedores/actions';
import { MarcaLoja } from '@/features/fornecedores/marca-loja';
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
          className={`flex flex-col gap-2 rounded-2xl border-2 p-4 ${perfil.statusAprovacao === 'APROVADO' ? 'border-combina-success-text/40 bg-combina-success-bg' : perfil.statusAprovacao === 'PENDENTE' ? 'border-combina-warning-text/40 bg-combina-warning-bg' : 'border-combina-danger-text/40 bg-combina-danger-bg'}`}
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
        <p className="rounded-xl border border-combina-warning-text/40 bg-combina-warning-bg p-3 text-sm">
          Você ainda não tem perfil. Preencha os dados abaixo para enviar à aprovação.
        </p>
      )}
      {perfil ? (
        <Secao titulo="Logo e capa">
          <p className="text-sm text-combina-text-muted">Aparecem na busca, na sua loja, nas propostas e nas conversas.</p>
          <MarcaLoja logoUrl={perfil.logoUrl} capaUrl={perfil.capaUrl} />
        </Secao>
      ) : null}
      {perfil ? (
        <Secao titulo="Portfólio">
          <p className="text-sm text-combina-text-muted">Fotos dos seus trabalhos, com descrição, aparecem na sua loja.</p>
          <Link href="/fornecedor/portfolio" className={classeBotaoSecundario}>Gerenciar portfólio</Link>
        </Secao>
      ) : null}

      {perfil?.statusAprovacao === 'SUSPENSO' ? null : (
        <Secao titulo={perfil ? 'Dados do perfil' : 'Criar perfil'}>
          <FormPerfil
            acao={salvarPerfil}
            inicial={
              perfil
                ? {
                    nomeComercial: perfil.nomeComercial,
                    descricao: perfil.descricao,
                    municipioId: perfil.municipioId,
                    cidadeRotulo: `${perfil.cidade}, ${perfil.uf}`,
                    bairro: perfil.bairro ?? '',
                    raioAtendimentoKm: perfil.raioAtendimentoKm,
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
