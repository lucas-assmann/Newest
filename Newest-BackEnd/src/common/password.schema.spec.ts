import { LoginSchema } from 'src/auth/dto/login.dto';
import { ChangePasswordSchema } from 'src/user/dto/change-password.dto';
import { CreateUserSchema } from 'src/user/dto/create-user.dto';
import { DeleteAccountSchema } from 'src/user/dto/delete-account.dto';

const novo = (password: string) =>
  CreateUserSchema.safeParse({ name: 'ana', email: 'a@a.com', password })
    .success;

describe('regras de senha', () => {
  it('senha nova: de 6 a 72 caracteres', () => {
    expect(novo('12345')).toBe(false);
    expect(novo('123456')).toBe(true);
    expect(novo('a'.repeat(72))).toBe(true);
    expect(novo('a'.repeat(73))).toBe(false);
  });

  it('conta bytes, como o bcrypt: acento ocupa 2', () => {
    expect(novo('é'.repeat(36))).toBe(true); // 72 bytes
    expect(novo('é'.repeat(37))).toBe(false); // 74 bytes
  });

  it('a troca de senha usa a mesma regra para a nova', () => {
    const troca = (newPassword: string) =>
      ChangePasswordSchema.safeParse({ currentPassword: 'x', newPassword })
        .success;
    expect(troca('a'.repeat(72))).toBe(true);
    expect(troca('a'.repeat(73))).toBe(false);
  });

  it('login e exclusão aceitam a senha digitada, mas não textos enormes', () => {
    const login = (password: string) =>
      LoginSchema.safeParse({ email: 'a@a.com', password }).success;
    expect(login('x')).toBe(true);
    expect(login('a'.repeat(201))).toBe(false);

    expect(DeleteAccountSchema.safeParse({ password: 'x' }).success).toBe(true);
    expect(DeleteAccountSchema.safeParse({}).success).toBe(false);
  });
});
