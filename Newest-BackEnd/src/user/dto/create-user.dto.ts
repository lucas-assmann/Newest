import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { cloudinaryUrl } from 'src/common/cloudinary-url.schema';
import { emailField } from 'src/common/email.schema';
import { newPassword } from 'src/common/password.schema';

export const CreateUserSchema = z.object({
  name: z
    .string()
    .min(3, 'Nome deve ter pelo menos 3 caracteres')
    .max(30, 'Nome pode ter no máximo 30 caracteres'),
  email: emailField(),
  password: newPassword(),
  bio: z.string().max(200, 'Bio pode ter no máximo 200 caracteres').optional(),
  avatar: cloudinaryUrl('Avatar inválido').optional(),
});

export class CreateUserDto extends createZodDto(CreateUserSchema) {}
