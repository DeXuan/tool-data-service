/** 订阅猎人：订阅 / 账单 / 标注 / 预算 API */
import { Router } from 'express';
import { body, param } from 'express-validator';
import { query, withTransaction } from '../utils/db.js';
import { validate } from '../middleware/validator.js';

const CYCLES = new Set(['weekly', 'monthly', 'quarterly', 'semiannual', 'yearly']);
const MAX_SUBSCRIPTIONS = 500;
const MAX_TRANSACTIONS = 5000;

function num(value) {
  return value === null || value === undefined ? undefined : Number(value);
}

function rowToSubscription(row) {
  return {
    id: row.id,
    name: row.name,
    merchant: row.merchant,
    amount: num(row.amount),
    cycle: row.cycle,
    nextChargeDate: row.next_charge_date || undefined,
    confidence: num(row.confidence) ?? 0,
    status: row.status,
    occurrences: row.occurrences ?? undefined,
    lastChargeDate: row.last_charge_date || undefined,
    source: row.source || undefined,
    annualCost: num(row.annual_cost),
    category: row.category || undefined,
    paymentMethod: row.payment_method || undefined,
    notes: row.notes || undefined,
    createdAt: row.created_at?.toISOString?.(),
    updatedAt: row.updated_at?.toISOString?.(),
  };
}

function rowToAnnotation(row) {
  return {
    merchant: row.merchant,
    predicted: row.predicted,
    confidence: num(row.confidence),
    actual: row.actual,
    amounts: (row.amounts || []).map(Number),
    lastDate: row.last_date || '',
    labeled: row.labeled,
  };
}

function validateSubscriptionInput(item) {
  return (
    item &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    item.name.length > 0 &&
    item.name.length <= 100 &&
    typeof item.merchant === 'string' &&
    Number.isFinite(Number(item.amount)) &&
    CYCLES.has(item.cycle)
  );
}

export const subhunterRouter = Router();

subhunterRouter.get('/state', async (req, res, next) => {
  try {
    const [subs, annotations, budgets] = await Promise.all([
      query(
        `SELECT id, name, merchant, amount, cycle, next_charge_date::text AS next_charge_date,
                confidence, status, occurrences, last_charge_date::text AS last_charge_date,
                source, annual_cost, category, payment_method, notes, created_at, updated_at
           FROM sub_subscriptions WHERE user_id = $1 ORDER BY updated_at DESC`,
        [req.userId],
      ),
      query(`SELECT merchant, predicted, confidence, actual, amounts, last_date, labeled FROM sub_annotations WHERE user_id = $1`, [
        req.userId,
      ]),
      query(`SELECT category, monthly_amount FROM sub_budgets WHERE user_id = $1`, [req.userId]),
    ]);
    const budgetMap = {};
    for (const row of budgets.rows) budgetMap[row.category] = num(row.monthly_amount);
    res.json({
      subscriptions: subs.rows.map(rowToSubscription),
      annotations: annotations.rows.map(rowToAnnotation),
      budgets: budgetMap,
    });
  } catch (error) {
    next(error);
  }
});

subhunterRouter.post('/subscriptions', body('subscriptions').isArray({ max: MAX_SUBSCRIPTIONS }), validate, async (req, res, next) => {
  try {
    const items = req.body.subscriptions;
    const invalid = items.findIndex((item) => !validateSubscriptionInput(item));
    if (invalid >= 0) {
      return res.status(400).json({ error: 'validation_error', message: `subscriptions[${invalid}] 字段不合法` });
    }
    await withTransaction(async (client) => {
      for (const item of items) {
        await client.query(
          `INSERT INTO sub_subscriptions
             (id, user_id, name, merchant, amount, cycle, next_charge_date, confidence, status,
              occurrences, last_charge_date, source, annual_cost, category, payment_method, notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
           ON CONFLICT (id) DO UPDATE SET
             name = EXCLUDED.name, merchant = EXCLUDED.merchant, amount = EXCLUDED.amount,
             cycle = EXCLUDED.cycle, next_charge_date = EXCLUDED.next_charge_date,
             confidence = EXCLUDED.confidence, status = EXCLUDED.status,
             occurrences = EXCLUDED.occurrences, last_charge_date = EXCLUDED.last_charge_date,
             source = EXCLUDED.source, annual_cost = EXCLUDED.annual_cost,
             category = EXCLUDED.category, payment_method = EXCLUDED.payment_method,
             notes = EXCLUDED.notes, updated_at = now()
           WHERE sub_subscriptions.user_id = EXCLUDED.user_id`,
          [
            item.id,
            req.userId,
            item.name,
            item.merchant,
            Number(item.amount),
            item.cycle,
            item.nextChargeDate || null,
            Number(item.confidence ?? 0),
            item.status === 'canceled' ? 'canceled' : 'active',
            item.occurrences ?? null,
            item.lastChargeDate || null,
            item.source || null,
            item.annualCost === undefined ? null : Number(item.annualCost),
            item.category || null,
            item.paymentMethod || null,
            item.notes || null,
          ],
        );
      }
    });
    await query(`INSERT INTO audit_events (user_id, action, entity, entity_id) VALUES ($1,'upsert','sub_subscription',$2)`, [
      req.userId,
      String(items.length),
    ]);
    res.status(201).json({ saved: items.length });
  } catch (error) {
    next(error);
  }
});

