'use client';

import { useState } from 'react';
import { Campo } from '@/components/ui/campos';
import { CampoTelefone } from '@/components/ui/campos-mascarados';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { Icone } from '@/components/ui/icones';
import { cnpjValido, mascararCnpj } from '@/lib/mascaras';
import type { EstadoForm } from '@/types/auth';

/** CNPJ com máscara enquanto digita; com os 14 números, confere os dígitos verificadores na hora. */
function CampoCnpj({ inicial }: { inicial?: string }) {
  const [valor, setValor] = useState(mascararCnpj(inicial ?? ''));
  // O erro só aparece depois de sair do campo e some assim que a pessoa volta a editar.
  const [saiu, setSaiu] = useState(Boolean(inicial));
  const completo = valor.replace(/\D/g, '').length === 14;
  const valido = completo && cnpjValido(valor);
  const erro = saiu && !valido && valor.length > 0;
  return (
    <div className="flex flex-col gap-1.5">
      <Campo
        rotulo="CNPJ"
        id="cnpj"
        required
        inputMode="numeric"
        autoComplete="off"
        placeholder="12.345.678/0001-90"
        maxLength={18}
        value={valor}
        onChange={(e) => {
          setValor(mascararCnpj(e.target.value));
          setSaiu(false);
        }}
        onBlur={() => setSaiu(true)}
        aria-invalid={erro ? true : undefined}
        aria-describedby="cnpj-situacao"
      />
      <p id="cnpj-situacao" aria-live="polite" className={`flex min-h-5 items-center gap-1.5 text-sm ${valido ? 'text-combina-success-text' : erro ? 'text-combina-danger-text' : 'text-combina-text-muted'}`}>
        {valido ? (
          <><Icone nome="check" tamanho={16} aria-hidden="true" /> CNPJ válido</>
        ) : erro ? (
          <><Icone nome="alerta" tamanho={16} aria-hidden="true" /> {completo ? 'Esse CNPJ não existe: confira os números.' : 'O CNPJ tem 14 números.'}</>
        ) : (
          'Digite os 14 números; a pontuação entra sozinha.'
        )}
      </p>
    </div>
  );
}

export function FormPedidoVerificacao({ acao }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm> }) {
  return (
    <FormAcao acao={acao} enviar="Enviar pedido">
      {(estado) => (
        <>
          <CampoCnpj inicial={estado.campos?.cnpj} />
          <Campo rotulo="Razão social" id="razaoSocial" required minLength={3} maxLength={150} defaultValue={estado.campos?.razaoSocial} ajuda="Como está no cartão do CNPJ." />
          <CampoTelefone rotulo="Telefone da empresa" id="telefoneVerificado" required defaultValue={estado.campos?.telefoneVerificado} />
          <AreaTexto id="comprovanteEnderecoDescricao" rotulo="Comprovante de endereço" required maxLength={500} rows={3} defaultValue={estado.campos?.comprovanteEnderecoDescricao} placeholder="Ex.: conta de luz de outubro em nome da empresa, Rua das Flores, 120" />
        </>
      )}
    </FormAcao>
  );
}
