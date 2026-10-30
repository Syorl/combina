import { Pagina } from '@/components/layout/pagina';
import { FormAlterarSenha } from '@/features/auth/form-alterar-senha';

export default function AlterarSenha() {
  return (
    <Pagina titulo="Alterar senha">
      <p className="text-sm text-combina-text-muted">
        Ao trocar a senha, as outras sessões abertas (outros navegadores e aparelhos) são encerradas. Esta continua ativa.
      </p>
      <FormAlterarSenha />
    </Pagina>
  );
}
