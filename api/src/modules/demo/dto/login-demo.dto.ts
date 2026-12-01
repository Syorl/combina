import { IsNotEmpty, IsString, Length } from 'class-validator';

export class LoginDemoDto {
  @IsString({ message: 'Token deve ser um texto' })
  @IsNotEmpty({ message: 'Token é obrigatório' })
  @Length(16, 128, { message: 'Token de demo inválido' })
  token!: string;
}
