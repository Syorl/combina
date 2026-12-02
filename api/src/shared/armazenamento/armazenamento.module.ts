import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ARMAZENAMENTO_ADAPTADOR } from './armazenamento.interface';
import { criarAdaptadorArmazenamento } from './armazenamento.factory';

@Global()
@Module({
  providers: [
    {
      provide: ARMAZENAMENTO_ADAPTADOR,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        criarAdaptadorArmazenamento({
          ARMAZENAMENTO: config.get<string>('ARMAZENAMENTO'),
          GCS_BUCKET: config.get<string>('GCS_BUCKET'),
          GCS_PREFIXO: config.get<string>('GCS_PREFIXO'),
          S3_ENDPOINT: config.get<string>('S3_ENDPOINT'),
          S3_REGIAO: config.get<string>('S3_REGIAO'),
          S3_BUCKET: config.get<string>('S3_BUCKET'),
          S3_PREFIXO: config.get<string>('S3_PREFIXO'),
          S3_ACCESS_KEY_ID: config.get<string>('S3_ACCESS_KEY_ID'),
          S3_SECRET_ACCESS_KEY: config.get<string>('S3_SECRET_ACCESS_KEY'),
          S3_FORCE_PATH_STYLE: config.get<string>('S3_FORCE_PATH_STYLE'),
        }),
    },
  ],
  exports: [ARMAZENAMENTO_ADAPTADOR],
})
export class ArmazenamentoModule {}
