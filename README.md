# tool-data-service · 拾惠工具集数据服务

为「算明白」「订阅猎人」「拾惠工具箱」提供 PostgreSQL 持久化与匿名会话 API。

## 技术栈

- Node.js 22 + Express 4（纯 ESM）
- PostgreSQL 16（`pg` 连接池）
- 安全：`helmet` + `express-rate-limit` + `express-validator` + 签名 httpOnly Cookie（`tool_uid`）
- 日志：`winston`（结构化）
- 文档：Swagger UI（`/toolapi/docs`，OpenAPI JSON `/toolapi/openapi.json`）

## 数据表

| 表 | 用途 |
|---|---|
| `app_users` | 匿名用户（服务端签发的签名 Cookie） |
| `tool_catalog` | 工具箱工具目录（名称/描述/状态/排序） |
| `calc_snapshots` | 算明白方案快照（input/outcome JSONB，每计算器最多 5 条） |
| `sub_subscriptions` | 订阅台账 |
| `sub_bills` / `sub_transactions` | 账单导入批次与交易明细 |
| `sub_annotations` | 校准工作台人工标注 |
| `sub_budgets` | 分类月度预算 |
| `audit_events` | 写操作审计（只记录动作与对象 id） |

所有表以 `user_id` 隔离数据；金额使用 `NUMERIC`；时间使用 `TIMESTAMPTZ`。

## 本地运行

```bash
npm install
cp .env.example .env    # 填写数据库密码与 COOKIE_SECRET
npm run migrate         # 建表 + 工具目录种子（幂等）
npm start               # http://127.0.0.1:9101/toolapi/health
npm run smoke           # 需要服务已启动
```

## 部署

1. 创建数据库与角色（示例）：
   ```sql
   CREATE ROLE tool_data LOGIN PASSWORD '<password>';
   CREATE DATABASE shihui_tools OWNER tool_data;
   ```
2. 将服务部署到 `/opt/tool-data-service`，写入 `/opt/tool-data-service/.env`（`chmod 600`）。
3. `npm ci --omit=dev && npm run migrate && pm2 start src/index.js --name tool-data-api`
4. nginx 增加反向代理：
   ```nginx
   location /toolapi/ {
       proxy_pass http://127.0.0.1:9101;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```

## 安全说明

- 不存任何账号密码；用户由匿名签名 Cookie 标识，清除浏览器数据即换新身份。
- Cookie 使用 `httpOnly` + `SameSite=Lax` +（HTTPS 下）`Secure`。
- 所有写接口有参数校验与频率限制；SQL 全部参数化。
- `/toolapi/docs` 仅暴露接口结构，不暴露数据。
