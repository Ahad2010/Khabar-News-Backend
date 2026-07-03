import dotenv from 'dotenv';
dotenv.config();

import { GoogleGenAI } from '@google/genai';
import { pool } from '../db/pool.js';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = 'gemini-2.5-flash';

const MIN_WORDS = 300;
const DRY_RUN = process.argv.includes('--dry-run');

function countWords(html) {
  return html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
}

const EXPAND_PROMPT = `You are a professional news editor at Khabar, an English-language news platform.

Below is a short published news article. Rewrite it as a LONGER version of 350-500 words.

CRITICAL RULES:
1. Keep every fact exactly as it is — do NOT invent details, quotes, numbers, or names
   that are not already in the article.
2. Expand with relevant factual background and context (what led to this, why it matters,
   what may come next) written in general terms, and by developing each existing point
   more fully.
3. Keep the same neutral, professional news tone.
4. Structure: 5-7 <p> paragraphs with 2-3 short <h2> subheadings
   (e.g. "What happened", "Why it matters", "What comes next").
5. Output ONLY valid JSON: {"body": "<the full expanded HTML body>"} — no markdown fences.`;

async function expandBody(title, body) {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `${EXPAND_PROMPT}\n\nArticle title: ${title}\n\nCurrent article body (HTML):\n${body}`,
    config: { responseMimeType: 'application/json' },
  });
  const text = (response.text || '').replace(/```json\n?|```/g, '').trim();
  const parsed = JSON.parse(text);
  if (!parsed.body) throw new Error('No body in AI response');
  return parsed.body;
}

async function main() {
  // Backup column so every expansion is reversible:
  //   UPDATE articles SET body = body_backup WHERE body_backup IS NOT NULL;
  await pool.query(`ALTER TABLE articles ADD COLUMN IF NOT EXISTS body_backup TEXT`);

  const { rows } = await pool.query(
    `SELECT id, title, body, status FROM articles
     WHERE language = 'en' AND status IN ('published', 'pending')
     ORDER BY id`
  );

  const short = rows.filter((r) => countWords(r.body) < MIN_WORDS);
  console.log(`${rows.length} article(s) checked — ${short.length} are under ${MIN_WORDS} words.\n`);

  for (const article of short) {
    const words = countWords(article.body);
    console.log(`#${article.id} [${article.status}] ${words}w  "${article.title}"`);
  }

  if (DRY_RUN) {
    console.log('\nDry run — nothing was changed. Run without --dry-run to expand these articles.');
    await pool.end();
    return;
  }

  console.log('\nExpanding…\n');
  let done = 0;
  for (const article of short) {
    try {
      const expanded = await expandBody(article.title, article.body);
      const newWords = countWords(expanded);
      if (newWords < MIN_WORDS) {
        console.log(`   ⚠️  #${article.id} retry came back short (${newWords}w) — skipped, original kept.`);
        continue;
      }
      await pool.query(
        `UPDATE articles
         SET body_backup = COALESCE(body_backup, body), body = $1
         WHERE id = $2`,
        [expanded, article.id]
      );
      done += 1;
      console.log(`   ✅ #${article.id}: ${countWords(article.body)}w -> ${newWords}w`);
    } catch (err) {
      console.error(`   ❌ #${article.id} failed: ${err.message} — original kept.`);
    }
  }

  console.log(`\nDone. ${done}/${short.length} article(s) expanded. Originals saved in body_backup.`);
  console.log('To undo everything: UPDATE articles SET body = body_backup WHERE body_backup IS NOT NULL;');
  await pool.end();
}

main().catch((err) => {
  console.error('Crashed:', err);
  process.exit(1);
});
