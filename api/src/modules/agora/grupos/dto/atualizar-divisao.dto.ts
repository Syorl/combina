import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ItemDivisaoManualDto {
  @IsUUID('all', { message: 'ID do participante inválido.' })
  participanteId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'O valor deve ser numérico.' })
  @IsPositive({ message: 'O valor deve ser positivo.' })
  valor?: number;

  @IsOptional()
  @IsBoolean({ message: 'O status de acertou deve ser booleano.' })
  acertou?: boolean;
}

export class AtualizarDivisaoDto {
  @IsArray({ message: 'Itens de divisão deve ser uma lista.' })
  @ValidateNested({ each: true })
  @Type(() => ItemDivisaoManualDto)
  itens!: ItemDivisaoManualDto[];
}
