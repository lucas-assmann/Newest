// Variáveis falsas para os testes que sobem o app inteiro.
// Precisa ser importado ANTES do AppModule (o ConfigModule valida ao carregar).
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://teste:teste@localhost:5432/teste';
process.env.JWT_SECRET = 'segredo-de-teste-com-pelo-menos-32-letras';
process.env.CORS_ORIGINS = 'http://localhost:8080';
process.env.CLOUDINARY_CLOUD_NAME = 'demo';
process.env.ADMIN_EMAILS = 'admin@newest.test';
// Os testes de rota fazem login várias vezes; o limite tem teste próprio.
process.env.AUTH_RATE_LIMIT = '1000';
process.env.USER_RATE_LIMIT = '1000';
process.env.WRITE_RATE_LIMIT = '1000';
