/** OpenAPI 3.0 描述（手写维护，随路由更新） */
export const openapi = {
  openapi: '3.0.3',
  info: {
    title: '拾惠工具集数据服务 API',
    version: '1.0.0',
    description: '算明白 / 订阅猎人 / 工具箱的持久化接口。身份为匿名签名 Cookie（tool_uid），数据按用户隔离。',
  },
  servers: [{ url: '/toolapi' }],
  paths: {
    '/health': { get: { summary: '健康检查', responses: { 200: { description: 'OK' } } } },
    '/toolbox/tools': { get: { summary: '工具目录', responses: { 200: { description: '工具列表' } } } },
    '/suanmingbai/snapshots': {
      get: {
        summary: '列出方案快照',
        parameters: [{ name: 'calculator_key', in: 'query', schema: { type: 'string' } }],
        responses: { 200: { description: '快照列表' } },
      },
      post: { summary: '保存方案快照', responses: { 201: { description: '已保存' }, 409: { description: '超过 5 条上限' } } },
      delete: { summary: '清空方案快照（可按 calculator_key）', responses: { 200: { description: '已删除' } } },
    },
    '/suanmingbai/snapshots/{id}': {
      delete: {
        summary: '删除单条快照',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: '已删除' } },
      },
    },
    '/subhunter/state': { get: { summary: '读取订阅猎人全量状态', responses: { 200: { description: 'OK' } } } },
    '/subhunter/subscriptions': {
      get: { summary: '通过 /state 读取', responses: { 200: { description: 'OK' } } },
      post: { summary: '批量新增或更新订阅', responses: { 201: { description: '已保存' } } },
      delete: { summary: '清空订阅', responses: { 200: { description: '已删除' } } },
    },
    '/subhunter/subscriptions/{id}': {
      patch: { summary: '更新订阅字段', responses: { 200: { description: '已更新' } } },
      delete: { summary: '删除订阅', responses: { 200: { description: '已删除' } } },
    },
    '/subhunter/annotations': { put: { summary: '整体替换人工标注', responses: { 200: { description: '已保存' } } } },
    '/subhunter/budgets': { put: { summary: '整体替换分类预算', responses: { 200: { description: '已保存' } } } },
    '/subhunter/bills': { post: { summary: '保存导入账单及交易明细', responses: { 201: { description: '已保存' } } } },
  },
  components: {
    securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'tool_uid' } },
  },
  security: [{ cookieAuth: [] }],
};
