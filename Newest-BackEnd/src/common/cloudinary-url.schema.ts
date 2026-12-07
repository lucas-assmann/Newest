import { z } from 'zod';

/** Começo obrigatório de toda imagem: a conta do Newest no Cloudinary. */
export function cloudinaryPrefix(cloudName: string) {
  return `https://res.cloudinary.com/${cloudName}/image/upload/`;
}

/**
 * Só aceita imagens hospedadas na conta Cloudinary do Newest
 * (`CLOUDINARY_CLOUD_NAME`, a mesma para onde o front envia).
 * Impede links para sites quaisquer, para outras contas do Cloudinary
 * ou esquemas como `javascript:`.
 *
 * A variável é lida na hora de validar (não ao importar), porque os DTOs
 * são carregados antes de o ConfigModule ler o `.env`.
 */
export const cloudinaryUrl = (message = 'A imagem precisa ser do Cloudinary') =>
  z
    .string()
    .url(message)
    .refine((url) => {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
      // Sem a conta configurada, recusa tudo (a API nem sobe sem ela).
      return !!cloudName && url.startsWith(cloudinaryPrefix(cloudName));
    }, message);
