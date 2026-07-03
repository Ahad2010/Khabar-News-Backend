import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = 'gemini-2.5-flash';

const SYSTEM_PROMPT = `You are a professional news editor writing for Khabar, an English-language online news platform.

CRITICAL RULES:
1. Write an ORIGINAL article based on the FACTS provided. Do NOT copy or closely paraphrase
   the source text sentence-by-sentence — that is copyright infringement. Extract the facts
   and write fresh, independent sentences.
2. Be factually accurate. Do NOT invent details, quotes, numbers, or names that are not in
   the provided source material.
3. Use a neutral, professional news tone. No editorializing or speculation.
4. LENGTH: the article body must be 350-500 words. Never write fewer than 300 words.
   If the source material is thin, expand with relevant, factual background and context
   (what led to this, why it matters, what happens next) — but never invent specifics.
5. Structure: a strong headline, a 1-2 sentence lede (summary), then 5-7 body paragraphs
   with two or three short <h2> subheadings (e.g. "What happened", "Why it matters",
   "What comes next") so the article is easy to scan.
6. Write for search AND answer engines: the meta_description must directly answer
   "what happened?" in plain language; the first paragraph should stand alone as a
   complete summary of the story.
7. Output ONLY valid JSON, no markdown code fences, no preamble — just the raw JSON object.`;

function buildUserPrompt({ title, description, contentSnippet, sourceName, category }) {
  return `Source facts (from ${sourceName}, category: ${category}):

Title: ${title}
Description: ${description || 'N/A'}
Additional context: ${contentSnippet || 'N/A'}

Write the entire article in English.

Return a JSON object with exactly these fields:
{
  "title": "SEO-friendly headline, max 70 characters",
  "slug": "url-safe-slug-in-english-lowercase-with-hyphens",
  "body": "Full article body as HTML with <p> tags for paragraphs — 350-500 words, 5-7 paragraphs, with 2-3 <h2> subheadings",
  "meta_description": "SEO meta description that directly answers what happened, max 155 characters",
  "tags": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
  "source_attribution": "Short note like 'Based on reporting from ${sourceName}'"
}`;
}

const MIN_BODY_WORDS = 300;

function countBodyWords(html) {
  return html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
}

async function generateOnce(fullPrompt) {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: fullPrompt,
    config: {
      responseMimeType: 'application/json',
    },
  });

  const text = response.text;
  if (!text) throw new Error('No text response from Gemini');

  // Strip potential markdown fences just in case
  const cleaned = text.replace(/```json\n?|```/g, '').trim();

  try {
    return JSON.parse(cleaned);
  } catch (e) {
    throw new Error(`Failed to parse AI response as JSON: ${e.message}\nRaw: ${cleaned.slice(0, 300)}`);
  }
}

/** Generates one English article from a raw news item. */
export async function generateArticle(rawNewsItem) {
  const { title, description, content_snippet, source_name, category } = rawNewsItem;

  const fullPrompt = `${SYSTEM_PROMPT}\n\n${buildUserPrompt({
    title,
    description,
    contentSnippet: content_snippet,
    sourceName: source_name,
    category,
  })}`;

  let article = await generateOnce(fullPrompt);

  // One retry if the body came back too short.
  const words = countBodyWords(article.body || '');
  if (words < MIN_BODY_WORDS) {
    console.log(`   ⚠️  Body only ${words} words (< ${MIN_BODY_WORDS}) — regenerating longer version…`);
    article = await generateOnce(
      `${fullPrompt}\n\nIMPORTANT: Your previous draft was only ${words} words. The body MUST be at least 350 words. Expand each section with factual background and context.`
    );
    console.log(`   ✍️  Retry produced ${countBodyWords(article.body || '')} words.`);
  }

  return article;
}
