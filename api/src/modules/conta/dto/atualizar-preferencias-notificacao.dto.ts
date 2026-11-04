import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEnum, IsOptional, ValidateNested } from 'class-validator';
import { TipoNotificacao } from '../../../generated/prisma/client';

export class ItemPreferenciaNotificacaoDto {
  @IsEnum(TipoNotificacao, { message: 'Tipo de notificação inválido.' })
  tipo: TipoNotificacao;

  @IsBoolean({ message: 'O campo plataforma deve ser booleano.' })
  plataforma: boolean;

  @IsBoolean({ message: 'O campo email deve ser booleano.' })
  email: boolean;

  @IsOptional()
  @IsBoolean({ message: 'O campo push deve ser booleano.' })
  push?: boolean;
}

export class AtualizarPreferenciasNotificacaoDto {
  @IsArray({ message: 'O campo preferencias deve ser uma lista.' })
  @ValidateNested({ each: true })
  @Type(() => ItemPreferenciaNotificacaoDto)
  preferencias: ItemPreferenciaNotificacaoDto[];
}
