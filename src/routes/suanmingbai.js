/** 算明白：方案快照 API */
import { Router } from 'express';
import { body, param, query as queryValidator } from 'express-validator';
import { randomUUID } from 'node:crypto';
import { query } from '../utils/db.js';
import { validate } from '../middleware/validator.js';

const MAX_SNAPSHOTS_PER_CALCULATOR = 5;

function rowToSnapshot(row) {
  return {
    id: row.id,
    label: row.label,
    createdAt: Number(row.created_at_ms ?? new Date(row.created_at).getTime()),
    calculatorKey: row.calculator_key,
    input: row.input,
    outcome: row.outcome,
  };
}

export const suanmingbaiRouter = Router();

suanmingbaiRouter.get(
  '/snapshots',
  queryValidator('calculator_key').optional().isString().isLength({ min: 1, max: 64 }),
  validate,
  async (req, res, next) => {
    try {
      const calculatorKey = req.query.calculator_key;
      const params = [req.userId];
      let sql =
        `SELECT id, calculator_key, label, input, outcome, created_at,
                (extract(epoch from created_at) * 1000)::bigint AS created_at_ms
           FROM calc_snapshots WHERE user_id = $1`;
      if (calculatorKey) {
        params.push(calculatorKey);
        sql += ` AND calculator_key = $2`;
      }
      sql += ` ORDER BY created_at DESC LIMIT 200`;
      const result = await query(sql, params);
      res.json({ snapshots: result.rows.map(rowToSnapshot) });
    } catch (error) {
      next(error);
    }
  },
);

suanmingbaiRouter.post(
  '/snapshots',
  body('calculator_key').isString().isLength({ min: 1, max: 64 }),
  body('label').isString().isLength({ min: 1, max: 80 }),
  body('input').isObject(),
  body('outcome').isObject(),
  body('id').optional().isUUID(),
  body('created_at').optional().isInt({ min: 0 }),
  validate,
  async (req, res, next) => {
    try {
      const { calculator_key: calculatorKey, label, input, outcome, id, created_at: createdAt } = req.body;
      const countResult = await query(
        `SELECT count(*)::int AS count FROM calc_snapshots WHERE user_id = $1 AND calculator_key = $2`,
        [req.userId, calculatorKey],
      );
      if (countResult.rows[0].count >= MAX_SNAPSHOTS_PER_CALCULATOR) {
        return res.status(409).json({
          error: 'snapshot_limit_reached',
          message: `每个计算器最多保存 ${MAX_SNAPSHOTS_PER_CALCULATOR} 个方案`,
        });
      }
      const snapshotId = id || randomUUID();
      const created = createdAt ? new Date(createdAt) : new Date();
      const result = await query(
        `INSERT INTO calc_snapshots (id, user_id, calculator_key, label, input, outcome, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)
         RETURNING id, calculator_key, label, input, outcome, created_at,
                   (extract(epoch from created_at) * 1000)::bigint AS created_at_ms`,
        [snapshotId, req.userId, calculatorKey, label, JSON.stringify(input), JSON.stringify(outcome), created],
      );
      await query(
        `INSERT INTO audit_events (user_id, action, entity, entity_id) VALUES ($1, 'create', 'calc_snapshot', $2)`,
        [req.userId, snapshotId],
      );
      res.status(201).json({ snapshot: rowToSnapshot(result.rows[0]) });
    } catch (error) {
      next(error);
    }
  },
);

suanmingbaiRouter.delete(
  '/snapshots/:id',
  param('id').isUUID(),
  validate,
  async (req, res, next) => {
    try {
      const result = await query(`DELETE FROM calc_snapshots WHERE id = $1 AND user_id = $2`, [
        req.params.id,
        req.userId,
      ]);
      await query(
        `INSERT INTO audit_events (user_id, action, entity, entity_id) VALUES ($1, 'delete', 'calc_snapshot', $2)`,
        [req.userId, req.params.id],
      );
      res.json({ deleted: result.rowCount });
    } catch (error) {
      next(error);
    }
  },
);

suanmingbaiRouter.delete(
  '/snapshots',
  queryValidator('calculator_key').optional().isString().isLength({ min: 1, max: 64 }),
  validate,
  async (req, res, next) => {
    try {
      const calculatorKey = req.query.calculator_key;
      const result = calculatorKey
        ? await query(`DELETE FROM calc_snapshots WHERE user_id = $1 AND calculator_key = $2`, [
            req.userId,
            calculatorKey,
          ])
        : await query(`DELETE FROM calc_snapshots WHERE user_id = $1`, [req.userId]);
      await query(
        `INSERT INTO audit_events (user_id, action, entity, entity_id)
         VALUES ($1, 'clear', 'calc_snapshot', $2)`,
        [req.userId, calculatorKey || 'all'],
      );
      res.json({ deleted: result.rowCount });
    } catch (error) {
      next(error);
    }
  },
);
