'use client';

import { useState } from 'react';
import { mascararMoeda, mascararMoedaDaApi, mascararTelefone } from '@/lib/mascaras';
import { Campo } from './campos';

type PropsCampo = Parameters<typeof Campo>[0];

function comMascara(mascara: (texto: string) => string, extras: Partial<PropsCampo>, inicial = mascara) {
  return function CampoMascarado({ defaultValue, value, onChange, ...props }: PropsCampo) {
    const [interno, setInterno] = useState(inicial(String(defaultValue ?? '')));
    const controlado = value !== undefined;
    return (
      <Campo
        {...extras}
        {...props}
        value={controlado ? inicial(String(value)) : interno}
        onChange={(e) => {
          const mascarado = mascara(e.target.value);
          e.target.value = mascarado;
          setInterno(mascarado);
          onChange?.(e);
        }}
      />
    );
  };
}

/** Telefone brasileiro com máscara (11) 98765-4321. */
export const CampoTelefone = comMascara(mascararTelefone, { type: 'tel', inputMode: 'tel', autoComplete: 'tel-national', placeholder: '(11) 98765-4321', maxLength: 15 });

/** Valor em reais com máscara (1.234,56) sobre os centavos; o servidor já lê esse formato sem float. */
export const CampoMoeda = comMascara(mascararMoeda, { type: 'text', inputMode: 'numeric', placeholder: '0,00', maxLength: 16 }, mascararMoedaDaApi);
