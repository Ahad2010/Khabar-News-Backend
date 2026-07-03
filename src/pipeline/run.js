import dotenv from 'dotenv';
dotenv.config();

import { pool } from '../db/pool.js';
import { fetchAllFeeds } from '../fetchers/rss-fetcher.js';
import { calculateTrendingScores } from './trending.js';
import { classifyRisk } from './risk-classifier.js';
import { generateArticle } from './ai-writer.js';
import { generateNewsArticleSchema } from './seo-schema.js';

const MAX_PER_DAY = parseInt(process.env.MAX_ARTICLES_PER_DAY || '4', 10);

async function getTodayGeneratedCount() {
  const { rows } = await pool.query(
    `SELECT articles_published FROM publish_log WHERE publish_date = CURRENT_DATE`
  );
  return rows[0]?.articles_published || 0;
}

async function incrementTodayGeneratedCount() {
  await pool.query(
    `INSERT INTO publish_log (publish_date, articles_published)
     VALUES (CURRENT_DATE, 1)
     ON CONFLICT (publish_date)
     DO UPDATE SET articles_published = publish_log.articles_published + 1`
  );
}

async function getTopTrendingUnprocessed(limit) {
  // One row per topic_cluster (pick the highest-scored / most-detailed item per cluster)
  const { rows } = await pool.query(
    `
    SELECT DISTINCT ON (topic_cluster) *
    FROM raw_news
    WHERE processed = FALSE AND trending_score > 0
    ORDER BY topic_cluster, trending_score DESC, fetched_at DESC
    `
  );
  // Sort clusters by score desc, take top N
  return rows.sort((a, b) => b.trending_score - a.trending_score).slice(0, limit);
}

async function markProcessed(rawNewsId) {
  await pool.query(`UPDATE raw_news SET processed = TRUE WHERE id = $1`, [rawNewsId]);
}

async function saveArticle({ rawNewsId, generated, category, riskLevel }) {
  const schema = generateNewsArticleSchema({
    title: generated.title,
    metaDescription: generated.meta_description,
    slug: generated.slug,
    category,
    publishedAt: new Date().toISOString(),
  });

  // Every AI-generated article waits for human review and manual approval,
  // regardless of risk level. Nothing is auto-published. The risk_level is
  // still stored so the admin panel can sort/flag high-risk items for
  // extra scrutiny, but it no longer controls publish status.
  const { rows } = await pool.query(
    `INSERT INTO articles
      (raw_news_id, language, title, slug, body, meta_description, category,
       tags, schema_json, risk_level, status, source_attribution, published_at)
     VALUES ($1,'en',$2,$3,$4,$5,$6,$7,$8,$9,'pending',$10,NULL)
     RETURNING id`,
    [
      rawNewsId,
      generated.title,
      generated.slug,
      generated.body,
      generated.meta_description,
      category,
      generated.tags,
      JSON.stringify(schema),
      riskLevel,
      generated.source_attribution,
    ]
  );

  return rows[0].id;
}

// NOTE: this function used to call `await pool.end()` at the end of every
// run. That closes the shared database connection pool permanently — fine
// for a one-off script, but fatal for a long-running service. Once the pool
// closed, the *next* cron run (and the Express API, which shares this same
// pool) would fail with "Cannot use a pool after calling end on it."
// The pool is now left open; it's created once in db/pool.js and reused
// for the lifetime of the process.
export async function runDailyPipeline() {
  console.log(`\n=== Pipeline run started: ${new Date().toISOString()} ===`);

  const alreadyGenerated = await getTodayGeneratedCount();
  const slotsRemaining = MAX_PER_DAY - alreadyGenerated;

  if (slotsRemaining <= 0) {
    console.log(`Daily generation limit of ${MAX_PER_DAY} articles already reached. Skipping run.`);
    return;
  }

  console.log(`${alreadyGenerated}/${MAX_PER_DAY} generated today. ${slotsRemaining} slot(s) remaining.`);

  // Step 1: Fetch fresh news
  await fetchAllFeeds();

  // Step 2: Score trending topics
  await calculateTrendingScores();

  // Step 3: Pick top trending stories (one per topic cluster), up to remaining slots
  const candidates = await getTopTrendingUnprocessed(slotsRemaining);

  if (candidates.length === 0) {
    console.log('No trending candidates found this run.');
    return;
  }

  console.log(`Selected ${candidates.length} trending topic(s) to write about:`);
  candidates.forEach((c) => console.log(`  - [${c.trending_score.toFixed(1)}] ${c.title}`));

  // Step 4: For each candidate -> risk check (for labeling only) -> AI write -> save as pending
  for (const item of candidates) {
    try {
      const { riskLevel, reason } = classifyRisk({
        category: item.category,
        title: item.title,
        description: item.description,
      });
      console.log(`\n📝 "${item.title}"\n   Risk label: ${riskLevel} (${reason})`);

      const generated = await generateArticle(item);

      const articleId = await saveArticle({
        rawNewsId: item.id,
        generated,
        category: item.category || 'general',
        riskLevel,
      });

      console.log(`   ✅ Article ${articleId} -> awaiting your review`);

      await incrementTodayGeneratedCount();
      await markProcessed(item.id);
    } catch (err) {
      console.error(`   ❌ Failed to process "${item.title}":`, err.message);
    }
  }

  console.log('\n=== Pipeline run complete. Check the admin panel to review and publish. ===');
}

import { pathToFileURL } from 'url';

// When run directly (node src/pipeline/run.js), it's a one-off script —
// close the pool afterwards so the process can exit cleanly.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  runDailyPipeline()
    .then(() => pool.end())
    .catch((err) => {
      console.error('Pipeline crashed:', err);
      pool.end();
      process.exit(1);
    });
}