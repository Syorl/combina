import { Cartao } from '@/components/ui/campos';
import { FormEsqueciSenha } from '@/features/auth/formularios';

export default function EsqueciSenha() {
  return (
    <Cartao titulo="Recuperar senha">
      <FormEsqueciSenha />
    </Cartao>
  );
}
