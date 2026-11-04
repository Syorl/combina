import { Injectable } from '@nestjs/common';
import { FonteBairro, Prisma, type Bairro, type Municipio } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { normalizarNomeBusca } from '../utils/localizacao.util';

export interface LocalidadeResposta {
  codigoIbge: number;
  nome: string;
  uf: string;
  latitude: number;
  longitude: number;
  capital: boolean;
}

export interface BairroProximoResposta {
  id: string;
  nome: string;
  distanciaKm: number;
}

export interface LocalidadeProximaResposta extends LocalidadeResposta {
  distanciaKm: number;
  bairro: BairroProximoResposta | null;
}

export interface BairroResposta {
  id: string;
  municipioId: number;
  nome: string;
  latitude: number;
  longitude: number;
  fonte: FonteBairro;
}

@Injectable()
export class LocalidadesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarPorTermo(termo: string, limite = 10): Promise<LocalidadeResposta[]> {
    const buscaNorm = normalizarNomeBusca(termo);
    const patternContains = `%${buscaNorm}%`;
    const patternStarts = `${buscaNorm}%`;

    const resultados = await this.prisma.$queryRaw<
      Array<{
        codigoIbge: number;
        nome: string;
        uf: string;
        latitude: Prisma.Decimal;
        longitude: Prisma.Decimal;
        capital: boolean;
      }>
    >(Prisma.sql`
      SELECT
        codigo_ibge AS "codigoIbge",
        nome,
        uf,
        latitude,
        longitude,
        capital
      FROM "municipios"
      WHERE nome_busca LIKE ${patternContains}
      ORDER BY
        capital DESC,
        CASE WHEN nome_busca LIKE ${patternStarts} THEN 0 ELSE 1 END,
        nome ASC
      LIMIT ${limite};
    `);

