import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class ExcluirContaDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  senha: string;
}
