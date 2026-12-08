/** 初始化数据库：建表 + 工具目录种子（幂等） */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pool, closePool } from '../utils/db.js';
import { logger } from '../utils/logger.js';

const here = dirname(fileURLToPath(import.meta.url));

async function main() {
  const schema = await readFile(join(here, 'schema.sql'), 'utf8');
  const seed = await readFile(join(here, 'seed.sql'), 'utf8');
  await pool.query(schema);
  await pool.query(seed);
  logger.info('数据库 schema 与种子数据已就绪');
}

main()
  .catch((error) => {
    logger.error('数据库初始化失败', { error: error.message });
    process.exitCode = 1;
  })
  .finally(() => closePool());
