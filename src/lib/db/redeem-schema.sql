-- 兑换码表
CREATE TABLE IF NOT EXISTS redeem_codes (
  id SERIAL PRIMARY KEY,
  code VARCHAR(64) UNIQUE NOT NULL,
  type VARCHAR(32) NOT NULL CHECK (type IN ('coins', 'theme', 'contribution_points')),
  amount INTEGER NOT NULL,
  max_uses INTEGER NOT NULL DEFAULT 1,
  used_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMP,
  created_by INTEGER NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  description TEXT,
  theme_id INTEGER,  -- 如果type是theme，存储主题ID
  metadata JSONB DEFAULT '{}'
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_redeem_codes_code ON redeem_codes(code);
CREATE INDEX IF NOT EXISTS idx_redeem_codes_type ON redeem_codes(type);
CREATE INDEX IF NOT EXISTS idx_redeem_codes_active ON redeem_codes(is_active);
CREATE INDEX IF NOT EXISTS idx_redeem_codes_expires_at ON redeem_codes(expires_at);

-- 兑换记录表
CREATE TABLE IF NOT EXISTS redeem_records (
  id SERIAL PRIMARY KEY,
  code_id INTEGER NOT NULL REFERENCES redeem_codes(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL,
  redeemed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  reward_type VARCHAR(32) NOT NULL,
  reward_amount INTEGER NOT NULL,
  reward_details JSONB DEFAULT '{}'
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_redeem_records_code_id ON redeem_records(code_id);
CREATE INDEX IF NOT EXISTS idx_redeem_records_user_id ON redeem_records(user_id);
CREATE INDEX IF NOT EXISTS idx_redeem_records_redeemed_at ON redeem_records(redeemed_at);

-- 唯一约束：每个用户每个兑换码只能使用一次
CREATE UNIQUE INDEX IF NOT EXISTS idx_redeem_records_unique ON redeem_records(code_id, user_id);

-- 创建更新时间触发器
CREATE OR REPLACE FUNCTION update_redeem_codes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_redeem_codes_updated_at
  BEFORE UPDATE ON redeem_codes
  FOR EACH ROW
  EXECUTE FUNCTION update_redeem_codes_updated_at();

-- 插入默认兑换码（示例）
INSERT INTO redeem_codes (code, type, amount, max_uses, is_active, description, created_by)
VALUES
  ('WELCOME100', 'coins', 100, 100, true, '新手欢迎礼包', 1),
  ('PREMIUM50', 'coins', 50, 50, true, '高级会员专属', 1)
ON CONFLICT (code) DO NOTHING;
