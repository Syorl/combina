import { IsNotEmpty, IsString, Length } from 'class-validator';

export class CancelarContratacaoDto {
  @IsString({ message: 'O motivo deve ser uma string' })
  @IsNotEmpty({ message: 'O motivo é obrigatório' })
  @Length(1, 500, { message: 'O motivo deve ter entre 1 e 500 caracteres' })
  motivo!: string;
}
