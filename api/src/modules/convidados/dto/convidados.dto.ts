import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { MAXIMO_ACOMPANHANTES } from '../util/importacao';

const aparar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CriarConvidadoDto {
  @Transform(aparar)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nome!: string;

  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(254)
  contato?: string;

  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(40)
  grupo?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAXIMO_ACOMPANHANTES)
  acompanhantesPermitidos?: number;

  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(200)
  restricaoAlimentar?: string;
}

/** Campos `null` ou vazios limpam o valor. */
export class AtualizarConvidadoDto {
  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nome?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Transform(aparar)
  @IsString()
  @MaxLength(254)
  contato?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Transform(aparar)
  @IsString()
  @MaxLength(40)
  grupo?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAXIMO_ACOMPANHANTES)
  acompanhantesPermitidos?: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Transform(aparar)
  @IsString()
  @MaxLength(200)
  restricaoAlimentar?: string | null;
}

export class ImportarConvidadosDto {
  /** Texto colado ou conteúdo do CSV (até 1000 linhas). */
  @IsString()
  @MinLength(1)
  @MaxLength(200_000)
  texto!: string;
}

export class MensagemConviteDto {
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Transform(aparar)
  @IsString()
  @MaxLength(500)
  mensagem?: string | null;
}

/** Token do link do convidado: 32 bytes em base64url (43 caracteres). */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export class CheckinDto {
  @IsOptional()
  @IsString()
  @Matches(TOKEN, { message: 'QR inválido' })
  token?: string;

  @IsOptional()
  @IsUUID()
  convidadoId?: string;
}

export class EnviarRestricoesDto {
  @IsUUID()
  solicitacaoId!: string;
}

export class AcessoConviteDto {
  @IsString()
  @Matches(TOKEN, { message: 'Convite inválido' })
  token!: string;
}

export const RESPOSTAS_CONVIDADO = ['CONFIRMADO', 'TALVEZ', 'RECUSADO'] as const;

export class ResponderConviteDto extends AcessoConviteDto {
  @IsIn(RESPOSTAS_CONVIDADO)
  resposta!: (typeof RESPOSTAS_CONVIDADO)[number];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAXIMO_ACOMPANHANTES)
  acompanhantes?: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Transform(aparar)
  @IsString()
  @MaxLength(200)
  restricaoAlimentar?: string | null;
}
