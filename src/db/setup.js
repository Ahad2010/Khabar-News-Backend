// Run this once to create all tables: node src/db/setup.js
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function setup() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');

  console.log('Creating tables...');
  await pool.query(schema);
  console.log('✅ Database schema created successfully.');

  // Seed some default RSS sources to get started
  const defaultSources = [
    ['Dawn News', 'rss', 'https://www.dawn.com/feeds/home', 'pakistan'],
    ['Geo News', 'rss', 'https://www.geo.tv/rss/1/1', 'pakistan'],
    ['BBC World', 'rss', 'http://feeds.bbci.co.uk/news/world/rss.xml', 'world'],
    ['Al Jazeera', 'rss', 'https://www.aljazeera.com/xml/rss/all.xml', 'world'],
    ['ESPN FC (Football)', 'rss', 'https://www.espn.com/espn/rss/soccer/news', 'sports'],
  ];

  for (const [name, type, url, category] of defaultSources) {
    await pool.query(
      `INSERT INTO sources (name, type, url, category) VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING`,
      [name, type, url, category]
    );
  }
  console.log('✅ Default RSS sources seeded.');

  await pool.end();
}

setup().catch((err) => {
  console.error('Setup failed:', err);
  process.exit(1);
});
