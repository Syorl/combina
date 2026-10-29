import { IsString, Length } from 'class-validator';

export class RedefinirSenhaDto {
  @IsString()
  @Length(20, 200)
  token: string;

  @IsString()
  @Length(8, 72)
  novaSenha: string;
}
