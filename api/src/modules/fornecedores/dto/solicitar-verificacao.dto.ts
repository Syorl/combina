import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';

export class SolicitarVerificacaoDto {
  @IsString()
  @IsNotEmpty()
  @Length(14, 20)
  cnpj: string;

  @IsString()
  @IsNotEmpty()
  @Length(3, 150)
  razaoSocial: string;

  @IsString()
  @IsNotEmpty()
  @Length(8, 25)
  telefoneVerificado: string;

  @IsString()
  @IsNotEmpty()
  comprovanteEnderecoDescricao: string;
}
