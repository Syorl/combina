import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min } from 'class-validator';

export class AtualizarPerfilFornecedorDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 120)
  nomeComercial: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(3000)
  descricao: string;

  @Type(() => Number)
  @IsInt({ message: 'municipioId deve ser um número inteiro correspondente ao código IBGE.' })
  municipioId: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'raioAtendimentoKm deve ser um número inteiro.' })
  @Min(1, { message: 'raioAtendimentoKm deve ser de no mínimo 1 km.' })
  @Max(500, { message: 'raioAtendimentoKm deve ser de no máximo 500 km.' })
  raioAtendimentoKm?: number;

  @IsOptional()
  @IsUUID('4', { message: 'bairroId deve ser um UUID válido.' })
  bairroId?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(120, { message: 'bairro deve ter no máximo 120 caracteres.' })
  bairro?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(8, 20)
  telefone?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'capacidadePorDia deve ser um número inteiro.' })
  @Min(1, { message: 'capacidadePorDia deve ser de no mínimo 1.' })
  @Max(50, { message: 'capacidadePorDia deve ser de no máximo 50.' })
  capacidadePorDia?: number;

  @IsOptional()
  @IsBoolean()
  disponivelHoje?: boolean;
}
