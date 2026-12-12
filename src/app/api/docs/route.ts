export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { defaultDocs } from '@/lib/docs-data';

/**
 * 确保文档相关表存在
 */
async function ensureDocsTables(forceReinit: boolean = false) {
  const db = await getDb();
  
  // 文档分类表
  const checkCategories = await db.execute(`
    SELECT table_name FROM information_schema.tables WHERE table_name = 'doc_categories'
  `);
  
  if (checkCategories.rows.length === 0) {
    await db.execute(`
      CREATE TABLE doc_categories (
        id SERIAL PRIMARY KEY,
        slug VARCHAR(100) NOT NULL UNIQUE,
        name VARCHAR(200) NOT NULL,
        description TEXT,
        icon VARCHAR(50),
        parent_id INTEGER REFERENCES doc_categories(id),
        sort_order INTEGER DEFAULT 0,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_doc_categories_parent ON doc_categories(parent_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_doc_categories_slug ON doc_categories(slug)`);
  }
  
  // 文档板块表
  const checkSections = await db.execute(`
    SELECT table_name FROM information_schema.tables WHERE table_name = 'doc_sections'
  `);
  
  if (checkSections.rows.length === 0) {
    await db.execute(`
      CREATE TABLE doc_sections (
        id SERIAL PRIMARY KEY,
        category_id INTEGER REFERENCES doc_categories(id),
        slug VARCHAR(100) NOT NULL,
        name VARCHAR(200) NOT NULL,
        description TEXT,
        icon VARCHAR(50),
        parent_id INTEGER REFERENCES doc_sections(id),
        sort_order INTEGER DEFAULT 0,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(category_id, slug)
      )
    `);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_doc_sections_category ON doc_sections(category_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_doc_sections_parent ON doc_sections(parent_id)`);
  }
  
  // 文档内容表
  const checkDocs = await db.execute(`
    SELECT table_name FROM information_schema.tables WHERE table_name = 'docs'
  `);
  
  if (checkDocs.rows.length === 0) {
    await db.execute(`
      CREATE TABLE docs (
        id SERIAL PRIMARY KEY,
        category_id INTEGER REFERENCES doc_categories(id),
        section_id INTEGER REFERENCES doc_sections(id),
        slug VARCHAR(100) NOT NULL,
        title VARCHAR(300) NOT NULL,
        content TEXT,
        content_type VARCHAR(20) DEFAULT 'markdown',
        author_id INTEGER,
        sort_order INTEGER DEFAULT 0,
        is_active BOOLEAN DEFAULT TRUE,
        views INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(category_id, section_id, slug)
      )
    `);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_docs_category ON docs(category_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_docs_section ON docs(section_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_docs_slug ON docs(slug)`);
  }
  
  // 初始化默认文档数据
  await initDefaultDocs(forceReinit);
}

/**
 * 初始化默认文档数据
 * @param force 是否强制重新初始化（清除旧数据）
 */
