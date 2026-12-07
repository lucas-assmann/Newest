// Roda antes de cada arquivo de teste unitário (ver "setupFiles" no package.json).
// Os schemas de imagem leem a conta do Cloudinary na hora de validar.
process.env.CLOUDINARY_CLOUD_NAME ??= 'demo';
