/** 匿名用户识别：签名 Cookie + app_users upsert */
import { randomUUID } from 'node:crypto';
import { config } from '../config/index.js';
import { query } from '../utils/db.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function attachUser(req, res, next) {
  try {
    let userId = req.signedCookies?.tool_uid;
    if (!userId || !UUID_RE.test(userId)) {
      userId = randomUUID();
      res.cookie('tool_uid', userId, {
        httpOnly: true,
        signed: true,
        sameSite: 'lax',
        secure: config.cookieSecure,
        maxAge: config.cookieMaxAgeMs,
        path: '/',
      });
    }

    await query(
      `INSERT INTO app_users (id, last_seen_at)
       VALUES ($1, now())
       ON CONFLICT (id) DO UPDATE SET last_seen_at = now()`,
      [userId],
    );
    req.userId = userId;
    next();
  } catch (error) {
    next(error);
  }
}
