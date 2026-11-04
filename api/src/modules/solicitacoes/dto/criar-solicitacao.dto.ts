import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';

export class CriarSolicitacaoDto {
  @IsUUID('4')
  eventoId: string;

  @IsUUID('4')
  fornecedorId: string;

  @IsOptional()
  @IsUUID('4')
  servicoId?: string;

  @IsOptional()
  @IsUUID('4')
  pacoteId?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(5, 3000)
  mensagem: string;
}
