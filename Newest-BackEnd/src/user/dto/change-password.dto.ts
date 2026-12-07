import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { newPassword, typedPassword } from 'src/common/password.schema';

export const ChangePasswordSchema = z.object({
  currentPassword: typedPassword('Informe a senha atual'),
  newPassword: newPassword(),
});

export class ChangePasswordDto extends createZodDto(ChangePasswordSchema) {}
