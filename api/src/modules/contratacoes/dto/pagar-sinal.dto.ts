import { IsBoolean, IsEnum, IsNotEmpty, IsOptional } from 'class-validator';
import { FormaPagamento } from '../../../generated/prisma/client';

export class PagarSinalDto {
  @IsEnum(FormaPagamento, {
    message: 'A forma de pagamento deve ser PIX ou CARTAO',
  })
  @IsNotEmpty({ message: 'A forma de pagamento é obrigatória' })
  forma!: FormaPagamento;

  @IsBoolean({ message: 'usarCredito deve ser um booleano' })
  @IsOptional()
  usarCredito?: boolean;
}