subhunterRouter.patch('/subscriptions/:id', param('id').isString().isLength({ min: 1, max: 200 }), validate, async (req, res, next) => {
  try {
    const allowed = {
      name: 'name',
      merchant: 'merchant',
      amount: 'amount',
      cycle: 'cycle',
      nextChargeDate: 'next_charge_date',
      confidence: 'confidence',
      status: 'status',
      occurrences: 'occurrences',
      lastChargeDate: 'last_charge_date',
      source: 'source',
      annualCost: 'annual_cost',
      category: 'category',
      paymentMethod: 'payment_method',
      notes: 'notes',
    };
    const sets = [];
    const params = [req.params.id, req.userId];
    for (const [key, column] of Object.entries(allowed)) {
      if (req.body[key] !== undefined) {
        params.push(req.body[key] === null ? null : req.body[key]);
        sets.push(`${column} = $${params.length}`);
      }
    }
    if (sets.length === 0) return res.status(400).json({ error: 'validation_error', message: '没有可更新字段' });
    sets.push('updated_at = now()');
    const result = await query(
      `UPDATE sub_subscriptions SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING id`,
      params,
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'not_found', message: '订阅不存在' });
    await query(`INSERT INTO audit_events (user_id, action, entity, entity_id) VALUES ($1,'update','sub_subscription',$2)`, [
      req.userId,
      req.params.id,
    ]);
    res.json({ updated: 1 });
  } catch (error) {
    next(error);
  }
});

subhunterRouter.delete('/subscriptions/:id', param('id').isString().isLength({ min: 1, max: 200 }), validate, async (req, res, next) => {
  try {
    const result = await query(`DELETE FROM sub_subscriptions WHERE id = $1 AND user_id = $2`, [req.params.id, req.userId]);
    res.json({ deleted: result.rowCount });
  } catch (error) {
    next(error);
  }
});

subhunterRouter.delete('/subscriptions', async (req, res, next) => {
  try {
    const result = await query(`DELETE FROM sub_subscriptions WHERE user_id = $1`, [req.userId]);
    await query(`INSERT INTO audit_events (user_id, action, entity, entity_id) VALUES ($1,'clear','sub_subscription','all')`, [
      req.userId,
    ]);
    res.json({ deleted: result.rowCount });
  } catch (error) {
    next(error);
  }
});

subhunterRouter.put('/annotations', body('annotations').isArray({ max: MAX_SUBSCRIPTIONS }), validate, async (req, res, next) => {
  try {
    const items = req.body.annotations;
    await withTransaction(async (client) => {
      await client.query(`DELETE FROM sub_annotations WHERE user_id = $1`, [req.userId]);
      for (const item of items) {
        if (!item || typeof item.merchant !== 'string') continue;
        await client.query(
          `INSERT INTO sub_annotations (user_id, merchant, predicted, confidence, actual, amounts, last_date, labeled)
           VALUES ($1,$2,$3,$4,$5,$6::numeric[],$7,$8)
           ON CONFLICT (user_id, merchant) DO UPDATE SET
             predicted = EXCLUDED.predicted, confidence = EXCLUDED.confidence,
             actual = EXCLUDED.actual, amounts = EXCLUDED.amounts,
             last_date = EXCLUDED.last_date, labeled = EXCLUDED.labeled, updated_at = now()`,
          [
            req.userId,
            item.merchant,
            Boolean(item.predicted),
            Number(item.confidence ?? 0),
            Boolean(item.actual),
            (item.amounts || []).map(Number),
            item.lastDate || null,
            item.labeled !== false,
          ],
        );
      }
    });
    res.json({ saved: items.length });
  } catch (error) {
    next(error);
  }
});

subhunterRouter.put('/budgets', body('budgets').isObject(), validate, async (req, res, next) => {
  try {
    const entries = Object.entries(req.body.budgets).filter(([, value]) => Number(value) > 0);
    await withTransaction(async (client) => {
      await client.query(`DELETE FROM sub_budgets WHERE user_id = $1`, [req.userId]);
      for (const [category, amount] of entries) {
        await client.query(
          `INSERT INTO sub_budgets (user_id, category, monthly_amount) VALUES ($1,$2,$3)`,
          [req.userId, category, Number(amount)],
        );
      }
    });
    res.json({ saved: entries.length });
  } catch (error) {
    next(error);
  }
});

subhunterRouter.post('/bills', body('transactions').isArray({ max: MAX_TRANSACTIONS }), validate, async (req, res, next) => {
  try {
    const { source, encoding, fileName, transactions } = req.body;
    if (!Array.isArray(transactions)) {
      return res.status(400).json({ error: 'validation_error', message: 'transactions 必须是数组' });
    }
    const billId = await withTransaction(async (client) => {
      const bill = await client.query(
        `INSERT INTO sub_bills (user_id, source, encoding, file_name, transaction_count)
         VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [req.userId, String(source || 'unknown'), encoding || null, fileName || null, transactions.length],
      );
      const id = bill.rows[0].id;
      for (const tx of transactions) {
        if (!tx || !tx.date || !tx.merchant || !Number.isFinite(Number(tx.amount))) continue;
        await client.query(
          `INSERT INTO sub_transactions (bill_id, user_id, tx_date, merchant, amount, description, category, raw_merchant, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            id,
            req.userId,
            String(tx.date).slice(0, 10),
            tx.merchant,
            Number(tx.amount),
            tx.description || null,
            tx.category || null,
            tx.rawMerchant || null,
            tx.status || null,
          ],
        );
      }
      return id;
    });
    res.status(201).json({ billId, saved: transactions.length });
  } catch (error) {
    next(error);
  }
});
