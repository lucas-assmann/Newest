import { BadRequestException } from '@nestjs/common';
import { extractMentions } from 'src/notification/notification.service';
import { CreateUserSchema } from 'src/user/dto/create-user.dto';
import { UserService } from 'src/user/user.service';
import { createPrismaMock } from 'src/test-utils/prisma-mock';

const cadastro = (name: string) =>
  CreateUserSchema.safeParse({ name, email: 'a@a.com', password: '123456' })
    .success;

describe('nome de usuário e menção', () => {
  it('cadastro aceita letras (com acento), números e _', () => {
    expect(cadastro('ana_2')).toBe(true);
    expect(cadastro('TIAGÃO')).toBe(true);
    expect(cadastro('joão123')).toBe(true);
  });

  it('cadastro recusa espaço e símbolos', () => {
    expect(cadastro('ana maria')).toBe(false);
    expect(cadastro('ana.maria')).toBe(false);
    expect(cadastro('ana-maria')).toBe(false);
  });

  it('a menção reconhece nomes com acento (antes parava no "Ã")', () => {
    expect(extractMentions('oi @TIAGÃO e @joão_2, tudo bem?')).toEqual([
      'TIAGÃO',
      'joão_2',
    ]);
  });

  describe('editar o perfil', () => {
    const prisma = createPrismaMock();
    const service = new UserService(
      prisma,
      {} as any,
      {} as any,
      {
        isAdminEmail: () => false,
      } as any,
    );

    beforeEach(() => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.update.mockResolvedValue({ id: '1' } as any);
    });

    it('conta antiga com espaço no nome salva a bio sem trocar o nome', async () => {
      prisma.user.findUnique.mockResolvedValue({
        name: 'nome antigo',
        avatar: null,
      } as any);
      await service.update('1', { name: 'nome antigo', bio: 'oi' });
      expect(prisma.user.update).toHaveBeenCalled();
    });

    it('trocar para um nome com espaço → 400', async () => {
      prisma.user.update.mockClear();
      prisma.user.findUnique.mockResolvedValue({
        name: 'ana',
        avatar: null,
      } as any);
      await expect(
        service.update('1', { name: 'ana maria' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});
