import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Parte da resposta do Sightengine que usamos. */
interface SightengineResponse {
  status?: string;
  error?: { message?: string };
  nudity?: { raw?: number; partial?: number };
  violence?: { prob?: number };
}

/**
 * Moderação de imagens no Sightengine (nudez e violência).
 * Usada nas imagens dos posts e no avatar.
 */
@Injectable()
export class ImageModerationService {
  private readonly logger = new Logger(ImageModerationService.name);

  constructor(private readonly config: ConfigService) {}

  /**
   * Confere todas as imagens. Lança BadRequestException se alguma for
   * imprópria, e ServiceUnavailableException se não der para verificar:
   * nunca libera uma imagem que não foi verificada.
   */
  async assertSafe(urls: string[], message: string) {
    if (urls.length === 0) return;
    const results = await Promise.all(urls.map((url) => this.isSafe(url)));
    if (results.some((safe) => !safe)) {
      throw new BadRequestException(message);
    }
  }

  private async isSafe(imageUrl: string): Promise<boolean> {
    const apiUser = this.config.get<string>('SIGHTENGINE_USER');
    const apiSecret = this.config.get<string>('SIGHTENGINE_SECRET');
    const unavailable = new ServiceUnavailableException(
      'Não foi possível verificar as imagens agora. Tente novamente mais tarde.',
    );

    if (!apiUser || !apiSecret) {
      this.logger.error('SIGHTENGINE_USER/SIGHTENGINE_SECRET não configurados');
      throw unavailable;
    }

    let data: SightengineResponse;
    try {
      // POST com o segredo no corpo, para ele não aparecer em logs de URL.
      const response = await fetch(
        'https://api.sightengine.com/1.0/check.json',
        {
          method: 'POST',
          body: new URLSearchParams({
            url: imageUrl,
            models: 'nudity,violence',
            api_user: apiUser,
            api_secret: apiSecret,
          }),
        },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      data = (await response.json()) as SightengineResponse;
    } catch (error) {
      this.logger.error(`Falha ao chamar o Sightengine: ${String(error)}`);
      throw unavailable;
    }

    if (data?.status !== 'success') {
      this.logger.error(`Sightengine respondeu falha: ${data?.error?.message}`);
      throw unavailable;
    }

    return !(
      (data.nudity?.raw ?? 0) > 0.5 ||
      (data.nudity?.partial ?? 0) > 0.7 ||
      (data.violence?.prob ?? 0) > 0.7
    );
  }
}
