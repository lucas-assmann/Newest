import { Module } from '@nestjs/common';
import { ModerationModule } from 'src/moderation/moderation.module';
import { UserService } from './user.service';
import { UserController } from './user.controller';

@Module({
  imports: [ModerationModule],
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule {}
