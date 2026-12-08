/** 统一 404 与错误处理 */
import { logger } from '../utils/logger.js';

export function notFound(req, res) {
  res.status(404).json({ error: 'not_found', message: '接口不存在' });
}

export function errorHandler(error, req, res, _next) {
  const status = Number(error.status || error.statusCode || 500);
  const isServer = status >= 500;
  if (isServer) {
    logger.error('请求处理失败', { path: req.path, method: req.method, error: error.message, stack: error.stack });
  }
  res.status(status).json({
    error: error.code || (isServer ? 'internal_error' : 'request_error'),
    message: isServer ? '服务器内部错误' : error.message,
  });
}
