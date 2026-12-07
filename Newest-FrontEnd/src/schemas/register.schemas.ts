import { z } from 'zod';
import { USERNAME_MESSAGE, USERNAME_PATTERN } from '@/lib/username';
import { newPassword } from './password';

export const RegisterSchema = z.object({
  name: z.string()
    .min(3, 'Nome deve ter pelo menos 3 caracteres')
    .max(30, 'Nome pode ter no máximo 30 caracteres')
    .regex(USERNAME_PATTERN, USERNAME_MESSAGE),
  email: z.string()
    .email('Email inválido'),
  password: newPassword(),
  bio: z.string()
    .max(200, 'Bio pode ter no máximo 200 caracteres')
    .optional(),
  avatar: z.instanceof(File).optional()
});

export type RegisterFormData = z.infer<typeof RegisterSchema>;