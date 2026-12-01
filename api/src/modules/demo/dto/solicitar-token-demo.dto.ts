import { IsIn, IsOptional, IsString } from 'class-validator';

export const PAPEIS_DEMO = ['organizador', 'fornecedor', 'admin'] as const;
export type PapelDemo = (typeof PAPEIS_DEMO)[number];

export class SolicitarTokenDemoDto {
  @IsOptional()
  @IsIn(PAPEIS_DEMO, {
    message: 'Papel de demo deve ser organizador, fornecedor ou admin',
  })
  papel?: PapelDemo;

  @IsOptional()
  @IsString({ message: 'E-mail deve ser um texto' })
  email?: string;
}
