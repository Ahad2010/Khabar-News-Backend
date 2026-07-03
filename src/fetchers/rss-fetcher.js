import Parser from 'rss-parser';
import crypto from 'crypto';
import { pool } from '../db/pool.js';
import { pathToFileURL } from 'url';

const parser = new Parser({
  timeout: 10000,
  headers: { 'User-Agent': 'Mozilla/5.0 (news-aggregator-bot)' },
});

function hash(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

// Normalize a title so similar headlines from different sources can be
// grouped into the same "topic cluster" later (used for trending detection).
function normalizeTitle(title) {
  return title
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(' ')
    .filter((w) => w.length > 3) // drop small stopwords-ish tokens
    .sort()
    .join(' ');
}

async function getActiveSources() {
  const { rows } = await pool.query(
    `SELECT * FROM sources WHERE active = TRUE AND type = 'rss'`
  );
  return rows;
}

async function fetchOneFeed(source) {
  try {
    const feed = await parser.parseURL(source.url);
    let inserted = 0;

    for (const item of feed.items) {
      const title = item.title?.trim();
      const link = item.link?.trim();
      if (!title || !link) continue;

      const urlHash = hash(link);
      const titleHash = hash(normalizeTitle(title));

      try {
        const result = await pool.query(
          `INSERT INTO raw_news
            (source_name, source_url, title, description, content_snippet,
             category, published_at, url_hash, title_hash)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (url_hash) DO NOTHING
           RETURNING id`,
          [
            source.name,
            link,
            title,
            item.contentSnippet?.slice(0, 500) || item.summary?.slice(0, 500) || null,
            item.content?.slice(0, 2000) || null,
            source.category,
            item.pubDate ? new Date(item.pubDate) : new Date(),
            urlHash,
            titleHash,
          ]
        );
        if (result.rows.length > 0) inserted++;
      } catch (e) {
        console.error(`  Insert error for "${title}":`, e.message);
      }
    }
    console.log(`✅ ${source.name}: ${inserted} new items`);
    return inserted;
  } catch (err) {
    console.error(`❌ Failed to fetch ${source.name} (${source.url}):`, err.message);
    return 0;
  }
}

export async function fetchAllFeeds() {
  const sources = await getActiveSources();
  console.log(`Fetching from ${sources.length} RSS sources...`);

  let total = 0;
  // Fetch sequentially to be polite to source servers; switch to
  // Promise.all if you need more speed and sources don't rate-limit you.
  for (const source of sources) {
    total += await fetchOneFeed(source);
  }
  console.log(`\n📰 Total new items fetched: ${total}`);
  return total;
}

// Allow running directly: node src/fetchers/rss-fetcher.js
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  fetchAllFeeds()
    .then(() => pool.end())
    .catch((err) => {
      console.error(err);
      pool.end();
      process.exit(1);
    });
}
