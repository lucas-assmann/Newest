import { describe, expect, it } from "vitest";
import nextConfig, { securityHeaders } from "../../next.config";

describe("cabeçalhos de segurança (next.config)", () => {
  it("valem para todas as páginas", async () => {
    const rules = await nextConfig.headers();
    expect(rules).toEqual([{ source: "/:path*", headers: securityHeaders }]);
  });

  it("bloqueiam iframe de outro site e adivinhação de tipo", () => {
    const get = (key: string) => securityHeaders.find((h) => h.key === key)?.value;
    expect(get("X-Frame-Options")).toBe("DENY");
    expect(get("Content-Security-Policy")).toBe("frame-ancestors 'none'");
    expect(get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("não anunciam que o site é Next.js", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
