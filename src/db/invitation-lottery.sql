-- 邀请码表
CREATE TABLE IF NOT EXISTS invitation_codes (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE,
    code VARCHAR(20) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 邀请关系表
CREATE TABLE IF NOT EXISTS invitation_relationships (
    id SERIAL PRIMARY KEY,
    inviter_id INTEGER NOT NULL,
    invitee_id INTEGER NOT NULL UNIQUE,
    invitation_code_id INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inviter_id) REFERENCES users(id),
    FOREIGN KEY (invitee_id) REFERENCES users(id),
    FOREIGN KEY (invitation_code_id) REFERENCES invitation_codes(id)
);

-- 抽奖记录表
CREATE TABLE IF NOT EXISTS lottery_records (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    prize VARCHAR(50) NOT NULL,
    prize_amount INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 用户抽奖信息表
CREATE TABLE IF NOT EXISTS user_lottery_info (
    user_id INTEGER NOT NULL UNIQUE,
    lottery_times INTEGER NOT NULL DEFAULT 0,
    invite_count INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_invitation_codes_user_id ON invitation_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_invitation_codes_code ON invitation_codes(code);
CREATE INDEX IF NOT EXISTS idx_invitation_relationships_inviter ON invitation_relationships(inviter_id);
CREATE INDEX IF NOT EXISTS idx_invitation_relationships_invitee ON invitation_relationships(invitee_id);
CREATE INDEX IF NOT EXISTS idx_lottery_records_user_id ON lottery_records(user_id);
CREATE INDEX IF NOT EXISTS idx_user_lottery_info_user_id ON user_lottery_info(user_id);
