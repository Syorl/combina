import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AdvertirFornecedorAgoraDto {
  @IsOptional()
  @IsString({ message: 'O motivo deve ser um texto.' })
  @MaxLength(300, { message: 'O motivo deve ter no máximo 300 caracteres.' })
  motivo?: string;
}
