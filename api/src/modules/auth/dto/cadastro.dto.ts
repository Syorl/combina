import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';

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

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Aceite dos termos é obrigatório' })
  @Length(1, 10, { message: 'Versão dos termos deve ter entre 1 e 10 caracteres' })
  aceiteTermosVersao: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @IsString()
  @Length(3, 20)
  codigoIndicacao?: string;
}
