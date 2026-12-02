import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { ChatIoAdapter, normalizarOrigensPermitidas } from './modules/chat/gateway/socket-io.adapter';
import { interpretarTrustProxy } from './config/trust-proxy';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  app.set('trust proxy', interpretarTrustProxy(config.get<string>('TRUST_PROXY')));
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  const frontUrl = config.get<string>('FRONT_URL', 'http://localhost:3000');
  const origens = normalizarOrigensPermitidas(frontUrl, config.get<string>('CORS_ORIGENS_EXTRAS'));
  app.enableCors({ origin: origens.length === 1 ? origens[0] : origens });
  app.useWebSocketAdapter(new ChatIoAdapter(app, origens));
  app.enableShutdownHooks();

  await app.listen(Number(config.get('PORT', 4000)), '0.0.0.0');
}

void bootstrap();
