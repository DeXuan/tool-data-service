/** 集中配置：全部来自环境变量，不把凭据写入代码或仓库 */
import 'dotenv/config';

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`缺少必需环境变量：${name}`);
  return value;
}

export const config = {
  port: Number(process.env.PORT || 9101),
  nodeEnv: process.env.NODE_ENV || 'production',
  cookieSecret: required('COOKIE_SECRET'),
  cookieSecure: process.env.COOKIE_SECURE === '1',
  cookieMaxAgeMs: 365 * 24 * 60 * 60 * 1000,
  database: {
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'shihui_tools',
    user: process.env.PGUSER || 'tool_data',
    password: required('PGPASSWORD'),
    max: Number(process.env.PG_POOL_MAX || 10),
    idleTimeoutMillis: 30000,
  },
  rateLimit: {
    windowMs: Number(process.env.RATE_WINDOW_MS || 60_000),
    max: Number(process.env.RATE_MAX || 300),
  },
  bodyLimit: process.env.BODY_LIMIT || '8mb',
};
