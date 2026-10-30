import { IsEnum, IsNotEmpty } from 'class-validator';
import { FormaPagamento } from '../../../generated/prisma/client';

export class PagarSaldoDto {
  @IsEnum(FormaPagamento, {
    message: 'A forma de pagamento deve ser PIX ou CARTAO',
  })
  @IsNotEmpty({ message: 'A forma de pagamento é obrigatória' })
  forma!: FormaPagamento;
}
