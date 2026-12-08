/** 健康检查 */
import { Router } from 'express';
import { pingDatabase } from '../utils/db.js';

export const healthRouter = Router();

healthRouter.get('/', async (req, res, next) => {
  try {
    await pingDatabase();
    res.json({ ok: true, service: 'tool-data-service', database: 'up', time: new Date().toISOString() });
  } catch (error) {
    next(error);
  }
});
