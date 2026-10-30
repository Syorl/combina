import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Secao, Selo, classeBotaoSecundario } from '@/components/ui/blocos';
import { Campo } from '@/components/ui/campos';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { solicitarVerificacao } from '@/features/verificacao/actions';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { StatusVerificacaoFornecedor } from '@/types/dominio';

export const metadata = { title: 'Selo Verificado' };

const MINIMO_FOTOS = 3;

export default async function Verificacao() {
  const v = await buscar<StatusVerificacaoFornecedor>('/fornecedores/verificacao');
  const pedido = v.verificacao;
  const faltamFotos = Math.max(0, MINIMO_FOTOS - v.fotosValidas);
  const podePedir = !v.verificado && pedido?.status !== 'PENDENTE';

  return (
    <Pagina titulo="Selo Verificado">
      <Secao titulo="Situação">
        {v.verificado ? (
          <p className="flex items-center gap-2 text-sm"><Selo cor="verde">Verificado</Selo> Sua loja exibe o selo para os organizadores.</p>
        ) : pedido?.status === 'PENDENTE' ? (
          <p className="text-sm"><Selo cor="amarelo">Em análise</Selo> Pedido enviado em {formatarData(pedido.criadoEm)}. Avisamos quando houver decisão.</p>
        ) : pedido?.status === 'REJEITADO' ? (
          <div className="flex flex-col gap-1 text-sm">
            <p><Selo cor="vermelho">Rejeitado</Selo></p>
            <p><strong>Motivo:</strong> {pedido.motivoRejeicao ?? 'não informado'}. Ajuste e peça de novo abaixo.</p>
          </div>
        ) : (
          <p className="text-sm">O selo Verificado mostra que a equipe conferiu os dados da sua empresa e aumenta a confiança de quem contrata.</p>
        )}
        <Dados itens={[['Fotos do portfólio com descrição', `${v.fotosValidas} (mínimo ${MINIMO_FOTOS})`]]} />
        {faltamFotos > 0 && !v.verificado ? (
          <div className="flex flex-col gap-2 rounded-xl bg-combina-warning-bg p-3 text-sm text-combina-warning-text">
            <p>Faltam {faltamFotos} {faltamFotos === 1 ? 'foto' : 'fotos'} com descrição no portfólio para pedir o selo.</p>
            <Link href="/fornecedor/portfolio" className={`${classeBotaoSecundario} self-start`}>Ir ao portfólio</Link>
          </div>
        ) : null}
      </Secao>

      {podePedir ? (
        <Secao titulo="Pedir o selo">
          <FormAcao acao={solicitarVerificacao} enviar="Enviar pedido">
            {(estado) => (
              <>
                <Campo rotulo="CNPJ" id="cnpj" required inputMode="numeric" maxLength={20} defaultValue={estado.campos?.cnpj} ajuda="Só números ou com pontuação." />
                <Campo rotulo="Razão social" id="razaoSocial" required minLength={3} maxLength={150} defaultValue={estado.campos?.razaoSocial} />
                <Campo rotulo="Telefone da empresa" id="telefoneVerificado" type="tel" required minLength={8} maxLength={25} defaultValue={estado.campos?.telefoneVerificado} />
                <AreaTexto id="comprovanteEnderecoDescricao" rotulo="Comprovante de endereço (descreva o documento)" required maxLength={500} rows={3} defaultValue={estado.campos?.comprovanteEnderecoDescricao} />
              </>
            )}
          </FormAcao>
        </Secao>
      ) : null}
    </Pagina>
  );
}
