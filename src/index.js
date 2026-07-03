import cron from 'node-cron';
import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import { runDailyPipeline } from './pipeline/run.js';

// --- Start the Express API server ---
// Railway (and most hosts) assign the port dynamically via process.env.PORT.
const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ API server listening on port ${PORT}`);
});

// --- Start the news automation pipeline ---
console.log('🚀 News automation service started.');
console.log('Pipeline will check for trending news every hour (auto-publish caps at MAX_ARTICLES_PER_DAY).');

// Runs every hour. The pipeline itself checks the daily counter and stops
// once MAX_ARTICLES_PER_DAY is hit, so this just needs to run often enough
// to catch breaking trends throughout the day.
cron.schedule('0 * * * *', () => {
  runDailyPipeline().catch((err) => console.error('Scheduled run failed:', err));
});

// Also run once immediately on startup so you don't have to wait an hour to test
runDailyPipeline().catch((err) => console.error('Initial run failed:', err));