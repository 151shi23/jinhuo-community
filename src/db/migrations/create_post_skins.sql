-- 用户帖子皮肤表
CREATE TABLE IF NOT EXISTS user_post_skins (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  post_skin_id VARCHAR(100) NOT NULL,
  purchase_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, post_skin_id)
);

-- 用户装备的帖子皮肤表
CREATE TABLE IF NOT EXISTS user_equipped_post_skin (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE NOT NULL REFERENCES users(id),
  post_skin_id VARCHAR(100),
  equipped_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 为 user_post_skins 创建索引
CREATE INDEX IF NOT EXISTS idx_user_post_skins_user_id ON user_post_skins(user_id);

-- 为 user_equipped_post_skin 创建索引
CREATE INDEX IF NOT EXISTS idx_user_equipped_post_skin_user_id ON user_equipped_post_skin(user_id);
