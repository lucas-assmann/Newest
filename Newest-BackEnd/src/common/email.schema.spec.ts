import { LoginSchema } from 'src/auth/dto/login.dto';
import { CreateUserSchema } from 'src/user/dto/create-user.dto';
import { UpdateUserSchema } from 'src/user/dto/update-user.dto';
import { sameEmail } from './email.schema';

describe('e-mail', () => {
  it('cadastro, edição e login guardam/buscam sem espaços e em minúsculas', () => {
    const base = { name: 'ana', password: '123456' };
    expect(
      CreateUserSchema.parse({ ...base, email: '  Ana@Exemplo.COM ' }).email,
    ).toBe('ana@exemplo.com');
    expect(UpdateUserSchema.parse({ email: 'ANA@X.com' }).email).toBe(
      'ana@x.com',
    );
    expect(LoginSchema.parse({ email: 'Ana@X.com', password: 'x' }).email).toBe(
      'ana@x.com',
    );
  });

  it('continua recusando e-mail inválido', () => {
    expect(
      LoginSchema.safeParse({ email: 'não é email', password: 'x' }).success,
    ).toBe(false);
  });

  it('busca no banco sem diferenciar maiúsculas (contas antigas)', () => {
    expect(sameEmail('ana@x.com')).toEqual({
      equals: 'ana@x.com',
      mode: 'insensitive',
    });
  });
});
