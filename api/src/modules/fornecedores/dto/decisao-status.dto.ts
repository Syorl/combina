import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class DecisaoStatusDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(3, 500)
  motivo: string;
}
