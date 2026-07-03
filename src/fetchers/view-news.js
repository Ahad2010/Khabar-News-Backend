// Quick way to view fetched news items right in the terminal.
// Usage: npm run view-news
import { pool } from '../db/pool.js';

async function viewNews() {
  // Summary: how many items per source
  const { rows: summary } = await pool.query(`
    SELECT source_name, COUNT(*) as total
    FROM raw_news
    GROUP BY source_name
    ORDER BY total DESC
  `);

  console.log('\n📊 Items per source:');
  summary.forEach((r) => console.log(`   ${r.source_name}: ${r.total}`));

  // Latest 20 items
  const { rows: items } = await pool.query(`
    SELECT id, source_name, title, category, trending_score, processed, fetched_at
    FROM raw_news
    ORDER BY fetched_at DESC
    LIMIT 20
  `);

  console.log(`\n📰 Latest ${items.length} fetched items:\n`);
  items.forEach((item) => {
    const processedTag = item.processed ? '✅ processed' : '⏳ pending';
    console.log(
      `[${item.id}] (${item.source_name}) ${item.title}\n` +
      `    category: ${item.category || 'N/A'} | trending_score: ${item.trending_score} | ${processedTag}\n`
    );
  });

  await pool.end();
}

viewNews().catch((err) => {
  console.error('Error viewing news:', err);
  pool.end();
  process.exit(1);
});