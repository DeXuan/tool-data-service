-- 工具目录种子数据（幂等 upsert）
INSERT INTO tool_catalog
  (tool_key, name, subtitle, url, category, status, icon, accent, description, features, stat, sort_order)
VALUES
  ('subhunter', '订阅猎人', '账单订阅审计', '/web/subhunter/', '理财', 'core', '订', '#1f4e79',
   '导入支付宝 / 微信 / 招商 / 工行 / 建行等 8 种账单 CSV，自动识别周期性扣款。四维置信度评分，输出年化成本与续费日历；内置校准工作台，可用真实账单回测识别准确率。',
   ARRAY['8 种账单格式', '四维置信度', '校准工作台', '续费日历'], '8 种格式', 10),
  ('suanmingbai', '算明白', '政策计算器矩阵', '/web/suanmingbai/', '理财', 'core', '算', '#1f4e79',
   '15 个政策计算器：医保、公积金、个税、年终奖、养老金、生育、失业、工伤、落户积分、房贷、国补。另附 10 城参数库，每个参数标注来源与可信度。',
   ARRAY['15 个计算器', '10 城参数库', '方案对比', '口径可溯'], '15 类政策', 20),
  ('yicibandui', '一次办对', '办事材料清单引擎', '/web/yicibandui/', '办事', 'lab', '办', '#33658a',
   '身份证换证、驾照换证、医保异地备案、公积金提取、生育津贴、劳动仲裁、长护险。勾选情况自动裁剪材料清单与办理顺序。',
   ARRAY['7 个场景', '条件裁剪', '打印清单', '进度保存'], '7 类办事', 30),
  ('hetongyaojing', '合同照妖镜', '合同风险扫描', '/web/hetongyaojing/', '办事', 'lab', '合', '#33658a',
   '按高 / 中 / 低分级扫描合同风险点，22 条规则覆盖租房 / 劳动 / 借贷 / 买卖，附白话解释与法律依据。',
   ARRAY['22 条规则', '四类合同', '报告导出', '历史记录'], '22 条规则', 40),
  ('shebeiguanjia', '设备管家', '设备生命周期台账', '/web/shebeiguanjia/', '生活', 'lab', '设', '#33658a',
   '登记设备自动计算保修到期、剩余天数、日均持有成本；90 天内到期告警，含成本图表与换机对比。',
   ARRAY['保修跟踪', '日均成本', '换机对比', '批量导入'], '8 类设备', 50),
  ('jiaoyaoxiang', '家药箱', '用药与体检档案', '/web/jiaoyaoxiang/', '健康', 'lab', '药', '#33658a',
   '药品有效期提醒、体检指标参考区间判读与趋势图、疫苗计划提醒。数据只存本机。',
   ARRAY['药品管理', '体检趋势', '疫苗提醒', '数据导出'], '3 大模块', 60)
ON CONFLICT (tool_key) DO UPDATE SET
  name = EXCLUDED.name,
  subtitle = EXCLUDED.subtitle,
  url = EXCLUDED.url,
  category = EXCLUDED.category,
  status = EXCLUDED.status,
  icon = EXCLUDED.icon,
  accent = EXCLUDED.accent,
  description = EXCLUDED.description,
  features = EXCLUDED.features,
  stat = EXCLUDED.stat,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();
