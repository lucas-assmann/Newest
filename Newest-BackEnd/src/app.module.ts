import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { CommentModule } from './comment/comment.module';
import { rateLimitMessage, rateLimitThrottlers } from './common/rate-limit';
import { validateEnv } from './config/env';
import { NotificationModule } from './notification/notification.module';
import { PostsModule } from './posts/posts.module';
import { PrismaModule } from './prisma/prisma.module';
import { ReportsModule } from './reports/reports.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      // Nos testes, usa só as variáveis falsas (nunca o .env com o banco real).
      ignoreEnvFile: process.env.NODE_ENV === 'test',
    }),
    // Limites de requisições: login/cadastro, geral por conta e escrita
    // (ver common/rate-limit.ts). O guard fica no AuthModule, depois do JWT.
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: rateLimitThrottlers(config),
        errorMessage: rateLimitMessage,
      }),
    }),
    PrismaModule,
    AuthModule,
    UserModule,
    PostsModule,
    CommentModule,
    NotificationModule,
    ReportsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
