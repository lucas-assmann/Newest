import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { typedPassword } from 'src/common/password.schema';

export const LoginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: typedPassword('Informe a senha'),
});

export class LoginDto extends createZodDto(LoginSchema) {}
