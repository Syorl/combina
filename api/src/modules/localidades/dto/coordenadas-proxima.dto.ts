import { Type } from 'class-transformer';
import { IsNumber, Max, Min } from 'class-validator';
import { LIMITES_BRASIL } from '../utils/localizacao.util';

export class CoordenadasProximaDto {
  @Type(() => Number)
  @IsNumber({}, { message: 'Latitude deve ser um número válido.' })
  @Min(LIMITES_BRASIL.LATITUDE_MIN, {
    message: `Latitude deve ser no mínimo ${LIMITES_BRASIL.LATITUDE_MIN}.`,
  })
  @Max(LIMITES_BRASIL.LATITUDE_MAX, {
    message: `Latitude deve ser no máximo ${LIMITES_BRASIL.LATITUDE_MAX}.`,
  })
  lat: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'Longitude deve ser um número válido.' })
  @Min(LIMITES_BRASIL.LONGITUDE_MIN, {
    message: `Longitude deve ser no mínimo ${LIMITES_BRASIL.LONGITUDE_MIN}.`,
  })
  @Max(LIMITES_BRASIL.LONGITUDE_MAX, {
    message: `Longitude deve ser no máximo ${LIMITES_BRASIL.LONGITUDE_MAX}.`,
  })
  lng: number;
}
