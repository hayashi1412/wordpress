-- Phase 1: user follows, product views, message images

CREATE TABLE IF NOT EXISTS user_follows (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  follower_user_id INTEGER NOT NULL,
  following_user_id INTEGER NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (follower_user_id, following_user_id)
);
CREATE INDEX IF NOT EXISTS idx_user_follows_follower ON user_follows(follower_user_id);
CREATE INDEX IF NOT EXISTS idx_user_follows_following ON user_follows(following_user_id);

CREATE TABLE IF NOT EXISTS product_views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  viewer_user_id INTEGER NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_product_views_product_id ON product_views(product_id);

-- SQLite: add columns if missing (run manually on existing DBs; create_all handles fresh installs)
-- ALTER TABLE user_messages ADD COLUMN image_url VARCHAR(512) NULL;
-- ALTER TABLE user_messages ADD COLUMN image_media_id INTEGER NULL;
