/** express-validator 统一结果处理 */
import { validationResult } from 'express-validator';

export function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  res.status(400).json({
    error: 'validation_error',
    message: '参数校验失败',
    details: result.array().map((item) => ({ field: item.path, message: item.msg })),
  });
}
