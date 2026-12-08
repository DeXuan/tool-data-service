/** 端到端 API smoke：健康检查 → 工具箱 → 算明白快照 → 订阅/标注/预算/账单 */
const BASE = process.env.API_BASE || 'http://127.0.0.1:9101/toolapi';
let cookie = '';

async function req(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...(options.headers || {}) },
  });
  const setCookie = response.headers.getSetCookie?.() || [];
  if (setCookie.length > 0) cookie = setCookie.map((item) => item.split(';')[0]).join('; ');
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path} -> ${response.status} ${text}`);
  return data;
}

function assert(condition, message) {
  if (!condition) throw new Error(`断言失败：${message}`);
}

const runId = Date.now();
let snapshotId = '';
let subscriptionId = '';

const health = await req('/health');
assert(health.ok === true && health.database === 'up', '健康检查通过');

const tools = await req('/toolbox/tools');
assert(Array.isArray(tools.tools) && tools.tools.length >= 2, '工具目录至少 2 项');

const created = await req('/suanmingbai/snapshots', {
  method: 'POST',
  body: JSON.stringify({
    calculator_key: 'smoke-test',
    label: `方案 ${runId}`,
    input: { amount: 1000 },
    outcome: { primaryLabel: '测试', primaryValue: '¥1,000.00', lines: [], notes: [] },
  }),
});
snapshotId = created.snapshot.id;
assert(snapshotId, '创建快照');

const list = await req('/suanmingbai/snapshots?calculator_key=smoke-test');
assert(list.snapshots.some((item) => item.id === snapshotId), '读取快照');

subscriptionId = crypto.randomUUID();
await req('/subhunter/subscriptions', {
  method: 'POST',
  body: JSON.stringify({
    subscriptions: [
      {
        id: subscriptionId,
        name: 'Smoke 测试订阅',
        merchant: 'smoke',
        amount: 25,
        cycle: 'monthly',
        nextChargeDate: '2026-12-15',
        confidence: 0.9,
        status: 'active',
      },
    ],
  }),
});
await req(`/subhunter/subscriptions/${subscriptionId}`, {
  method: 'PATCH',
  body: JSON.stringify({ amount: 30, category: '测试' }),
});

const state = await req('/subhunter/state');
assert(state.subscriptions.some((item) => item.id === subscriptionId && Number(item.amount) === 30), '订阅写入与更新');

await req('/subhunter/annotations', {
  method: 'PUT',
  body: JSON.stringify({ annotations: [{ merchant: 'smoke', predicted: true, confidence: 0.9, actual: true, amounts: [25], lastDate: '2026-11-15', labeled: true }] }),
});
await req('/subhunter/budgets', { method: 'PUT', body: JSON.stringify({ budgets: { 测试: 100 } }) });
await req('/subhunter/bills', {
  method: 'POST',
  body: JSON.stringify({
    source: 'alipay',
    encoding: 'utf-8',
    fileName: 'smoke.csv',
    transactions: [{ date: '2026-11-15', merchant: 'smoke', amount: 25 }],
  }),
});

await req(`/subhunter/subscriptions/${subscriptionId}`, { method: 'DELETE' });
await req(`/suanmingbai/snapshots/${snapshotId}`, { method: 'DELETE' });
console.log('✅ API smoke 全部通过');
