import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ImageModerationService } from './image-moderation.service';

function sightengine(body: unknown, ok = true) {
  return { ok, json: () => Promise.resolve(body) } as Response;
}
const safe = { status: 'success', nudity: { raw: 0.01 }, violence: {} };
const unsafe = { status: 'success', nudity: { raw: 0.9 }, violence: {} };

describe('ImageModerationService', () => {
  let fetchMock: jest.SpyInstance;
  const env: Record<string, string> = {
    SIGHTENGINE_USER: 'u',
    SIGHTENGINE_SECRET: 's',
  };
  const service = new ImageModerationService({
    get: (key: string) => env[key],
  } as ConfigService);

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch');
  });
  afterEach(() => fetchMock.mockRestore());

  it('lista vazia não chama o Sightengine', async () => {
    await service.assertSafe([], 'x');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('confere cada imagem e recusa se uma delas for imprópria', async () => {
    fetchMock
      .mockResolvedValueOnce(sightengine(safe))
      .mockResolvedValueOnce(sightengine(unsafe));
    await expect(
      service.assertSafe(['a', 'b'], 'Imagem recusada'),
    ).rejects.toThrow(new BadRequestException('Imagem recusada'));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('todas seguras: passa sem erro', async () => {
    fetchMock.mockResolvedValue(sightengine(safe));
    await expect(service.assertSafe(['a'], 'x')).resolves.toBeUndefined();
  });

  it('sem conseguir verificar, recusa (503) em vez de liberar', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(service.assertSafe(['a'], 'x')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
