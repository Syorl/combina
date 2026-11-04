import { IsIn, IsOptional, IsString } from 'class-validator';

export class FiltroMetricasAdminDto {
  @IsOptional()
  @IsString()
  @IsIn(['30d', '90d', '12m'])
  periodo?: '30d' | '90d' | '12m';

  @IsOptional()
  @IsString()
  dias?: string;
}
