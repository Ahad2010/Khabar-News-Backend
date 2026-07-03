import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
dotenv.config();

import { pool } from './db/pool.js';

const app = express();
app.use(express.json());

// Allow your Next.js frontend (and admin panel, if it's a separate origin) to call this API.
// Set CORS_ORIGIN in your .env, comma-separated if you have multiple origins, e.g.:
// CORS_ORIGIN=https://khabr-news.vercel.app,http://localhost:3000
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map((s) => s.trim());
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

// Simple shared-secret auth for admin routes. Set ADMIN_API_KEY in your .env
// and send it from the admin panel as header: x-admin-key: <the key>
function requireAdminKey(req, res, next) {
  const key = req.headers['x-admin-key'];
  if (!process.env.ADMIN_API_KEY) {
    return res.status(500).json({ error: 'Server misconfigured: ADMIN_API_KEY not set' });
  }
  if (key !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// --- Health check (useful for Railway / uptime monitors) ---
app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'khabr-news-backend' });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// =====================================================
// PUBLIC ROUTES — used by the Next.js frontend
// =====================================================

// GET /api/news?category=sports&limit=20&offset=0
app.get('/api/news', async (req, res) => {
  try {
    const { category, limit = 20, offset = 0 } = req.query;

    const params = [];
    let where = `WHERE status = 'published'`;

    if (category) {
      params.push(category);
      where += ` AND category = $${params.length}`;
    }

    params.push(Math.min(parseInt(limit, 10) || 20, 100));
    const limitParam = `$${params.length}`;
    params.push(parseInt(offset, 10) || 0);
    const offsetParam = `$${params.length}`;

    const { rows } = await pool.query(
      `SELECT id, title, slug, meta_description, category, tags,
              image_url, image_thumb_url, image_alt_text, image_credit,
              source_attribution, published_at
       FROM articles
       ${where}
       ORDER BY published_at DESC
       LIMIT ${limitParam} OFFSET ${offsetParam}`,
      params
    );

    res.json({ articles: rows, count: rows.length });
  } catch (err) {
    console.error('GET /api/news error:', err);
    res.status(500).json({ error: 'Failed to fetch news' });
  }
});

// GET /api/news/:slug — single published article (full body)
app.get('/api/news/:slug', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, title, slug, body, meta_description, category, tags,
              schema_json, image_url, image_thumb_url, image_alt_text,
              image_credit, source_attribution, published_at
       FROM articles
       WHERE slug = $1 AND status = 'published'`,
      [req.params.slug]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Article not found' });
    }

    res.json({ article: rows[0] });
  } catch (err) {
    console.error('GET /api/news/:slug error:', err);
    res.status(500).json({ error: 'Failed to fetch article' });
  }
});

// =====================================================
// ADMIN ROUTES — protected by x-admin-key header
// =====================================================

// GET /api/admin/articles?status=pending
app.get('/api/admin/articles', requireAdminKey, async (req, res) => {
  try {
    const { status = 'pending' } = req.query;

    const { rows } = await pool.query(
      `SELECT id, title, slug, body, meta_description, category, tags,
              risk_level, status, source_attribution, created_at, published_at
       FROM articles
       WHERE status = $1
       ORDER BY created_at DESC`,
      [status]
    );

    res.json({ articles: rows, count: rows.length });
  } catch (err) {
    console.error('GET /api/admin/articles error:', err);
    res.status(500).json({ error: 'Failed to fetch articles' });
  }
});

// PATCH /api/admin/articles/:id/publish
app.patch('/api/admin/articles/:id/publish', requireAdminKey, async (req, res) => {
  try {
    const { reviewedBy } = req.body || {};

    const { rows } = await pool.query(
      `UPDATE articles
       SET status = 'published', published_at = NOW(), reviewed_by = $2
       WHERE id = $1
       RETURNING id, title, slug, status, published_at`,
      [req.params.id, reviewedBy || 'admin']
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Article not found' });
    }

    res.json({ article: rows[0] });
  } catch (err) {
    console.error('PATCH /api/admin/articles/:id/publish error:', err);
    res.status(500).json({ error: 'Failed to publish article' });
  }
});

// PATCH /api/admin/articles/:id/reject
app.patch('/api/admin/articles/:id/reject', requireAdminKey, async (req, res) => {
  try {
    const { reviewedBy } = req.body || {};

    const { rows } = await pool.query(
      `UPDATE articles
       SET status = 'rejected', reviewed_by = $2
       WHERE id = $1
       RETURNING id, title, slug, status`,
      [req.params.id, reviewedBy || 'admin']
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Article not found' });
    }

    res.json({ article: rows[0] });
  } catch (err) {
    console.error('PATCH /api/admin/articles/:id/reject error:', err);
    res.status(500).json({ error: 'Failed to reject article' });
  }
});

export default app;