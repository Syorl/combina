import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsString, Length, MaxLength } from 'class-validator';

/** ADMIN não pode ser escolhido no cadastro público. */
export const PERFIS_CADASTRO = ['ORGANIZADOR', 'FORNECEDOR'] as const;
export type PerfilCadastro = (typeof PERFIS_CADASTRO)[number];

export class CadastroDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 120)
  nome: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Length(8, 72)
  senha: string;

  @IsIn(PERFIS_CADASTRO)
  perfil: PerfilCadastro;
}
