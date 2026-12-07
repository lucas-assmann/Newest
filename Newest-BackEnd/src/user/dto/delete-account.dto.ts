import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { typedPassword } from 'src/common/password.schema';

/** Excluir a conta pede a senha: um token roubado não basta para apagar tudo. */
export const DeleteAccountSchema = z.object({
  password: typedPassword('Informe sua senha para excluir a conta'),
});

export class DeleteAccountDto extends createZodDto(DeleteAccountSchema) {}
