import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NotificationService } from 'src/notification/notification.service';
import { createPrismaMock, PrismaMock } from 'src/test-utils/prisma-mock';
import { CommentService } from './comment.service';

describe('CommentService.toggleLike (curtir comentário)', () => {
  let prisma: PrismaMock;
  let service: CommentService;

  beforeEach(() => {
    prisma = createPrismaMock();
    // A transação roda a função com o próprio mock como "tx".
    prisma.$transaction.mockImplementation((fn: any) => fn(prisma));
    prisma.comment.findUnique.mockResolvedValue({
      id: 'c1',
      authorId: 'autor',
      postId: 'p1',
    } as any);
    service = new CommentService(prisma, new NotificationService(prisma));
  });

  it('comentário inexistente → 404', async () => {
    prisma.comment.findUnique.mockResolvedValue(null);
    await expect(service.toggleLike('c1', 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('curtir: cria a curtida, soma 1 e avisa o autor com o comentário', async () => {
    prisma.commentLike.findUnique.mockResolvedValue(null);
    prisma.comment.update.mockResolvedValue({ likesCount: 2 } as any);

    const result = await service.toggleLike('c1', 'u1');

    expect(prisma.commentLike.create).toHaveBeenCalledWith({
      data: { userId: 'u1', commentId: 'c1' },
    });
    expect(prisma.comment.update.mock.calls[0][0].data).toEqual({
      likesCount: { increment: 1 },
    });
    expect(prisma.notification.create.mock.calls[0][0].data).toEqual({
      userId: 'autor',
      actorId: 'u1',
      type: 'COMMENT_LIKE',
      postId: 'p1',
      commentId: 'c1',
    });
    expect(result).toEqual({ commentId: 'c1', isLiked: true, likesCount: 2 });
  });

  it('curtir o próprio comentário não gera notificação', async () => {
    prisma.commentLike.findUnique.mockResolvedValue(null);
    prisma.comment.update.mockResolvedValue({ likesCount: 1 } as any);
    await service.toggleLike('c1', 'autor');
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });

  it('descurtir: apaga a curtida e a notificação dela, e tira 1', async () => {
    prisma.commentLike.findUnique.mockResolvedValue({ id: 'cl1' } as any);
    prisma.comment.update.mockResolvedValue({ likesCount: 0 } as any);

    const result = await service.toggleLike('c1', 'u1');

    expect(prisma.commentLike.delete).toHaveBeenCalledWith({
      where: { id: 'cl1' },
    });
    expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
      where: { actorId: 'u1', commentId: 'c1', type: 'COMMENT_LIKE' },
    });
    expect(prisma.comment.update.mock.calls[0][0].data).toEqual({
      likesCount: { decrement: 1 },
    });
    expect(result).toEqual({ commentId: 'c1', isLiked: false, likesCount: 0 });
  });

  it.each(['P2002', 'P2025'])(
    'clique duplo (erro %s do Prisma) devolve o estado atual em vez de 500',
    async (code) => {
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('conflito', {
          code,
          clientVersion: 'teste',
        }),
      );
      prisma.commentLike.findUnique.mockResolvedValue({ id: 'cl1' } as any);
      prisma.comment.findUniqueOrThrow.mockResolvedValue({
        likesCount: 3,
      } as any);

      await expect(service.toggleLike('c1', 'u1')).resolves.toEqual({
        commentId: 'c1',
        isLiked: true,
        likesCount: 3,
      });
    },
  );

  it('tempo real: avisa o autor do comentário ao curtir', async () => {
    const changed = jest.spyOn(NotificationService.prototype, 'changed');
    prisma.commentLike.findUnique.mockResolvedValue(null);
    prisma.comment.update.mockResolvedValue({ likesCount: 1 } as any);

    await service.toggleLike('c1', 'u1');
    expect(changed).toHaveBeenCalledWith('autor');
    changed.mockRestore();
  });

  it('tempo real: comentar avisa o autor do post', async () => {
    const changed = jest.spyOn(NotificationService.prototype, 'changed');
    prisma.post.findUnique.mockResolvedValue({ authorId: 'autor' } as any);
    prisma.comment.create.mockResolvedValue({ id: 'c9', likes: [] } as any);
    prisma.user.findMany.mockResolvedValue([]);

    await service.create(
      { content: 'oi', postId: '7f1d2c3a-0000-4000-8000-000000000000' },
      'u1',
    );
    expect(changed).toHaveBeenCalledWith('autor');
    changed.mockRestore();
  });
});
