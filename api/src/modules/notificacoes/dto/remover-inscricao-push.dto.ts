import { IsOptional, IsString } from 'class-validator';

export class RemoverInscricaoPushDto {
  @IsOptional()
  @IsString({ message: 'O endpoint deve ser uma string.' })
  endpoint?: string;
}
