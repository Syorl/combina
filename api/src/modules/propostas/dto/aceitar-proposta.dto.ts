import { Transform } from 'class-transformer';
import { IsOptional, Matches } from 'class-validator';

export class AceitarPropostaDto {
  /** Cupom do fornecedor (ou da plataforma) aplicado sobre o valor da proposta; o desconto é calculado no servidor. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9]{4,16}$/, { message: 'Cupom inválido ou expirado.' })
  codigoCupom?: string;
}
