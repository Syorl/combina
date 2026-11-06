import { IsOptional, IsString, IsUUID } from 'class-validator';

export class FiltroComplementosAgoraDto {
  @IsOptional()
  @IsString({ message: 'A categoria deve ser um texto válido.' })
  categoria?: string;

  @IsOptional()
  @IsUUID('4', { message: 'O ID do fornecedor deve ser um UUID válido.' })
  fornecedorId?: string;

  @IsOptional()
  @IsUUID('4', { message: 'O ID do bairro deve ser um UUID válido.' })
  bairroId?: string;
}
