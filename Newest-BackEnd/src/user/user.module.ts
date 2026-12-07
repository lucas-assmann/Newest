import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { ModerationModule } from 'src/moderation/moderation.module';
import { ReportsModule } from 'src/reports/reports.module';
import { UserService } from './user.service';
import { UserController } from './user.controller';

@Module({
  imports: [AuthModule, ModerationModule, ReportsModule],
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule {}