    return resultados.map((r) => ({
      codigoIbge: r.codigoIbge,
      nome: r.nome,
      uf: r.uf,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      capital: r.capital,
    }));
  }

  async buscarMaisProxima(lat: number, lng: number): Promise<LocalidadeProximaResposta | null> {
    const [municipios, bairroProximo] = await Promise.all([
      this.prisma.$queryRaw<
        Array<{
          codigoIbge: number;
          nome: string;
          uf: string;
          latitude: Prisma.Decimal;
          longitude: Prisma.Decimal;
          capital: boolean;
          distanciaKm: number;
        }>
      >(Prisma.sql`
        SELECT
          codigo_ibge AS "codigoIbge",
          nome,
          uf,
          latitude,
          longitude,
          capital,
          ROUND(
            6371 * 2 * ASIN(SQRT(
              POWER(SIN(RADIANS(latitude - ${lat}) / 2), 2) +
              COS(RADIANS(${lat})) * COS(RADIANS(latitude)) *
              POWER(SIN(RADIANS(longitude - ${lng}) / 2), 2)
            ))
          )::INTEGER AS "distanciaKm"
        FROM "municipios"
        ORDER BY
          6371 * 2 * ASIN(SQRT(
            POWER(SIN(RADIANS(latitude - ${lat}) / 2), 2) +
            COS(RADIANS(${lat})) * COS(RADIANS(latitude)) *
            POWER(SIN(RADIANS(longitude - ${lng}) / 2), 2)
          )) ASC
        LIMIT 1;
      `),
      this.buscarBairroMaisProximo(lat, lng, 3),
    ]);

    if (municipios.length === 0) {
      return null;
    }

    const r = municipios[0];
    return {
      codigoIbge: r.codigoIbge,
      nome: r.nome,
      uf: r.uf,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      capital: r.capital,
      distanciaKm: Number(r.distanciaKm),
      bairro: bairroProximo,
    };
  }

  async buscarBairroMaisProximo(
    lat: number,
    lng: number,
    maxDistanciaKm = 3,
  ): Promise<BairroProximoResposta | null> {
    const resultados = await this.prisma.$queryRaw<
      Array<{
        id: string;
        nome: string;
        distanciaKm: number;
      }>
    >(Prisma.sql`
      SELECT
        id,
        nome,
        ROUND(
          6371 * 2 * ASIN(SQRT(
            POWER(SIN(RADIANS(latitude - ${lat}) / 2), 2) +
            COS(RADIANS(${lat})) * COS(RADIANS(latitude)) *
            POWER(SIN(RADIANS(longitude - ${lng}) / 2), 2)
          ))
        )::INTEGER AS "distanciaKm",
        (
          6371 * 2 * ASIN(SQRT(
            POWER(SIN(RADIANS(latitude - ${lat}) / 2), 2) +
            COS(RADIANS(${lat})) * COS(RADIANS(latitude)) *
            POWER(SIN(RADIANS(longitude - ${lng}) / 2), 2)
          ))
        ) AS "distanciaExata"
      FROM "bairros"
      WHERE (
        6371 * 2 * ASIN(SQRT(
          POWER(SIN(RADIANS(latitude - ${lat}) / 2), 2) +
          COS(RADIANS(${lat})) * COS(RADIANS(latitude)) *
          POWER(SIN(RADIANS(longitude - ${lng}) / 2), 2)
        ))
      ) <= ${maxDistanciaKm}
      ORDER BY "distanciaExata" ASC
      LIMIT 1;
    `);

    if (resultados.length === 0) {
      return null;
    }

    return {
      id: resultados[0].id,
      nome: resultados[0].nome,
      distanciaKm: Number(resultados[0].distanciaKm),
    };
  }

  async buscarPorCodigo(codigoIbge: number): Promise<Municipio | null> {
    return this.prisma.municipio.findUnique({
      where: { codigoIbge },
    });
  }

  async buscarBairros(municipioId: number, busca?: string): Promise<BairroResposta[]> {
    const where: Prisma.BairroWhereInput = { municipioId };
    if (busca && busca.trim().length > 0) {
      const buscaNorm = normalizarNomeBusca(busca);
      where.nomeBusca = { contains: buscaNorm };
    }

    const bairros = await this.prisma.bairro.findMany({
      where,
      orderBy: { nome: 'asc' },
    });

    return bairros.map((b) => ({
      id: b.id,
      municipioId: b.municipioId,
      nome: b.nome,
      latitude: Number(b.latitude),
      longitude: Number(b.longitude),
      fonte: b.fonte,
    }));
  }

  async buscarBairroPorId(id: string): Promise<Bairro | null> {
    return this.prisma.bairro.findUnique({
      where: { id },
    });
  }

  async buscarBairroPorNomeBusca(municipioId: number, nomeBusca: string): Promise<Bairro | null> {
    return this.prisma.bairro.findUnique({
      where: {
        municipioId_nomeBusca: {
          municipioId,
          nomeBusca,
        },
      },
    });
  }

  async criarBairro(dados: {
    municipioId: number;
    nome: string;
    nomeBusca: string;
    latitude: number;
    longitude: number;
    fonte: FonteBairro;
  }): Promise<Bairro> {
    return this.prisma.bairro.create({
      data: {
        municipioId: dados.municipioId,
        nome: dados.nome,
        nomeBusca: dados.nomeBusca,
        latitude: new Prisma.Decimal(dados.latitude),
        longitude: new Prisma.Decimal(dados.longitude),
        fonte: dados.fonte,
      },
    });
  }

  async buscarBairrosComFonteCidade(
    limite = 10,
  ): Promise<Array<Bairro & { municipio: Municipio }>> {
    return this.prisma.bairro.findMany({
      where: { fonte: FonteBairro.CIDADE },
      include: { municipio: true },
      orderBy: { criadoEm: 'asc' },
      take: limite,
    });
  }

  async atualizarCoordenadasEFonteBairro(
    id: string,
    latitude: number,
    longitude: number,
    fonte: FonteBairro,
  ): Promise<Bairro> {
    return this.prisma.bairro.update({
      where: { id },
      data: {
        latitude: new Prisma.Decimal(latitude),
        longitude: new Prisma.Decimal(longitude),
        fonte,
      },
    });
  }
}
