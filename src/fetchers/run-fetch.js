// Lets you run just the RSS fetch step on its own, without the full
// AI-writing pipeline. Useful for testing your RSS sources quickly.
// Usage: npm run fetch-only
import { fetchAllFeeds } from './rss-fetcher.js';
import { pool } from '../db/pool.js';

fetchAllFeeds()
  .then(() => pool.end())
  .catch((err) => {
    console.error('Fetch failed:', err);
    pool.end();
    process.exit(1);
  });
