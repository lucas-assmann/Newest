import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AuthRateLimit, WriteRateLimit } from 'src/common/rate-limit';
import type { AuthUser } from 'src/auth/current-user.decorator';
import { CurrentUser } from 'src/auth/current-user.decorator';
import { Public } from 'src/auth/public.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AdminService } from 'src/reports/admin';
import { UserService } from './user.service';

// As imagens (avatar) são enviadas pelo front direto ao Cloudinary;
// aqui só chega a URL, validada no DTO.
@Controller('user')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly admin: AdminService,
  ) {}

  @Public()
  @AuthRateLimit()
  @Post()
  create(@Body() createUserDto: CreateUserDto) {
    return this.userService.create(createUserDto);
  }

  @Get('me')
  async getMe(@CurrentUser() user: AuthUser) {
    const me = await this.userService.findById(user.id);
    // O front usa para mostrar (ou não) a tela de moderação.
    return { ...me, isAdmin: this.admin.isAdminEmail(me.email) };
  }

  @WriteRateLimit()
  @Patch('me')
  update(@CurrentUser() user: AuthUser, @Body() updateUserDto: UpdateUserDto) {
    return this.userService.update(user.id, updateUserDto);
  }

  @Patch('me/password')
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.userService.changePassword(user.id, dto);
  }

  @Delete('me')
  removeMyAccount(
    @CurrentUser() user: AuthUser,
    @Body() { password }: DeleteAccountDto,
  ) {
    return this.userService.remove(user.id, password);
  }

  @Get('search')
  searchUsers(@Query('q') query?: string) {
    if (!query?.trim()) return [];
    return this.userService.searchUsers(query.trim());
  }

  @Get(':id')
  getUserById(@Param('id') id: string) {
    return this.userService.findOne(id);
  }
}
