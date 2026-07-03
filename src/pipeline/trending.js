import { pool } from '../db/pool.js';
import { pathToFileURL } from 'url';

/**
 * Trending logic (free method, no paid APIs needed):
 *
 * 1. Group unprocessed raw_news items by similarity (shared significant words in title).
 * 2. A "topic cluster" that's covered by MORE distinct sources = more trending.
 * 3. Recency boost: newer items score higher.
 * 4. Final score = (distinct_source_count * 10) + recency_bonus
 *
 * This approximates "what's trending" without needing Google Trends API,
 * which is unofficial/unreliable. You can add Google Trends later as a
 * secondary signal if you want.
 */

function significantWords(title) {
  const stopwords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will',
    'after', 'says', 'said', 'into', 'over', 'amid', 'their', 'about',
  ]);
  return title
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !stopwords.has(w));
}

function similarity(wordsA, wordsB) {
  const setA = new Set(wordsA);
  const setB = new Set(wordsB);
  const intersection = [...setA].filter((w) => setB.has(w));
  const union = new Set([...setA, ...setB]);
  return union.size === 0 ? 0 : intersection.length / union.size;
}

export async function calculateTrendingScores() {
  // Only look at items from the last 24 hours that haven't been processed
  const { rows: items } = await pool.query(`
    SELECT id, title, source_name, published_at, category
    FROM raw_news
    WHERE processed = FALSE
      AND fetched_at > NOW() - INTERVAL '24 hours'
  `);

  if (items.length === 0) {
    console.log('No new items to score.');
    return [];
  }

  // Build clusters: greedy grouping by title similarity
  const clusters = []; // [{ items: [...], words: Set }]
  for (const item of items) {
    const words = significantWords(item.title);
    let matched = null;

    for (const cluster of clusters) {
      const sim = similarity(words, cluster.words);
      if (sim > 0.35) {
        matched = cluster;
        break;
      }
    }

    if (matched) {
      matched.items.push(item);
      words.forEach((w) => matched.words.add(w));
    } else {
      clusters.push({ items: [item], words: new Set(words) });
    }
  }

  // Score each cluster
  const scored = [];
  for (const cluster of clusters) {
    const distinctSources = new Set(cluster.items.map((i) => i.source_name)).size;
    const mostRecent = cluster.items.reduce((a, b) =>
      new Date(a.published_at) > new Date(b.published_at) ? a : b
    );
    const hoursOld = (Date.now() - new Date(mostRecent.published_at)) / 36e5;
    const recencyBonus = Math.max(0, 10 - hoursOld); // up to +10 if very fresh

    const score = distinctSources * 10 + recencyBonus;
    const topicLabel = [...cluster.words].slice(0, 4).join('-');

    for (const item of cluster.items) {
      scored.push({ id: item.id, score, topicLabel, distinctSources });
    }
  }

  // Persist scores
  for (const s of scored) {
    await pool.query(
      `UPDATE raw_news SET trending_score = $1, topic_cluster = $2 WHERE id = $3`,
      [s.score, s.topicLabel, s.id]
    );
  }

  console.log(`✅ Scored ${scored.length} items across ${clusters.length} topic clusters.`);
  return scored;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  calculateTrendingScores()
    .then(() => pool.end())
    .catch((err) => {
      console.error(err);
      pool.end();
      process.exit(1);
    });
}
