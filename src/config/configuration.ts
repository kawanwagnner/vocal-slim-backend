/**
 * Centraliza a leitura/parse das variaveis de ambiente.
 * Usado pelo @nestjs/config via `load: [configuration]`.
 */
export interface AppConfig {
  nodeEnv: string;
  port: number;
  apiPrefix: string;
  corsOrigins: string[] | boolean;
  rateLimit: {
    ttlMs: number;
    limit: number;
  };
  logLevel: string;
  tuning: {
    defaultToleranceCents: number;
    defaultWarningCents: number;
  };
}

function parseCorsOrigins(raw?: string): string[] | boolean {
  if (!raw || raw.trim() === '' || raw.trim() === '*') {
    return true; // libera todas as origens
  }
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

function toInt(raw: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export default (): AppConfig => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: toInt(process.env.PORT, 3000),
  apiPrefix: process.env.API_PREFIX ?? 'api',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  rateLimit: {
    ttlMs: toInt(process.env.RATE_LIMIT_TTL_MS, 60000),
    limit: toInt(process.env.RATE_LIMIT_MAX, 120),
  },
  logLevel: process.env.LOG_LEVEL ?? 'info',
  tuning: {
    defaultToleranceCents: toInt(process.env.DEFAULT_TOLERANCE_CENTS, 25),
    defaultWarningCents: toInt(process.env.DEFAULT_WARNING_CENTS, 50),
  },
});
