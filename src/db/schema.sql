-- ============================================
-- NEWS PLATFORM DATABASE SCHEMA (PostgreSQL)
-- ============================================

-- Raw items fetched from RSS/APIs before processing
CREATE TABLE IF NOT EXISTS raw_news (
    id SERIAL PRIMARY KEY,
    source_name VARCHAR(255) NOT NULL,       -- e.g. "Reuters", "Dawn", "BBC"
    source_url TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    content_snippet TEXT,
    category VARCHAR(100),                    -- sports, politics, tech, etc.
    published_at TIMESTAMP,
    fetched_at TIMESTAMP DEFAULT NOW(),
    url_hash VARCHAR(64) UNIQUE NOT NULL,      -- sha256(source_url) for dedup
    title_hash VARCHAR(64) NOT NULL,           -- sha256(normalized title) for cross-source dedup
    trending_score FLOAT DEFAULT 0,
    topic_cluster VARCHAR(255),                -- groups similar stories e.g. "fifa-world-cup-final"
    processed BOOLEAN DEFAULT FALSE,           -- has this gone through the pipeline yet?
    selected_for_publish BOOLEAN DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_raw_news_processed ON raw_news(processed);
CREATE INDEX IF NOT EXISTS idx_raw_news_trending ON raw_news(trending_score DESC);
CREATE INDEX IF NOT EXISTS idx_raw_news_topic ON raw_news(topic_cluster);

-- Final generated articles (one row per language per story)
CREATE TABLE IF NOT EXISTS articles (
    id SERIAL PRIMARY KEY,
    raw_news_id INTEGER REFERENCES raw_news(id),
    language VARCHAR(10) NOT NULL,             -- 'en' or 'ur'
    title TEXT NOT NULL,
    slug VARCHAR(500) NOT NULL,
    body TEXT NOT NULL,                        -- AI-generated article body (HTML or Markdown)
    meta_description VARCHAR(500),
    category VARCHAR(100),
    tags TEXT[],                               -- array of tags/keywords
    schema_json JSONB,                         -- NewsArticle JSON-LD schema
    risk_level VARCHAR(20) NOT NULL DEFAULT 'low',  -- 'low' | 'high'
    status VARCHAR(20) NOT NULL DEFAULT 'pending',  -- 'pending' | 'published' | 'rejected'
    source_attribution TEXT,                   -- "Based on reporting from X, Y"
    image_url TEXT,                            -- full-size hero image
    image_thumb_url TEXT,                      -- smaller version for cards/listings
    image_alt_text TEXT,
    image_credit TEXT,                         -- e.g. "Photo by John Doe on Unsplash" - required attribution, shown under the image
    image_source TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    published_at TIMESTAMP,
    reviewed_by VARCHAR(255),                  -- editor name/id if manually reviewed
    UNIQUE(slug, language)
);

CREATE INDEX IF NOT EXISTS idx_articles_status ON articles(status);
CREATE INDEX IF NOT EXISTS idx_articles_language ON articles(language);
CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published_at DESC);

-- Daily publish counter (to enforce 3-4 articles/day limit)
CREATE TABLE IF NOT EXISTS publish_log (
    id SERIAL PRIMARY KEY,
    publish_date DATE NOT NULL DEFAULT CURRENT_DATE,
    articles_published INTEGER DEFAULT 0,
    UNIQUE(publish_date)
);

-- Keep track of which RSS/API sources are active
CREATE TABLE IF NOT EXISTS sources (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL,                 -- 'rss' | 'api'
    url TEXT NOT NULL,
    category VARCHAR(100),
    active BOOLEAN DEFAULT TRUE
);
