/** 拾惠工具集数据服务入口：中间件 + 路由 + 监听（保持 <100 行） */
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { attachUser } from './middleware/auth.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';
import { suanmingbaiRouter } from './routes/suanmingbai.js';
import { subhunterRouter } from './routes/subhunter.js';
import { toolboxRouter } from './routes/toolbox.js';
import { openapi } from './openapi.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: config.bodyLimit }));
app.use(cookieParser(config.cookieSecret));

app.use('/toolapi', apiLimiter);
app.use('/toolapi', attachUser);
app.use('/toolapi/health', healthRouter);
app.use('/toolapi/suanmingbai', suanmingbaiRouter);
app.use('/toolapi/subhunter', subhunterRouter);
app.use('/toolapi/toolbox', toolboxRouter);
app.get('/toolapi/openapi.json', (req, res) => res.json(openapi));
app.use('/toolapi/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: '拾惠工具集 API' }));

app.use(notFound);
app.use(errorHandler);

const server = app.listen(config.port, '127.0.0.1', () => {
  logger.info(`tool-data-service 已启动: http://127.0.0.1:${config.port}/toolapi/health`);
});

function shutdown(signal) {
  logger.info(`收到 ${signal}，正在关闭服务`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
