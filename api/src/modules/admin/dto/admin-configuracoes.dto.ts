import { IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class AtualizarConfiguracoesDto {
  /** Percentual do sinal padrão da plataforma (30% a 50%, padrão 40%). */
  @IsOptional()
  @IsInt({ message: 'Percentual de sinal deve ser um número inteiro' })
  @Min(30, { message: 'Percentual de sinal deve ser no mínimo 30%' })
  @Max(50, { message: 'Percentual de sinal deve ser no máximo 50%' })
  percentualSinalPadrao?: number;

  /** Prazo de expiração da pré-reserva em horas (12h a 168h, padrão 48h). */
  @IsOptional()
  @IsInt({ message: 'Prazo de pré-reserva deve ser em horas inteiras' })
  @Min(12, { message: 'Prazo de pré-reserva deve ser de no mínimo 12 horas' })
  @Max(168, { message: 'Prazo de pré-reserva deve ser de no máximo 168 horas (7 dias)' })
  prazoPreReservaHoras?: number;

  /** Dias de antecedência para vencimento do saldo antes da data do evento (1 a 30 dias, padrão 7). */
  @IsOptional()
  @IsInt({ message: 'Dias de vencimento do saldo deve ser um número inteiro' })
  @Min(1, { message: 'Vencimento do saldo deve ser de no mínimo 1 dia antes do evento' })
  @Max(30, { message: 'Vencimento do saldo deve ser de no máximo 30 dias antes do evento' })
  diasVencimentoSaldo?: number;

  /** Dias úteis após o evento para liberação do repasse ao fornecedor (1 a 10 dias úteis, padrão 2). */
  @IsOptional()
  @IsInt({ message: 'Dias para liberação de repasse deve ser um número inteiro' })
  @Min(1, { message: 'Prazo de liberação de repasse deve ser de no mínimo 1 dia útil' })
  @Max(10, { message: 'Prazo de liberação de repasse deve ser de no máximo 10 dias úteis' })
  diasLiberacaoRepasse?: number;

  /** Janela para abertura de ocorrência após o evento em dias (1 a 15 dias, padrão 3). */
  @IsOptional()
  @IsInt({ message: 'Janela de ocorrência deve ser um número inteiro' })
  @Min(1, { message: 'Janela de ocorrência deve ser de no mínimo 1 dia' })
  @Max(15, { message: 'Janela de ocorrência deve ser de no máximo 15 dias' })
  diasJanelaOcorrencia?: number;

  /** Valor padrão do crédito por indicação bem-sucedida em R$ (faixa 10 a 500, padrão 50). */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Crédito de indicação deve ser um valor numérico' })
  @Min(10, { message: 'Crédito de indicação deve ser no mínimo R$ 10,00' })
  @Max(500, { message: 'Crédito de indicação deve ser no máximo R$ 500,00' })
  valorCreditoIndicacao?: number;

  /** Limite de requisições por minuto do modo apresentação (100 a 5000, padrão 2000). */
  @IsOptional()
  @IsInt({ message: 'Limite do modo apresentação deve ser um número inteiro' })
  @Min(100, { message: 'Limite do modo apresentação deve ser no mínimo 100 req/min' })
  @Max(5000, { message: 'Limite do modo apresentação deve ser no máximo 5000 req/min' })
  limiteModoApresentacao?: number;
}