async function initDefaultDocs(force: boolean = false) {
  const db = await getDb();
  
  // 检查是否已有完整的文档数据
  const checkStart = await db.execute(`
    SELECT COUNT(*) as count FROM doc_sections ds
    JOIN doc_categories dc ON ds.category_id = dc.id
    WHERE dc.slug = 'getting-started'
  `);
  
  // 如果不是强制模式，且已有数据，则跳过初始化
  if (!force && (checkStart.rows[0] as any)?.count > 0) return;
  
  // 强制模式或无数据时，清空旧数据重新初始化
  if (force) {
    console.log('[Docs] 强制重新初始化文档数据...');
  }
  await db.execute(`TRUNCATE TABLE docs, doc_sections, doc_categories RESTART IDENTITY CASCADE`);
  
  let categoryOrder = 1;
  
  for (const category of defaultDocs) {
    // 插入分类
    const escapedName = category.name.replace(/'/g, "''");
    const escapedSlug = category.slug.replace(/'/g, "''");
    const escapedDesc = (category.description || '').replace(/'/g, "''");
    
    const catResult = await db.execute(`
      INSERT INTO doc_categories (slug, name, description, icon, sort_order)
      VALUES ('${escapedSlug}', '${escapedName}', '${escapedDesc}', '${category.icon}', ${categoryOrder})
      RETURNING id
    `);
    
    const categoryId = (catResult.rows[0] as any)?.id;
    categoryOrder++;
    
    if (!categoryId) continue;
    
    let sectionOrder = 1;
    
    for (const section of category.sections) {
      // 插入板块
      const secName = section.name.replace(/'/g, "''");
      const secSlug = section.slug.replace(/'/g, "''");
      const secDesc = (section.description || '').replace(/'/g, "''");
      
      const secResult = await db.execute(`
        INSERT INTO doc_sections (category_id, slug, name, description, sort_order)
        VALUES (${categoryId}, '${secSlug}', '${secName}', '${secDesc}', ${sectionOrder})
        RETURNING id
      `);
      
      const sectionId = (secResult.rows[0] as any)?.id;
      sectionOrder++;
      
      if (!sectionId) continue;
      
      let docOrder = 1;
      
      for (const doc of section.docs) {
        // 插入文档
        const docSlug = doc.slug.replace(/'/g, "''");
        const docTitle = doc.title.replace(/'/g, "''");
        const docContent = doc.content.replace(/'/g, "''");
        
        await db.execute(`
          INSERT INTO docs (category_id, section_id, slug, title, content, sort_order)
          VALUES (${categoryId}, ${sectionId}, '${docSlug}', '${docTitle}', '${docContent}', ${docOrder})
        `);
        
        docOrder++;
      }
    }
  }
}

/**
 * GET /api/docs - 获取文档结构
 * 参数:
 *   - action: 'content' 获取单个文档内容
 *   - docSlug: 文档slug
 *   - reinit: 'true' 强制重新初始化文档（管理员）
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const docSlug = searchParams.get('docSlug');
    const reinit = searchParams.get('reinit');
    
    // 强制重新初始化文档
    if (reinit === 'true') {
      await ensureDocsTables(true);
      return NextResponse.json({
        success: true,
        message: '文档数据已重新初始化',
      });
    }
    
    await ensureDocsTables(false);
    const db = await getDb();
    
    // 获取单个文档内容
    if (action === 'content' && docSlug) {
      const docResult = await db.execute(`
        SELECT d.*, dc.name as category_name, dc.slug as category_slug,
               ds.name as section_name, ds.slug as section_slug
        FROM docs d
        LEFT JOIN doc_categories dc ON d.category_id = dc.id
        LEFT JOIN doc_sections ds ON d.section_id = ds.id
        WHERE d.slug = '${docSlug}' AND d.is_active = true
      `);
      
      if (docResult.rows.length === 0) {
        return NextResponse.json({ success: false, error: '文档不存在' }, { status: 404 });
      }
      
      // 增加阅读量
      await db.execute(`UPDATE docs SET views = views + 1 WHERE slug = '${docSlug}'`);
      
      return NextResponse.json({
        success: true,
        data: { doc: docResult.rows[0] },
      });
    }
    
    // 获取完整文档结构（树形）
    const categoriesResult = await db.execute(`
      SELECT * FROM doc_categories 
      WHERE is_active = true 
      ORDER BY sort_order
    `);
    
    const categories = await Promise.all(
      categoriesResult.rows.map(async (cat: any) => {
        const sectionsResult = await db.execute(`
          SELECT * FROM doc_sections 
          WHERE category_id = ${cat.id} AND is_active = true 
          ORDER BY sort_order
        `);
        
        const sections = await Promise.all(
          sectionsResult.rows.map(async (sec: any) => {
            const docsResult = await db.execute(`
              SELECT id, slug, title, sort_order FROM docs
              WHERE section_id = ${sec.id} AND is_active = true
              ORDER BY sort_order
            `);
            
            return {
              ...sec,
              docs: docsResult.rows,
            };
          })
        );
        
        return {
          ...cat,
          sections,
        };
      })
    );
    
    return NextResponse.json({
      success: true,
      data: { categories },
    });
  } catch (error) {
    console.error('获取文档失败:', error);
    return NextResponse.json(
      { success: false, error: '获取文档失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/docs - 创建/更新文档（管理员）
 */
export async function POST(request: NextRequest) {
  try {
    await ensureDocsTables(false);
    const db = await getDb();
    
    const body = await request.json();
    const { action, data } = body;
    
    switch (action) {
      case 'createCategory': {
        const { slug, name, description, icon, parentId } = data;
        const escapedName = name.replace(/'/g, "''");
        const escapedSlug = slug.replace(/'/g, "''");
        const escapedDesc = (description || '').replace(/'/g, "''");
        
        const result = await db.execute(`
          INSERT INTO doc_categories (slug, name, description, icon, parent_id)
          VALUES ('${escapedSlug}', '${escapedName}', '${escapedDesc}', '${icon || ''}', ${parentId || 'NULL'})
          RETURNING id
        `);
        
        return NextResponse.json({
          success: true,
          message: '分类创建成功',
          data: { id: (result.rows[0] as any).id },
        });
      }
      
      case 'createSection': {
        const { categoryId, slug, name, description, parentId } = data;
        const escapedName = name.replace(/'/g, "''");
        const escapedSlug = slug.replace(/'/g, "''");
        const escapedDesc = (description || '').replace(/'/g, "''");
        
        const result = await db.execute(`
          INSERT INTO doc_sections (category_id, slug, name, description, parent_id)
          VALUES (${categoryId}, '${escapedSlug}', '${escapedName}', '${escapedDesc}', ${parentId || 'NULL'})
          RETURNING id
        `);
        
        return NextResponse.json({
          success: true,
          message: '板块创建成功',
          data: { id: (result.rows[0] as any).id },
        });
      }
      
      case 'createDoc': {
        const { categoryId, sectionId, slug, title, content } = data;
        const escapedSlug = slug.replace(/'/g, "''");
        const escapedTitle = title.replace(/'/g, "''");
        const escapedContent = (content || '').replace(/'/g, "''");
        
        const result = await db.execute(`
          INSERT INTO docs (category_id, section_id, slug, title, content)
          VALUES (${categoryId}, ${sectionId || 'NULL'}, '${escapedSlug}', '${escapedTitle}', '${escapedContent}')
          RETURNING id
        `);
        
        return NextResponse.json({
          success: true,
          message: '文档创建成功',
          data: { id: (result.rows[0] as any).id },
        });
      }
      
      case 'updateDoc': {
        const { id, title, content } = data;
        const escapedTitle = title.replace(/'/g, "''");
        const escapedContent = (content || '').replace(/'/g, "''");
        
        await db.execute(`
          UPDATE docs SET title = '${escapedTitle}', content = '${escapedContent}', updated_at = NOW()
          WHERE id = ${id}
        `);
        
        return NextResponse.json({
          success: true,
          message: '文档更新成功',
        });
      }
      
      case 'updateCategory': {
        const { id, name, description, icon, sortOrder } = data;
        const escapedName = name.replace(/'/g, "''");
        const escapedDesc = (description || '').replace(/'/g, "''");
        
        await db.execute(`
          UPDATE doc_categories SET 
            name = '${escapedName}', 
            description = '${escapedDesc}',
            icon = '${icon || ''}',
            sort_order = ${sortOrder || 0},
            updated_at = NOW()
          WHERE id = ${id}
        `);
        
        return NextResponse.json({
          success: true,
          message: '分类更新成功',
        });
      }
      
      case 'updateSection': {
        const { id, name, description, sortOrder } = data;
        const escapedName = name.replace(/'/g, "''");
        const escapedDesc = (description || '').replace(/'/g, "''");
        
        await db.execute(`
          UPDATE doc_sections SET 
            name = '${escapedName}', 
            description = '${escapedDesc}',
            sort_order = ${sortOrder || 0},
            updated_at = NOW()
          WHERE id = ${id}
        `);
        
        return NextResponse.json({
          success: true,
          message: '板块更新成功',
        });
      }
      
      case 'deleteCategory': {
        const { id } = data;
        await db.execute(`UPDATE doc_categories SET is_active = false WHERE id = ${id}`);
        return NextResponse.json({ success: true, message: '分类已删除' });
      }
      
      case 'deleteSection': {
        const { id } = data;
        await db.execute(`UPDATE doc_sections SET is_active = false WHERE id = ${id}`);
        return NextResponse.json({ success: true, message: '板块已删除' });
      }
      
      case 'deleteDoc': {
        const { id } = data;
        await db.execute(`UPDATE docs SET is_active = false WHERE id = ${id}`);
        return NextResponse.json({ success: true, message: '文档已删除' });
      }
      
      default:
        return NextResponse.json({ success: false, error: '未知操作' }, { status: 400 });
    }
  } catch (error) {
    console.error('文档操作失败:', error);
    return NextResponse.json(
      { success: false, error: '文档操作失败' },
      { status: 500 }
    );
  }
}
