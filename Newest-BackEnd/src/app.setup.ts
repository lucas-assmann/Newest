import { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { ZodValidationPipe } from 'nestjs-zod';
import { PrismaExceptionFilter } from './common/prisma-exception.filter';
import { parseCorsOrigins } from './config/env';

/** Configuração comum ao app de verdade (main.ts) e aos testes de rota. */
export function configureApp(app: INestApplication) {
  // No Render o app fica atrás de um proxy: sem isto, todo mundo teria o
  // mesmo IP e o limite de tentativas do login travaria todos juntos.
  (
    app.getHttpAdapter().getInstance() as { set(k: string, v: unknown): void }
  ).set('trust proxy', true);
  // Cabeçalhos de segurança (sem X-Powered-By, nosniff, sem iframe, HSTS...).
  app.use(helmet());
  app.enableCors({
    origin: parseCorsOrigins(process.env.CORS_ORIGINS),
    credentials: true,
  });
  app.useGlobalPipes(new ZodValidationPipe());
  // Erros do banco (registro repetido, apagado...) viram 409/404, não 500.
  app.useGlobalFilters(new PrismaExceptionFilter());
  app.enableShutdownHooks();
}
