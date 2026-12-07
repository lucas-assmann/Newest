/**
 * Cabeçalhos de segurança em todas as páginas:
 * - o site não pode ser aberto dentro de um iframe de outro site (clickjacking);
 * - o navegador não "adivinha" o tipo dos arquivos;
 * - outros sites não recebem o endereço completo de onde a pessoa veio;
 * - o site não pede câmera, microfone nem localização.
 */
export const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  experimental: {
    allowPrivateNetworkAccess: true,
  },
};

export default nextConfig;
