import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { cloudinaryUrl } from 'src/common/cloudinary-url.schema';
import { emailField } from 'src/common/email.schema';
import { newPassword } from 'src/common/password.schema';
import { USERNAME_MESSAGE, USERNAME_PATTERN } from 'src/common/username';

export const CreateUserSchema = z.object({
  name: z
    .string()
    .min(3, 'Nome deve ter pelo menos 3 caracteres')
    .max(30, 'Nome pode ter no máximo 30 caracteres')
    .regex(USERNAME_PATTERN, USERNAME_MESSAGE),
  email: emailField(),
  password: newPassword(),
  bio: z.string().max(200, 'Bio pode ter no máximo 200 caracteres').optional(),
  avatar: cloudinaryUrl('Avatar inválido').optional(),
});

export class CreateUserDto extends createZodDto(CreateUserSchema) {}
