import { IsBoolean } from 'class-validator';

export class DisponivelHojeDto {
  @IsBoolean({ message: 'disponivelHoje deve ser um booleano' })
  disponivelHoje!: boolean;
}
