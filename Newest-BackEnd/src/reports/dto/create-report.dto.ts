import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const REPORT_REASONS = [
  'SPAM',
  'HARASSMENT',
  'INAPPROPRIATE',
  'OTHER',
] as const;

/** Denúncia de um post OU de um comentário, com o motivo. */
export const CreateReportSchema = z
  .object({
    postId: z.string().uuid('ID do post inválido').optional(),
    commentId: z.string().uuid('ID do comentário inválido').optional(),
    reason: z.enum(REPORT_REASONS, { message: 'Escolha um motivo' }),
    details: z
      .string()
      .trim()
      .max(300, 'O texto pode ter no máximo 300 caracteres')
      .optional(),
  })
  .refine((d) => !!d.postId !== !!d.commentId, {
    message: 'Denuncie um post ou um comentário',
  })
  .refine((d) => d.reason !== 'OTHER' || !!d.details, {
    message: 'Conte o motivo da denúncia',
    path: ['details'],
  });

export class CreateReportDto extends createZodDto(CreateReportSchema) {}
