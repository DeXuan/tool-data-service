/** 工具箱：工具目录 API（内容来自 tool_catalog 表） */
import { Router } from 'express';
import { query } from '../utils/db.js';

export const toolboxRouter = Router();

toolboxRouter.get('/tools', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT tool_key, name, subtitle, url, category, status, icon, accent, description, features, stat
         FROM tool_catalog ORDER BY sort_order, tool_key`,
    );
    res.json({
      tools: result.rows.map((row) => ({
        key: row.tool_key,
        name: row.name,
        sub: row.subtitle,
        url: row.url,
        group: row.category,
        status: row.status,
        icon: row.icon,
        ac: row.accent,
        desc: row.description,
        feats: row.features,
        stat: row.stat,
      })),
    });
  } catch (error) {
    next(error);
  }
});
