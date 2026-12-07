import { ArgumentsHost } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaExceptionFilter } from './prisma-exception.filter';

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('detalhe interno do banco', {
    code,
    clientVersion: 'teste',
  });
}

function run(code: string) {
  const json = jest.fn();
  const status = jest.fn((code: number) => ({ code, json }));
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost;
  new PrismaExceptionFilter().catch(prismaError(code), host);
  return { status: status.mock.calls[0][0], body: json.mock.calls[0][0] };
}

describe('PrismaExceptionFilter', () => {
  it.each([
    ['P2002', 409, 'Esse registro já existe'],
    ['P2025', 404, 'Registro não encontrado'],
    ['P2003', 404, 'O item relacionado não existe mais'],
  ])('%s → %i com mensagem em português', (code, status, message) => {
    expect(run(code)).toEqual({
      status,
      body: { statusCode: status, message },
    });
  });

  it('erro desconhecido continua 500, sem vazar detalhes do banco', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { status, body } = run('P9999');
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain('detalhe interno');
  });
});
