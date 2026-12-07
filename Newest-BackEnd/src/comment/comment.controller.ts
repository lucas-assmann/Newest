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
import type { AuthUser } from 'src/auth/current-user.decorator';
import { CurrentUser } from 'src/auth/current-user.decorator';
import { PaginationQueryDto } from 'src/common/pagination';
import { WriteRateLimit } from 'src/common/rate-limit';
import { CommentService } from './comment.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

@Controller('comment')
export class CommentController {
  constructor(private readonly commentService: CommentService) {}

  @WriteRateLimit()
  @Post()
  create(
    @Body() createCommentDto: CreateCommentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commentService.create(createCommentDto, user.id);
  }

  @Get('post/:postId')
  findByPostId(
    @Param('postId') postId: string,
    @CurrentUser() user: AuthUser,
    @Query() page: PaginationQueryDto,
  ) {
    return this.commentService.findByPostId(postId, user.id, page);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.commentService.findOne(id, user.id);
  }

  /** Curte ou descurte (mesma rota para os dois, como no post). */
  @Patch(':id/like')
  toggleLike(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.commentService.toggleLike(id, user.id);
  }

  @WriteRateLimit()
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCommentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.commentService.update(id, dto, user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.commentService.remove(id, user.id);
  }
}
