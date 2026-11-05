import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';

export class EnviarMensagemDto {
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      const aparado = value.trim();
      return aparado.length > 0 ? aparado : undefined;
    }
    return value;
  })
  @IsOptional()
  @IsString()
  @Length(1, 2000)
  texto?: string;
}

export class FiltroMensagensDto {
  @IsOptional()
  @IsUUID('4')
  antes?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limite?: number;
}
