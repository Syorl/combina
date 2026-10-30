import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { AlvoDenuncia, MotivoDenuncia } from '../../../generated/prisma/client';

export class CriarDenunciaDto {
  @IsEnum(AlvoDenuncia)
  alvo: AlvoDenuncia;

  @IsUUID('4')
  alvoId: string;

  @IsEnum(MotivoDenuncia)
  motivo: MotivoDenuncia;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(1000)
  descricao?: string;
}
