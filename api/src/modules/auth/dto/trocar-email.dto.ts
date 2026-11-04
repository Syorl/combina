import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

export class TrocarEmailDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Informe um e-mail válido' })
  @MaxLength(254)
  novoEmail: string;

  @IsString()
  @MaxLength(72)
  senha: string;
}

export class ConfirmarEmailDto {
  @IsString()
  @Length(20, 200, { message: 'Link de confirmação inválido' })
  token: string;
}
