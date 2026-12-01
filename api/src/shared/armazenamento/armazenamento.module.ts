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
        }),
    },
  ],
  exports: [ARMAZENAMENTO_ADAPTADOR],
})
export class ArmazenamentoModule {}
