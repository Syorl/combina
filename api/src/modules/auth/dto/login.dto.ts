import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MaxLength(72)
  senha: string;

  /** "Manter conectado": a sessão dura 30 dias em vez da validade padrão do token. */
  @IsOptional()
  @IsBoolean()
  lembrar?: boolean;
}
