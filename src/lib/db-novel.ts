import { getDb } from 'coze-coding-dev-sdk';

/**
 * 确保小说相关表存在
 */
export async function ensureNovelTables() {
  const db = await getDb();

  // 小说分类表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS novel_categories (
      id SERIAL PRIMARY KEY,
      name VARCHAR(50) NOT NULL UNIQUE,
      icon VARCHAR(50) DEFAULT '📚',
      sort_order INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 小说表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS novels (
      id SERIAL PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      cover TEXT,
      description TEXT,
      author_id INTEGER NOT NULL,
      category_id INTEGER,
      tags TEXT[] DEFAULT '{}',
      status VARCHAR(20) DEFAULT 'pending',  -- pending / published / rejected
      novel_status VARCHAR(20) DEFAULT 'ongoing',  -- ongoing / completed / paused
      is_paid BOOLEAN DEFAULT false,
      word_count INTEGER DEFAULT 0,
      view_count INTEGER DEFAULT 0,
      like_count INTEGER DEFAULT 0,
      collection_count INTEGER DEFAULT 0,
      audit_remark TEXT,
      audited_at TIMESTAMP,
      audited_by INTEGER,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES novel_categories(id)
    )
  `);

  // 添加缺失的字段（兼容旧表）
  await db.execute(`
    DO $$
    BEGIN
      -- 添加 novel_status 字段（如果不存在）
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'novels' AND column_name = 'novel_status'
      ) THEN
        ALTER TABLE novels ADD COLUMN novel_status VARCHAR(20) DEFAULT 'ongoing';
      END IF;

      -- 重命名 audit_status 为 status（如果存在）
      IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'novels' AND column_name = 'audit_status'
      ) THEN
        -- 如果 status 字段不存在，先创建
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'novels' AND column_name = 'status'
        ) THEN
          ALTER TABLE novels RENAME COLUMN audit_status TO status;
        ELSE
          -- 如果 status 已存在，删除 audit_status
          ALTER TABLE novels DROP COLUMN audit_status;
        END IF;
      END IF;

      -- 确保 audit_remark 字段存在
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'novels' AND column_name = 'audit_remark'
      ) THEN
        ALTER TABLE novels ADD COLUMN audit_remark TEXT;
      END IF;
    END $$;
  `);

  // 章节表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS novel_chapters (
      id SERIAL PRIMARY KEY,
      novel_id INTEGER NOT NULL,
      chapter_number INTEGER NOT NULL,
      title VARCHAR(200) NOT NULL,
      content TEXT,
      word_count INTEGER DEFAULT 0,
      is_free BOOLEAN DEFAULT true,
      price INTEGER DEFAULT 0,
      is_published BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(novel_id, chapter_number),
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
    )
  `);

  // 书架表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS novel_bookshelf (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      novel_id INTEGER NOT NULL,
      last_read_chapter_id INTEGER,
      last_read_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, novel_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
    )
  `);

  // 章节购买记录表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS novel_chapter_purchases (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      novel_id INTEGER NOT NULL,
      chapter_id INTEGER NOT NULL,
      author_id INTEGER NOT NULL,
      price INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, chapter_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE,
      FOREIGN KEY (chapter_id) REFERENCES novel_chapters(id) ON DELETE CASCADE
    )
  `);

  // 打赏记录表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS novel_rewards (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      author_id INTEGER NOT NULL,
      novel_id INTEGER NOT NULL,
      chapter_id INTEGER,
      amount INTEGER NOT NULL,
      message TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (author_id) REFERENCES users(id),
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE,
      FOREIGN KEY (chapter_id) REFERENCES novel_chapters(id) ON DELETE SET NULL
    )
  `);

  // 评论表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS novel_comments (
      id SERIAL PRIMARY KEY,
      novel_id INTEGER NOT NULL,
      chapter_id INTEGER,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      parent_id INTEGER,
      like_count INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE,
      FOREIGN KEY (chapter_id) REFERENCES novel_chapters(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES novel_comments(id) ON DELETE CASCADE
    )
  `);

  // 审核记录表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS novel_audit_records (
      id SERIAL PRIMARY KEY,
      novel_id INTEGER NOT NULL,
      action VARCHAR(20) NOT NULL,
      reason TEXT,
      admin_id INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE,
      FOREIGN KEY (admin_id) REFERENCES users(id)
    )
  `);

  // 辅助函数：添加列（如果不存在）
  const addColumnIfNotExists = async (tableName: string, columnName: string, columnDef: string) => {
    try {
      const checkResult = await db.execute(`
        SELECT column_name FROM information_schema.columns 
        WHERE table_name = '${tableName}' AND column_name = '${columnName}'
      `);
      if (!checkResult.rows || checkResult.rows.length === 0) {
        await db.execute(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
        console.log(`[NovelDB] 添加字段 ${tableName}.${columnName}`);
      }
    } catch (e) {
      // 忽略错误
    }
  };

  // 确保users表有认证相关字段
  await addColumnIfNotExists('users', 'is_verified', 'BOOLEAN DEFAULT false');
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_novels_author ON novels(author_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_novels_category ON novels(category_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_novels_status ON novels(status)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_novels_novel_status ON novels(novel_status)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_chapters_novel ON novel_chapters(novel_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_bookshelf_user ON novel_bookshelf(user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_purchases_user ON novel_chapter_purchases(user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_rewards_author ON novel_rewards(author_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_comments_novel ON novel_comments(novel_id)`);

  // 插入默认分类
  await db.execute(`
    INSERT INTO novel_categories (name, icon, sort_order) VALUES
    ('玄幻', '⚔️', 1),
    ('都市', '🏙️', 2),
    ('科幻', '🚀', 3),
    ('历史', '📜', 4),
    ('武侠', '🥋', 5),
    ('言情', '💕', 6),
    ('仙侠', '☯️', 7),
    ('游戏', '🎮', 8),
    ('悬疑', '🔍', 9),
    ('其他', '📖', 10)
    ON CONFLICT (name) DO NOTHING
  `);
}
