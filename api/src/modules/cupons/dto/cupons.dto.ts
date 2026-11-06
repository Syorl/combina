import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsEnum, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, Min } from 'class-validator';
import { EscopoCupom, TipoDescontoCupom } from '../../../generated/prisma/client';

const DECIMAL = /^\d{1,8}(\.\d{1,2})?$/;
const maiuscula = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value);

export class CriarCupomDto {
  /** Opcional: sem ele o servidor gera um código aleatório. */
  @IsOptional()
  @Transform(maiuscula)
  @Matches(/^[A-Z0-9]{4,16}$/, { message: 'O código deve ter de 4 a 16 letras ou números (A–Z, 0–9).' })
  codigo?: string;

  @IsEnum(TipoDescontoCupom, { message: 'Tipo de desconto inválido.' })
  tipo!: TipoDescontoCupom;

  @Matches(DECIMAL, { message: 'Valor do desconto inválido.' })
  valor!: string;

  @IsOptional()
  @Matches(DECIMAL, { message: 'Mínimo do pedido inválido.' })
  minimoPedido?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Validade inválida.' })
  validoAte?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  limiteTotal?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limitePorCliente?: number;

  @IsEnum(EscopoCupom, { message: 'Escolha onde o cupom vale.' })
  escopo!: EscopoCupom;
}

export class AtualizarCupomDto {
  @IsOptional()
  @IsBoolean()
  ativo?: boolean;

  @IsOptional()
  @IsDateString({}, { message: 'Validade inválida.' })
  validoAte?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  limiteTotal?: number;
}

export class ValidarCupomDto {
  @Transform(maiuscula)
  @IsString()
  @Matches(/^[A-Z0-9]{4,16}$/, { message: 'Cupom inválido ou expirado.' })
  codigo!: string;

  @IsIn(['AGORA', 'PROPOSTAS'], { message: 'Contexto inválido.' })
  contexto!: 'AGORA' | 'PROPOSTAS';

  /** Agora: fornecedor do carrinho. */
  @IsOptional()
  @IsUUID('4')
  perfilFornecedorId?: string;

  /** Agora: subtotal do carrinho, só para a prévia; no pedido o servidor recalcula tudo. */
  @IsOptional()
  @Matches(DECIMAL, { message: 'Subtotal inválido.' })
  subtotal?: string;

  /** Propostas: proposta que está sendo aceita (o valor vem do servidor). */
  @IsOptional()
  @IsUUID('4')
  propostaId?: string;
}

export class SalvarFidelidadeDto {
  @IsBoolean()
  ativo!: boolean;

  @Type(() => Number)
  @IsInt()
  @Min(2, { message: 'O cartão precisa de ao menos 2 pedidos.' })
  @Max(50)
  pedidosNecessarios!: number;

  @IsEnum(TipoDescontoCupom)
  tipo!: TipoDescontoCupom;

  @Matches(DECIMAL, { message: 'Valor do prêmio inválido.' })
  valor!: string;
}

export class DesativarCupomDto {}
