import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createPrismaMock, PrismaMock } from 'src/test-utils/prisma-mock';
import { adminEmails } from './admin';
import { CreateReportSchema } from './dto/create-report.dto';
import { ReportsService } from './reports.service';

const POST = '7f1d2c3a-0000-4000-8000-000000000001';
const COMMENT = '7f1d2c3a-0000-4000-8000-000000000002';

describe('CreateReportSchema', () => {
  const ok = (body: object) => CreateReportSchema.safeParse(body).success;

  it('denuncia um post ou um comentário, nunca os dois nem nenhum', () => {
    expect(ok({ postId: POST, reason: 'SPAM' })).toBe(true);
    expect(ok({ commentId: COMMENT, reason: 'HARASSMENT' })).toBe(true);
    expect(ok({ postId: POST, commentId: COMMENT, reason: 'SPAM' })).toBe(
      false,
    );
    expect(ok({ reason: 'SPAM' })).toBe(false);
  });

  it('motivo "outro" exige o texto; texto até 300', () => {
    expect(ok({ postId: POST, reason: 'OTHER' })).toBe(false);
    expect(ok({ postId: POST, reason: 'OTHER', details: 'golpe' })).toBe(true);
    expect(ok({ postId: POST, reason: 'SPAM', details: 'x'.repeat(301) })).toBe(
      false,
    );
    expect(ok({ postId: POST, reason: 'QUALQUER' })).toBe(false);
  });
});

describe('adminEmails', () => {
  it('lê a lista separada por vírgula, sem espaços e em minúsculas', () => {
    expect([...adminEmails(' Ana@X.com, bia@y.com ,,')]).toEqual([
      'ana@x.com',
      'bia@y.com',
    ]);
    expect(adminEmails(undefined).size).toBe(0);
  });
});

describe('ReportsService', () => {
  let prisma: PrismaMock;
  let service: ReportsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReportsService(prisma);
  });

  describe('create', () => {
    it('denuncia o post de outra pessoa', async () => {
      prisma.post.findUnique.mockResolvedValue({ authorId: 'outra' } as any);
      await expect(
        service.create({ postId: POST, reason: 'SPAM' }, 'eu'),
      ).resolves.toEqual({ message: 'Denúncia enviada. Obrigado por avisar.' });
      expect(prisma.report.create).toHaveBeenCalledWith({
        data: {
          reporterId: 'eu',
          postId: POST,
          commentId: undefined,
          reason: 'SPAM',
          details: null,
        },
      });
    });

    it('conteúdo que não existe → 404', async () => {
      prisma.comment.findUnique.mockResolvedValue(null);
      await expect(
        service.create({ commentId: COMMENT, reason: 'SPAM' }, 'eu'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('não dá para denunciar o próprio conteúdo → 400', async () => {
      prisma.post.findUnique.mockResolvedValue({ authorId: 'eu' } as any);
      await expect(
        service.create({ postId: POST, reason: 'SPAM' }, 'eu'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.report.create).not.toHaveBeenCalled();
    });

    it('denunciar de novo o mesmo item → 409 com mensagem clara', async () => {
      prisma.post.findUnique.mockResolvedValue({ authorId: 'outra' } as any);
      prisma.report.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'teste',
        }),
      );
      await expect(
        service.create({ postId: POST, reason: 'SPAM' }, 'eu'),
      ).rejects.toThrow(new ConflictException('Você já denunciou isto'));
    });
  });

  describe('moderação', () => {
    it('lista só as abertas, da mais nova para a mais antiga, paginada', async () => {
      prisma.report.findMany.mockResolvedValue([]);
      await expect(service.listOpen({ limit: 5 })).resolves.toEqual({
        items: [],
        nextCursor: null,
      });
      expect(prisma.report.findMany.mock.calls[0][0]).toMatchObject({
        where: { status: 'OPEN' },
        take: 6,
      });
    });

    it('descartar muda a situação e mantém o conteúdo', async () => {
      prisma.report.findUnique.mockResolvedValue({
        id: 'r1',
        status: 'OPEN',
        postId: POST,
      } as any);
      await service.dismiss('r1');
      expect(prisma.report.update).toHaveBeenCalledWith({
        where: { id: 'r1' },
        data: { status: 'DISMISSED' },
      });
      expect(prisma.post.delete).not.toHaveBeenCalled();
    });

    it('apagar o conteúdo apaga o post ou o comentário denunciado', async () => {
      prisma.report.findUnique.mockResolvedValueOnce({
        id: 'r1',
        status: 'OPEN',
        postId: POST,
        commentId: null,
      } as any);
      await expect(service.removeContent('r1')).resolves.toEqual({
        message: 'Post apagado',
      });
      expect(prisma.post.delete).toHaveBeenCalledWith({ where: { id: POST } });

      prisma.report.findUnique.mockResolvedValueOnce({
        id: 'r2',
        status: 'OPEN',
        postId: null,
        commentId: COMMENT,
      } as any);
      await expect(service.removeContent('r2')).resolves.toEqual({
        message: 'Comentário apagado',
      });
      expect(prisma.comment.delete).toHaveBeenCalledWith({
        where: { id: COMMENT },
      });
    });

    it('denúncia inexistente ou já descartada → 404', async () => {
      prisma.report.findUnique.mockResolvedValueOnce(null);
      await expect(service.dismiss('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      prisma.report.findUnique.mockResolvedValueOnce({
        id: 'r1',
        status: 'DISMISSED',
      } as any);
      await expect(service.removeContent('r1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
