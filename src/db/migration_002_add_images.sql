-- Migration: add image fields to articles table
-- Run this once against the existing database (safe to re-run, uses IF NOT EXISTS)

ALTER TABLE articles ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS image_thumb_url TEXT;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS image_alt_text TEXT;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS image_credit TEXT;        -- e.g. "Photo by Jane Doe on Unsplash"
ALTER TABLE articles ADD COLUMN IF NOT EXISTS image_source VARCHAR(20); -- 'unsplash' | 'manual'