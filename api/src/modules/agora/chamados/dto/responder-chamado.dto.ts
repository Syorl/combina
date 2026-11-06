import { IsNotEmpty, IsNumber, IsPositive } from 'class-validator';
import { Type } from 'class-transformer';

export class ResponderChamadoDto {
  @IsNotEmpty({ message: 'O valor da resposta é obrigatório.' })
  @Type(() => Number)
  @IsNumber({}, { message: 'O valor deve ser numérico.' })
  @IsPositive({ message: 'O valor deve ser maior que zero.' })
  valor!: number;
}
