import { IsOptional, IsString, Length } from 'class-validator';

export class AceitarTermosDto {
  @IsOptional()
  @IsString()
  @Length(1, 20)
  versao?: string;
}
