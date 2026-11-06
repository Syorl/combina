import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class PresencaGrupoDto {
  @IsNotEmpty({ message: 'A resposta de presença é obrigatória.' })
  @IsIn(['VOU', 'NAO_VOU', 'TALVEZ'], {
    message: 'A resposta deve ser VOU, NAO_VOU ou TALVEZ.',
  })
  resposta!: 'VOU' | 'NAO_VOU' | 'TALVEZ';

  @IsOptional()
  @IsString({ message: 'A preferência deve ser um texto.' })
  @MaxLength(80, { message: 'A preferência deve ter no máximo 80 caracteres.' })
  preferencia?: string;
}
