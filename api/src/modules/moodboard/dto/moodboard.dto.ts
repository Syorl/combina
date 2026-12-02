import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SalvarFotoMoodboardDto {
  @IsUUID('4', { message: 'Foto inválida.' })
  fotoId!: string;
}

export class AtualizarNotaMoodboardDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(140, { message: 'A nota deve ter no máximo 140 caracteres.' })
  nota?: string | null;
}

export class ReordenarMoodboardDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(60)
  @IsUUID('4', { each: true })
  itens!: string[];
}
