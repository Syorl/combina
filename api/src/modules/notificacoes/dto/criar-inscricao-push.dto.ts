import { Type } from 'class-transformer';
import { IsNotEmpty, IsObject, IsOptional, IsString, ValidateNested } from 'class-validator';

export class ChavesPushDto {
  @IsString({ message: 'A chave p256dh deve ser uma string.' })
  @IsNotEmpty({ message: 'A chave p256dh é obrigatória.' })
  p256dh: string;

  @IsString({ message: 'A chave auth deve ser uma string.' })
  @IsNotEmpty({ message: 'A chave auth é obrigatória.' })
  auth: string;
}

export class CriarInscricaoPushDto {
  @IsString({ message: 'O endpoint deve ser uma string.' })
  @IsNotEmpty({ message: 'O endpoint é obrigatório.' })
  endpoint: string;

  @IsOptional()
  @IsObject({ message: 'O campo keys deve ser um objeto.' })
  @ValidateNested()
  @Type(() => ChavesPushDto)
  keys?: ChavesPushDto;

  @IsOptional()
  @IsString({ message: 'A chave p256dh deve ser uma string.' })
  p256dh?: string;

  @IsOptional()
  @IsString({ message: 'A chave auth deve ser uma string.' })
  auth?: string;

  @IsOptional()
  @IsString({ message: 'O userAgent deve ser uma string.' })
  userAgent?: string;
}
