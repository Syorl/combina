import { IsBoolean, IsString, Matches } from 'class-validator';

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Não perturbe (f9-13): horários "HH:MM" no fuso de Brasília; o período pode atravessar a meia-noite. */
export class NaoPerturbeDto {
  @IsBoolean()
  ativo!: boolean;

  @IsString()
  @Matches(HORA, { message: 'Início deve estar no formato HH:MM' })
  inicio!: string;

  @IsString()
  @Matches(HORA, { message: 'Fim deve estar no formato HH:MM' })
  fim!: string;
}
