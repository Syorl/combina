import { IsString, Length, MaxLength } from 'class-validator';

export class AlterarSenhaDto {
  @IsString()
  @MaxLength(72)
  senhaAtual: string;

  @IsString()
  @Length(8, 72)
  novaSenha: string;
}
