import { z } from "zod";

/** Mesma regra da API: o bcrypt só usa os primeiros 72 bytes da senha. */
export const MAX_PASSWORD_BYTES = 72;

export const newPassword = () =>
  z
    .string()
    .min(6, "Senha deve ter pelo menos 6 caracteres")
    .refine(
      (value) => new TextEncoder().encode(value).length <= MAX_PASSWORD_BYTES,
      "Senha pode ter no máximo 72 caracteres",
    );
