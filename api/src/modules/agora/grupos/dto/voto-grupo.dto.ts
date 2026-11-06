import { IsNotEmpty, IsUUID } from 'class-validator';

export class VotoGrupoDto {
  @IsNotEmpty({ message: 'A opção de voto é obrigatória.' })
  @IsUUID('all', { message: 'A opção votada deve ser um UUID válido.' })
  opcao!: string;
}
