import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class PedirSubstitutosDto {
  @IsArray({ message: 'fornecedorIds deve ser um array de IDs' })
  @ArrayMinSize(1, { message: 'Informe pelo menos um fornecedor substituto' })
  @IsUUID('4', { each: true, message: 'Cada fornecedorId deve ser um UUID válido' })
  fornecedorIds: string[];
}
