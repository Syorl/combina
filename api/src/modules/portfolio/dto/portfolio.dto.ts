import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

const aparar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class EnviarFotoDto {
  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(200)
  descricaoAlt?: string;

  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(40)
  tipoEvento?: string;
}

export class AtualizarFotoDto {
  /** Texto vazio remove a descrição (a foto deixa de aparecer na loja pública). */
  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(200)
  descricaoAlt?: string;

  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(40)
  tipoEvento?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  ordem?: number;
}

export class ReordenarFotosDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  ids: string[];
}
