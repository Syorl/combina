import { IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

export class SolicitarVerificacaoDto {
  @IsString()
  @IsNotEmpty({ message: 'O CNPJ é obrigatório' })
  cnpj: string;

  @IsString()
  @IsOptional()
  @Length(3, 150)
  razaoSocial?: string;

  @IsString()
  @IsOptional()
  @Length(8, 25)
  telefoneVerificado?: string;

  @IsString()
  @IsOptional()
  comprovanteEnderecoDescricao?: string;
}
