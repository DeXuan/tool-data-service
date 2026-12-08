/** PostgreSQL 连接池与查询辅助 */
import pg from 'pg';
import { config } from '../config/index.js';
import { logger } from './logger.js';

const { Pool } = pg;

export const pool = new Pool({
  ...config.database,
  application_name: 'tool-data-service',
});

pool.on('error', (error) => {
  logger.error('PostgreSQL 连接池异常', { error: error.message });
});

/** 执行参数化查询 */
export function query(text, params) {
  return pool.query(text, params);
}

/** 在单个事务中执行；失败自动回滚 */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/** 健康检查：SELECT 1 */
export async function pingDatabase() {
  await pool.query('SELECT 1');
}

export async function closePool() {
  await pool.end();
}
