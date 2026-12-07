import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import {
  newestFirst,
  pageArgs,
  Pagination,
  toPage,
} from 'src/common/pagination';
import { ImageModerationService } from 'src/moderation/image-moderation.service';
import { NotificationService } from 'src/notification/notification.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { postSelect, toPostDto } from './post.mapper';

@Injectable()
export class PostsService {
  constructor(
    private prisma: PrismaService,
    private moderation: ImageModerationService,
    private notifications: NotificationService,
  ) {}

  /** Estado do like depois da operação (também usado após um clique duplo). */
  private async likeState(postId: string, userId: string) {
    const [like, post] = await Promise.all([
      this.prisma.like.findUnique({
        where: { userId_postId: { userId, postId } },
        select: { id: true },
      }),
      this.prisma.post.findUniqueOrThrow({
        where: { id: postId },
        select: { id: true, likesCount: true },
      }),
    ]);
    return this.likeResponse(post.id, post.likesCount, !!like);
  }

  private likeResponse(postId: string, likesCount: number, isLiked: boolean) {
    return {
      liked: isLiked,
      isLiked,
      message: isLiked ? 'Like adicionado' : 'Like removido',
      postId,
      likesCount,
    };
  }

  async toggleLike(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, authorId: true },
    });
    if (!post) {
      throw new NotFoundException('Post não encontrado');
    }

    try {
      // Tudo ou nada: like, contador e notificação nunca ficam fora de sincronia.
      const result = await this.prisma.$transaction(async (tx) => {
        const existingLike = await tx.like.findUnique({
          where: { userId_postId: { userId, postId } },
          select: { id: true },
        });

        if (existingLike) {
          await tx.like.delete({ where: { id: existingLike.id } });
          await tx.notification.deleteMany({
            where: { actorId: userId, postId, type: NotificationType.LIKE },
          });
          const updated = await tx.post.update({
            where: { id: postId },
            data: { likesCount: { decrement: 1 } },
            select: { id: true, likesCount: true },
          });
          return this.likeResponse(updated.id, updated.likesCount, false);
        }

        await tx.like.create({ data: { userId, postId } });
        const updated = await tx.post.update({
          where: { id: postId },
          data: { likesCount: { increment: 1 } },
          select: { id: true, likesCount: true },
        });
        if (post.authorId !== userId) {
          await tx.notification.create({
            data: {
              userId: post.authorId,
              actorId: userId,
              type: NotificationType.LIKE,
              postId,
            },
          });
        }
        return this.likeResponse(updated.id, updated.likesCount, true);
      });
      // Depois de gravar: o autor vê a curtida (ou a remoção) na hora.
      if (post.authorId !== userId) this.notifications.changed(post.authorId);
      return result;
    } catch (error) {
      // Clique duplo: outra requisição já criou (P2002) ou apagou (P2025) o like.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        ['P2002', 'P2025'].includes(error.code)
      ) {
        return this.likeState(postId, userId);
      }
      throw error;
    }
  }

  async getAllPosts(currentUserId: string, page: Pagination = {}) {
    const posts = await this.prisma.post.findMany({
      orderBy: newestFirst,
      select: postSelect(currentUserId),
      ...pageArgs(page),
    });
    return toPage(posts.map(toPostDto), page);
  }

  async findByUserId(
    userId: string,
    currentUserId: string,
    page: Pagination = {},
  ) {
    const posts = await this.prisma.post.findMany({
      where: { authorId: userId },
      orderBy: newestFirst,
      select: postSelect(currentUserId),
      ...pageArgs(page),
    });
    return toPage(posts.map(toPostDto), page);
  }

  async findOne(postId: string, currentUserId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: postSelect(currentUserId),
    });
    if (!post) throw new NotFoundException('Post não encontrado');
    return toPostDto(post);
  }

  async create(createPostDto: CreatePostDto, userId: string) {
    await this.moderation.assertSafe(
      createPostDto.images ?? [],
      'Uma ou mais imagens contêm conteúdo não permitido',
    );

    const post = await this.prisma.post.create({
      data: { ...createPostDto, authorId: userId },
      select: postSelect(userId),
    });

    await this.notifications.notifyMentions(
      createPostDto.content,
      userId,
      post.id,
    );

    return toPostDto(post);
  }

  /** Só o autor edita; marca editedAt e avisa só as menções novas. */
  async update(id: string, dto: UpdatePostDto, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id },
      select: { authorId: true, content: true },
    });
    if (!post) {
      throw new NotFoundException('Post não encontrado');
    }
    if (post.authorId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para editar este post',
      );
    }

    const updated = await this.prisma.post.update({
      where: { id },
      data: { ...dto, editedAt: new Date() },
      select: postSelect(userId),
    });

    if (dto.content !== undefined) {
      await this.notifications.notifyMentions(
        dto.content,
        userId,
        id,
        post.content,
      );
    }

    return toPostDto(updated);
  }

  async remove(id: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id },
      select: { authorId: true },
    });

    if (!post) {
      throw new NotFoundException('Post não encontrado');
    }

    if (post.authorId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para deletar este post',
      );
    }

    return this.prisma.post.delete({ where: { id } });
  }
}
