import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { emailField } from 'src/common/email.schema';
import { typedPassword } from 'src/common/password.schema';

export const LoginSchema = z.object({
  email: emailField(),
  password: typedPassword('Informe a senha'),
});

export class LoginDto extends createZodDto(LoginSchema) {}
