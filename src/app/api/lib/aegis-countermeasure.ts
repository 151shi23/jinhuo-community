/**
 * AEGIS 对抗能力模块
 * Countermeasure & Defense Module
 * 
 * 核心能力：
 * 1. 蜜罐陷阱 - 设置隐藏接口诱捕自动化脚本和爬虫
 * 2. 延迟拦截 - 不立即拒绝，收集更多行为数据后处理
 * 3. 假数据注入 - 对可疑用户返回假数据干扰黑产
 * 4. 行为干扰 - 随机插入验证增加自动化成本
 * 5. 指纹混淆 - 主动干扰指纹采集
 * 
 * 设计原则：
 * - 对正常用户无感知
 * - 对自动化脚本有效干扰
 * - 收集攻击者信息
 * - 多级对抗策略
 */

import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables } from './aegis-schema';
import { randomInt, randomBytes } from 'crypto';

// ==================== 类型定义 ====================

export interface HoneyPotConfig {
  id: string;
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  response: 'fake_data' | 'trap' | 'delay' | 'error' | 'deceive';
  trapAction?: 'ban' | 'monitor' | 'collect' | 'deceive';
  priority: number;
  enabled: boolean;
}

export interface HoneyPotTrigger {
  timestamp: Date;
  ip: string;
  userAgent: string;
  path: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  suspicionScore: number;
}

export interface CountermeasureResult {
  action: 'allow' | 'delay' | 'deceive' | 'trap' | 'challenge';
  delay?: number;
  fakeData?: any;
  challengeRequired?: boolean;
  trapTriggered?: boolean;
  collectOnly?: boolean;
  reason: string;
}

export interface DelayedDecision {
  id: string;
  userId: number;
  action: string;
  originalRisk: number;
  collectedData: any[];
  finalDecision: 'allow' | 'restrict' | 'ban';
  collectedAt: Date;
  decidedAt?: Date;
}

export interface FakeDataProfile {
  userId: number;
  fakePosts: number;
  fakeComments: number;
  fakeLikes: number;
  fakeFollowers: number;
  lastInjected: Date;
}

// ==================== 蜜罐系统 ====================

export class HoneyPotSystem {
  private db: any;
  private initialized: boolean = false;
  private traps: Map<string, HoneyPotConfig> = new Map();
  
  // 预设蜜罐路径
  private defaultTraps: HoneyPotConfig[] = [
    // API蜜罐
    { id: 'admin_backdoor', path: '/api/admin/backdoor', method: 'POST', response: 'trap', trapAction: 'ban', priority: 100, enabled: true },
    { id: 'hidden_api', path: '/api/hidden/batch', method: 'POST', response: 'trap', trapAction: 'monitor', priority: 90, enabled: true },
    { id: 'debug_endpoint', path: '/api/debug/users', method: 'GET', response: 'trap', trapAction: 'collect', priority: 80, enabled: true },
    
    // 表单蜜罐
    { id: 'honeypot_form', path: '/api/form/submit', method: 'POST', response: 'trap', trapAction: 'collect', priority: 70, enabled: true },
    
    // 隐藏链接蜜罐
    { id: 'invisible_link', path: '/api/click/trap', method: 'GET', response: 'trap', trapAction: 'collect', priority: 60, enabled: true },
    
    // 伪造管理员接口
    { id: 'fake_admin', path: '/api/admin/users/delete', method: 'DELETE', response: 'trap', trapAction: 'ban', priority: 95, enabled: true },
    
    // 机器人检测端点
    { id: 'robot_check', path: '/api/internal/check', method: 'GET', response: 'fake_data', priority: 50, enabled: true },
    
    // 批量操作诱饵
    { id: 'batch_bait', path: '/api/batch/execute', method: 'POST', response: 'deceive', trapAction: 'deceive', priority: 85, enabled: true }
  ];

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    await this.loadTraps();
    this.initialized = true;
  }

  /**
   * 检查请求是否触发蜜罐
   */
  async checkRequest(
    path: string,
    method: string,
    ip: string,
    userAgent: string,
    headers: Record<string, string>,
    body?: string
  ): Promise<{ triggered: boolean; config?: HoneyPotConfig; result?: CountermeasureResult }> {
    await this.initialize();
    
    // 检查是否命中蜜罐
    for (const [_, trap] of this.traps) {
      if (trap.enabled && this.matchPath(path, trap.path) && method === trap.method) {
        // 记录触发
        await this.recordTrigger(trap, { ip, userAgent, path, method, headers, body });
        
        // 生成响应
        const result = await this.generateResponse(trap, ip);
        
        return { triggered: true, config: trap, result };
      }
    }
    
    // 检查是否为可疑请求模式
    const suspiciousPatterns = await this.detectSuspiciousPattern(path, method, headers);
    if (suspiciousPatterns.detected) {
      return {
        triggered: true,
        result: {
          action: 'challenge',
          challengeRequired: true,
          reason: suspiciousPatterns.reason
        }
      };
    }
    
    return { triggered: false };
  }

  /**
   * 创建自定义蜜罐
   */
  async createTrap(config: Omit<HoneyPotConfig, 'id'>): Promise<string> {
    await this.initialize();
    
    const id = `trap_${Date.now()}_${randomBytes(4).toString('hex')}`;
    const trap: HoneyPotConfig = { ...config, id };
    
    this.traps.set(id, trap);
    
    try {
      await this.db.execute(`
        INSERT INTO aegis_honey_pots (
          id, path, method, response, trap_action, priority, enabled, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
      `, [id, trap.path, trap.method, trap.response, trap.trapAction || 'collect', trap.priority, trap.enabled]);
    } catch (error) {
      console.log('[AEGIS] Honey pot creation error:', error);
    }
    
    return id;
  }

  /**
   * 获取蜜罐触发统计
   */
  async getStatistics(): Promise<{
    totalTriggers: number;
    byTrap: Record<string, number>;
    topIPs: { ip: string; count: number }[];
  }> {
    await this.initialize();
    
    try {
      const result = await this.db.execute(`
        SELECT 
          trap_id,
          ip,
          COUNT(*) as count
        FROM aegis_honey_pot_triggers
        WHERE created_at > NOW() - INTERVAL '30 days'
        GROUP BY trap_id, ip
      `);
      
      const stats = {
        totalTriggers: 0,
        byTrap: {} as Record<string, number>,
        topIPs: [] as { ip: string; count: number }[]
      };
      
      const ipCounts = new Map<string, number>();
      
      if (result.rows) {
        for (const row of result.rows) {
          const trapId = (row as any).trap_id;
          const ip = (row as any).ip;
          const count = parseInt((row as any).count);
          
          stats.byTrap[trapId] = (stats.byTrap[trapId] || 0) + count;
          stats.totalTriggers += count;
          
          ipCounts.set(ip, (ipCounts.get(ip) || 0) + count);
        }
        
        // 排序获取Top IP
        stats.topIPs = Array.from(ipCounts.entries())
          .map(([ip, count]) => ({ ip, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 10);
      }
      
      return stats;
    } catch (error) {
      return { totalTriggers: 0, byTrap: {}, topIPs: [] };
    }
  }

  // ==================== 私有方法 ====================

  private async loadTraps(): Promise<void> {
    // 加载默认陷阱
    for (const trap of this.defaultTraps) {
      this.traps.set(trap.id, trap);
    }
    
    // 从数据库加载自定义陷阱
    try {
      const result = await this.db.execute(`
        SELECT id, path, method, response, trap_action, priority, enabled
        FROM aegis_honey_pots
        WHERE enabled = true
      `);
      
      if (result.rows) {
        for (const row of result.rows) {
          const trap: HoneyPotConfig = {
            id: (row as any).id,
            path: (row as any).path,
            method: (row as any).method,
            response: (row as any).response as any,
            trapAction: (row as any).trap_action as any,
            priority: (row as any).priority,
            enabled: (row as any).enabled
          };
          this.traps.set(trap.id, trap);
        }
      }
    } catch (error) {
      console.log('[AEGIS] Using default traps only');
    }
  }

  private matchPath(requestPath: string, trapPath: string): boolean {
    // 支持通配符匹配
    if (trapPath.includes('*')) {
      const regex = new RegExp('^' + trapPath.replace(/\*/g, '.*') + '$');
      return regex.test(requestPath);
    }
    return requestPath === trapPath;
  }

  private async recordTrigger(
    trap: HoneyPotConfig,
    data: { ip: string; userAgent: string; path: string; method: string; headers: Record<string, string>; body?: string }
  ): Promise<void> {
    try {
      const suspicionScore = this.calculateSuspicionScore(data);
      
      await this.db.execute(`
        INSERT INTO aegis_honey_pot_triggers (
          trap_id, ip, user_agent, path, method, headers, body, suspicion_score, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
      `, [
        trap.id,
        data.ip,
        data.userAgent,
        data.path,
        data.method,
        JSON.stringify(data.headers),
        data.body?.substring(0, 1000),
        suspicionScore
      ]);
    } catch (error) {
      console.log('[AEGIS] Trigger record error:', error);
    }
  }

  private async generateResponse(trap: HoneyPotConfig, ip: string): Promise<CountermeasureResult> {
    switch (trap.response) {
      case 'trap':
        return await this.handleTrapAction(trap, ip);
      
      case 'fake_data':
        return {
          action: 'deceive',
          fakeData: this.generateFakeData(),
          reason: '返回假数据迷惑攻击者'
        };
      
      case 'delay':
        return {
          action: 'delay',
          delay: randomInt(2000, 5000),
          reason: '延迟响应收集数据'
        };
      
      case 'error':
        return {
          action: 'deceive',
          fakeData: { error: 'Internal Server Error', code: 500 },
          reason: '返回错误响应'
        };
      
      default:
        return { action: 'allow', reason: '默认放行' };
    }
  }

  private async handleTrapAction(trap: HoneyPotConfig, ip: string): Promise<CountermeasureResult> {
    switch (trap.trapAction) {
      case 'ban':
        // 将IP加入黑名单
        await this.addToBlacklist(ip, '蜜罐触发自动封禁');
        return {
          action: 'trap',
          trapTriggered: true,
          reason: '触发蜜罐陷阱，已封禁'
        };
      
      case 'monitor':
        return {
          action: 'trap',
          trapTriggered: true,
          collectOnly: true,
          reason: '触发蜜罐，开始监控'
        };
      
      case 'collect':
        return {
          action: 'trap',
          trapTriggered: true,
          collectOnly: true,
          reason: '收集攻击者信息'
        };
      
      case 'deceive':
        return {
          action: 'deceive',
          fakeData: this.generateConvincingFakeData(),
          reason: '返回诱饵数据'
        };
      
      default:
        return { action: 'allow', reason: '无动作' };
    }
  }

  private calculateSuspicionScore(data: { userAgent: string; headers: Record<string, string>; body?: string }): number {
    let score = 0;
    
    // 检查User-Agent
    const suspiciousAgents = ['python', 'curl', 'wget', 'bot', 'spider', 'scraper', 'httpclient'];
    const ua = data.userAgent.toLowerCase();
    for (const agent of suspiciousAgents) {
      if (ua.includes(agent)) {
        score += 20;
        break;
      }
    }
    
    // 检查可疑Headers
    const suspiciousHeaders = ['x-forwarded-for', 'x-real-ip', 'x-originating-ip'];
    for (const header of suspiciousHeaders) {
      if (data.headers[header]) {
        score += 10;
      }
    }
    
    // 检查请求体
    if (data.body) {
      try {
        const body = JSON.parse(data.body);
        // 检查是否有注入尝试
        const injectionPatterns = ['admin', 'password', 'token', 'secret', 'DROP', 'UNION'];
        const bodyStr = JSON.stringify(body).toLowerCase();
        for (const pattern of injectionPatterns) {
          if (bodyStr.includes(pattern.toLowerCase())) {
            score += 15;
          }
        }
      } catch (e) {
        // 非JSON，检查是否有SQL注入模式
        if (data.body.includes('SELECT') || data.body.includes('DROP')) {
          score += 30;
        }
      }
    }
    
    return Math.min(100, score);
  }

  private async detectSuspiciousPattern(
    path: string,
    method: string,
    headers: Record<string, string>
  ): Promise<{ detected: boolean; reason: string }> {
    // 检测路径遍历攻击
    if (path.includes('../') || path.includes('..\\')) {
      return { detected: true, reason: '检测到路径遍历尝试' };
    }
    
    // 检测SQL注入模式
    const sqlPatterns = ['UNION', 'SELECT', 'DROP', 'INSERT', 'DELETE', '--', ';--'];
    for (const pattern of sqlPatterns) {
      if (path.toUpperCase().includes(pattern)) {
        return { detected: true, reason: '检测到SQL注入尝试' };
      }
    }
    
    // 检测XSS尝试
    if (path.includes('<script') || path.includes('javascript:')) {
      return { detected: true, reason: '检测到XSS尝试' };
    }
    
    return { detected: false, reason: '' };
  }

  private generateFakeData(): any {
    return {
      success: true,
      data: {
        users: [],
        total: 0,
        message: 'No data available'
      }
    };
  }

  private generateConvincingFakeData(): any {
    // 生成看起来真实的假数据
    const fakeUsers = [];
    for (let i = 0; i < 5; i++) {
      fakeUsers.push({
        id: randomInt(1000, 9999),
        username: `user_${randomBytes(4).toString('hex')}`,
        email: `fake${randomInt(100, 999)}@example.com`,
        created_at: new Date(Date.now() - randomInt(86400000, 86400000 * 30)).toISOString()
      });
    }
    
    return {
      success: true,
      data: {
        users: fakeUsers,
        total: randomInt(100, 1000),
        page: 1,
        per_page: 5
      }
    };
  }

  private async addToBlacklist(ip: string, reason: string): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_blacklist (ip_address, reason, auto_added, created_at, expires_at)
        VALUES (?, ?, true, NOW(), NOW() + INTERVAL '30 days')
        ON CONFLICT (ip_address) DO UPDATE SET
          reason = EXCLUDED.reason,
          updated_at = NOW()
      `, [ip, reason]);
    } catch (error) {
      console.log('[AEGIS] Blacklist add error:', error);
    }
  }
}

// ==================== 延迟决策系统 ====================

export class DelayedDecisionSystem {
  private db: any;
  private initialized: boolean = false;
  private pendingDecisions: Map<string, DelayedDecision> = new Map();
  
  // 配置
  private config = {
    maxDelayMs: 5000,        // 最大延迟时间
    minDelayMs: 500,         // 最小延迟时间
    collectionInterval: 100, // 数据收集间隔
    maxCollections: 10       // 最大收集次数
  };

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    this.initialized = true;
  }

  /**
   * 创建延迟决策
   */
  async createDelayedDecision(
    userId: number,
    action: string,
    initialRisk: number
  ): Promise<{ decisionId: string; delayMs: number }> {
    await this.initialize();
    
    const decisionId = `delay_${Date.now()}_${randomBytes(4).toString('hex')}`;
    
    // 根据风险等级计算延迟时间
    const delayMs = this.calculateDelay(initialRisk);
    
    const decision: DelayedDecision = {
      id: decisionId,
      userId,
      action,
      originalRisk: initialRisk,
      collectedData: [],
      finalDecision: 'allow',
      collectedAt: new Date()
    };
    
    this.pendingDecisions.set(decisionId, decision);
    
    // 存储到数据库
    try {
      await this.db.execute(`
        INSERT INTO aegis_delayed_decisions (
          id, user_id, action, original_risk, collected_data, collected_at, created_at
        ) VALUES (?, ?, ?, ?, ?, NOW(), NOW())
      `, [decisionId, userId, action, initialRisk, JSON.stringify([])]);
    } catch (error) {
      console.log('[AEGIS] Delayed decision creation error:', error);
    }
    
    return { decisionId, delayMs };
  }

  /**
   * 收集更多数据
   */
  async collectData(decisionId: string, data: any): Promise<void> {
    const decision = this.pendingDecisions.get(decisionId);
    if (!decision) return;
    
    decision.collectedData.push({
      timestamp: new Date(),
      ...data
    });
    
    // 更新数据库
    try {
      await this.db.execute(`
        UPDATE aegis_delayed_decisions
        SET collected_data = ?, updated_at = NOW()
        WHERE id = ?
      `, [JSON.stringify(decision.collectedData), decisionId]);
    } catch (error) {
      console.log('[AEGIS] Data collection error:', error);
    }
  }

  /**
   * 做出最终决策
   */
  async makeFinalDecision(decisionId: string): Promise<{
    decision: 'allow' | 'restrict' | 'ban';
    reason: string;
    confidence: number;
  }> {
    const decision = this.pendingDecisions.get(decisionId);
    if (!decision) {
      return { decision: 'allow', reason: '决策不存在', confidence: 0.5 };
    }
    
    // 分析收集的数据
    const analysis = this.analyzeCollectedData(decision);
    
    // 更新决策
    decision.finalDecision = analysis.decision;
    decision.decidedAt = new Date();
    
    // 更新数据库
    try {
      await this.db.execute(`
        UPDATE aegis_delayed_decisions
        SET final_decision = ?, decided_at = NOW(), updated_at = NOW()
        WHERE id = ?
      `, [decision.finalDecision, decisionId]);
    } catch (error) {
      console.log('[AEGIS] Final decision error:', error);
    }
    
    // 从内存中移除
    this.pendingDecisions.delete(decisionId);
    
    return {
      decision: decision.finalDecision,
      reason: analysis.reason,
      confidence: analysis.confidence
    };
  }

  // ==================== 私有方法 ====================

  private calculateDelay(riskScore: number): number {
    // 风险越高，延迟越长
    const baseDelay = this.config.minDelayMs;
    const riskBonus = (riskScore / 100) * (this.config.maxDelayMs - this.config.minDelayMs);
    const randomBonus = randomInt(0, 500);
    
    return Math.min(this.config.maxDelayMs, baseDelay + riskBonus + randomBonus);
  }

  private analyzeCollectedData(decision: DelayedDecision): {
    decision: 'allow' | 'restrict' | 'ban';
    reason: string;
    confidence: number;
  } {
    let riskAdjustment = 0;
    const factors: string[] = [];
    
    for (const data of decision.collectedData) {
      // 分析每个数据点
      
      // 检查鼠标移动模式
      if (data.mouseMovements !== undefined) {
        if (data.mouseMovements < 3) {
          riskAdjustment += 15;
          factors.push('鼠标移动异常少');
        }
      }
      
      // 检查键盘输入
      if (data.keyPresses !== undefined) {
        if (data.keyPresses < 5 && data.textContent?.length > 20) {
          riskAdjustment += 20;
          factors.push('键盘输入与内容不匹配');
        }
      }
      
      // 检查页面停留时间
      if (data.pageTime !== undefined) {
        if (data.pageTime < 1000) {
          riskAdjustment += 10;
          factors.push('页面停留时间过短');
        }
      }
      
      // 检查滚动行为
      if (data.scrollDepth !== undefined) {
        if (data.scrollDepth < 0.1 && data.actionRequired) {
          riskAdjustment += 10;
          factors.push('未滚动即执行操作');
        }
      }
    }
    
    // 计算最终风险
    const finalRisk = Math.min(100, decision.originalRisk + riskAdjustment);
    const confidence = Math.min(1, 0.5 + decision.collectedData.length * 0.1);
    
    // 确定决策
    if (finalRisk >= 80) {
      return { decision: 'ban', reason: factors.join('; ') || '高风险', confidence };
    } else if (finalRisk >= 60) {
      return { decision: 'restrict', reason: factors.join('; ') || '中高风险', confidence };
    } else {
      return { decision: 'allow', reason: '风险可控', confidence };
    }
  }
}

// ==================== 假数据注入系统 ====================

export class FakeDataInjectionSystem {
  private db: any;
  private initialized: boolean = false;
  
  // 假数据模板
  private fakeContentTemplates = [
    '这是一条测试内容，感谢分享！',
    '学习了，受益匪浅！',
    '支持一下，继续加油！',
    '很有道理，赞一个！',
    '这个观点很新颖！'
  ];

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    this.initialized = true;
  }

  /**
   * 为可疑用户注入假数据
   */
  async injectFakeData(userId: number, options?: {
    fakePosts?: number;
    fakeComments?: number;
    fakeLikes?: number;
  }): Promise<FakeDataProfile> {
    await this.initialize();
    
    const fakePosts = options?.fakePosts ?? randomInt(1, 3);
    const fakeComments = options?.fakeComments ?? randomInt(2, 5);
    const fakeLikes = options?.fakeLikes ?? randomInt(5, 15);
    
    // 记录注入
    const profile: FakeDataProfile = {
      userId,
      fakePosts,
      fakeComments,
      fakeLikes,
      fakeFollowers: randomInt(10, 50),
      lastInjected: new Date()
    };
    
    try {
      await this.db.execute(`
        INSERT INTO aegis_fake_data_profiles (
          user_id, fake_posts, fake_comments, fake_likes, fake_followers, last_injected, created_at
        ) VALUES (?, ?, ?, ?, ?, NOW(), NOW())
        ON CONFLICT (user_id) DO UPDATE SET
          fake_posts = aegis_fake_data_profiles.fake_posts + EXCLUDED.fake_posts,
          fake_comments = aegis_fake_data_profiles.fake_comments + EXCLUDED.fake_comments,
          fake_likes = aegis_fake_data_profiles.fake_likes + EXCLUDED.fake_likes,
          last_injected = NOW(),
          updated_at = NOW()
      `, [userId, fakePosts, fakeComments, fakeLikes, profile.fakeFollowers]);
    } catch (error) {
      console.log('[AEGIS] Fake data injection error:', error);
    }
    
    return profile;
  }

  /**
   * 生成假帖子列表
   */
  generateFakePosts(count: number, targetUserId: number): any[] {
    const posts = [];
    for (let i = 0; i < count; i++) {
      posts.push({
        id: randomInt(10000, 99999),
        title: `帖子_${randomBytes(4).toString('hex')}`,
        content: this.fakeContentTemplates[randomInt(0, this.fakeContentTemplates.length - 1)],
        author_id: targetUserId,
        created_at: new Date(Date.now() - randomInt(86400000, 86400000 * 7)).toISOString(),
        likes: randomInt(0, 10),
        comments: randomInt(0, 5)
      });
    }
    return posts;
  }

  /**
   * 生成假用户列表
   */
  generateFakeUsers(count: number): any[] {
    const users = [];
    for (let i = 0; i < count; i++) {
      users.push({
        id: randomInt(1000, 9999),
        username: `user_${randomBytes(3).toString('hex')}`,
        avatar: `/avatars/default_${randomInt(1, 10)}.png`,
        followers: randomInt(0, 100),
        following: randomInt(0, 100)
      });
    }
    return users;
  }

  /**
   * 检查用户是否应该看到假数据
   */
  async shouldInjectFakeData(userId: number): Promise<{ inject: boolean; level: 'none' | 'partial' | 'full' }> {
    try {
      const result = await this.db.execute(`
        SELECT risk_score
        FROM aegis_risk_profiles
        WHERE user_id = ?
      `, [userId]);
      
      if (result.rows && result.rows.length > 0) {
        const riskScore = parseFloat((result.rows[0] as any).risk_score || 0);
        
        if (riskScore >= 80) {
          return { inject: true, level: 'full' };
        } else if (riskScore >= 60) {
          return { inject: true, level: 'partial' };
        }
      }
    } catch (error) {
      console.log('[AEGIS] Fake data check error:', error);
    }
    
    return { inject: false, level: 'none' };
  }
}

// ==================== 行为干扰系统 ====================

export class BehaviorInterferenceSystem {
  private db: any;
  private initialized: boolean = false;
  
  // 干扰配置
  private interferenceConfig = {
    challengeProbability: 0.1,    // 随机挑战概率
    delayProbability: 0.05,       // 随机延迟概率
    fakeErrorProbability: 0.02,   // 假错误概率
    maxInterferencePerHour: 3     // 每小时最大干扰次数
  };

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    this.initialized = true;
  }

  /**
   * 决定是否对请求进行干扰
   */
  async shouldInterfere(userId: number): Promise<{
    interfere: boolean;
    type: 'challenge' | 'delay' | 'fake_error' | 'none';
    params?: any;
  }> {
    await this.initialize();
    
    // 检查干扰频率限制
    const hourCount = await this.getInterferenceCount(userId, 1);
    if (hourCount >= this.interferenceConfig.maxInterferencePerHour) {
      return { interfere: false, type: 'none' };
    }
    
    // 根据用户风险等级调整概率
    const riskMultiplier = await this.getRiskMultiplier(userId);
    
    // 随机决定干扰类型
    const rand = Math.random();
    const challengeProb = this.interferenceConfig.challengeProbability * riskMultiplier;
    const delayProb = this.interferenceConfig.delayProbability * riskMultiplier;
    const errorProb = this.interferenceConfig.fakeErrorProbability * riskMultiplier;
    
    if (rand < errorProb) {
      await this.recordInterference(userId, 'fake_error');
      return {
        interfere: true,
        type: 'fake_error',
        params: { errorCode: 500, message: 'Internal Server Error' }
      };
    }
    
    if (rand < delayProb + errorProb) {
      await this.recordInterference(userId, 'delay');
      return {
        interfere: true,
        type: 'delay',
        params: { delayMs: randomInt(1000, 3000) }
      };
    }
    
    if (rand < challengeProb + delayProb + errorProb) {
      await this.recordInterference(userId, 'challenge');
      return {
        interfere: true,
        type: 'challenge',
        params: { challengeType: 'captcha' }
      };
    }
    
    return { interfere: false, type: 'none' };
  }

  /**
   * 生成干扰参数
   */
  generateInterferenceParams(type: 'challenge' | 'delay' | 'fake_error'): any {
    switch (type) {
      case 'challenge':
        return {
          challengeType: ['captcha', 'slider', 'click'][randomInt(0, 2)],
          difficulty: randomInt(1, 3)
        };
      
      case 'delay':
        return {
          delayMs: randomInt(500, 2000)
        };
      
      case 'fake_error':
        return {
          errorCode: [500, 502, 503][randomInt(0, 2)],
          message: ['Internal Server Error', 'Bad Gateway', 'Service Unavailable'][randomInt(0, 2)]
        };
      
      default:
        return {};
    }
  }

  // ==================== 私有方法 ====================

  private async getInterferenceCount(userId: number, hours: number): Promise<number> {
    try {
      const result = await this.db.execute(`
        SELECT COUNT(*) as count
        FROM aegis_behavior_interferences
        WHERE user_id = ?
        AND created_at > NOW() - INTERVAL '${hours} hours'
      `, [userId]);
      
      return parseInt((result.rows?.[0] as any)?.count || 0);
    } catch (error) {
      return 0;
    }
  }

  private async getRiskMultiplier(userId: number): Promise<number> {
    try {
      const result = await this.db.execute(`
        SELECT risk_score
        FROM aegis_risk_profiles
        WHERE user_id = ?
      `, [userId]);
      
      if (result.rows && result.rows.length > 0) {
        const riskScore = parseFloat((result.rows[0] as any).risk_score || 0);
        // 风险越高，干扰概率越大
        return 1 + (riskScore / 100) * 2;
      }
    } catch (error) {
      // 忽略错误
    }
    
    return 1;
  }

  private async recordInterference(userId: number, type: string): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_behavior_interferences (user_id, interference_type, created_at)
        VALUES (?, ?, NOW())
      `, [userId, type]);
    } catch (error) {
      console.log('[AEGIS] Interference record error:', error);
    }
  }
}

// ==================== 综合对抗管理器 ====================

export class CountermeasureManager {
  private honeyPot: HoneyPotSystem;
  private delayedDecision: DelayedDecisionSystem;
  private fakeDataInjection: FakeDataInjectionSystem;
  private behaviorInterference: BehaviorInterferenceSystem;
  private initialized: boolean = false;

  constructor() {
    this.honeyPot = new HoneyPotSystem();
    this.delayedDecision = new DelayedDecisionSystem();
    this.fakeDataInjection = new FakeDataInjectionSystem();
    this.behaviorInterference = new BehaviorInterferenceSystem();
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    await Promise.all([
      this.honeyPot.initialize(),
      this.delayedDecision.initialize(),
      this.fakeDataInjection.initialize(),
      this.behaviorInterference.initialize()
    ]);
    this.initialized = true;
  }

  /**
   * 综合对抗决策
   */
  async evaluate(
    userId: number,
    riskScore: number,
    requestContext: {
      path: string;
      method: string;
      ip: string;
      userAgent: string;
      headers: Record<string, string>;
      body?: string;
    }
  ): Promise<CountermeasureResult> {
    await this.initialize();
    
    // 1. 首先检查蜜罐
    const honeyPotResult = await this.honeyPot.checkRequest(
      requestContext.path,
      requestContext.method,
      requestContext.ip,
      requestContext.userAgent,
      requestContext.headers,
      requestContext.body
    );
    
    if (honeyPotResult.triggered && honeyPotResult.result) {
      return honeyPotResult.result;
    }
    
    // 2. 检查是否需要假数据注入
    const fakeDataCheck = await this.fakeDataInjection.shouldInjectFakeData(userId);
    if (fakeDataCheck.inject) {
      await this.fakeDataInjection.injectFakeData(userId);
      return {
        action: 'deceive',
        fakeData: this.fakeDataInjection.generateFakePosts(5, userId),
        reason: `注入假数据（级别：${fakeDataCheck.level}）`
      };
    }
    
    // 3. 检查行为干扰
    const interference = await this.behaviorInterference.shouldInterfere(userId);
    if (interference.interfere) {
      switch (interference.type) {
        case 'challenge':
          return {
            action: 'challenge',
            challengeRequired: true,
            reason: '随机安全验证'
          };
        
        case 'delay':
          return {
            action: 'delay',
            delay: interference.params?.delayMs || 1000,
            reason: '安全检查延迟'
          };
        
        case 'fake_error':
          return {
            action: 'deceive',
            fakeData: { error: interference.params?.message, code: interference.params?.errorCode },
            reason: '服务暂时不可用'
          };
      }
    }
    
    // 4. 高风险用户使用延迟决策
    if (riskScore >= 60 && riskScore < 80) {
      const { decisionId, delayMs } = await this.delayedDecision.createDelayedDecision(
        userId,
        requestContext.path,
        riskScore
      );
      
      return {
        action: 'delay',
        delay: delayMs,
        reason: '风险评估中，请稍候...'
      };
    }
    
    // 默认放行
    return { action: 'allow', reason: '正常请求' };
  }

  /**
   * 获取对抗统计
   */
  async getStatistics(): Promise<{
    honeyPot: { totalTriggers: number; byTrap: Record<string, number> };
    delayedDecisions: { pending: number; completed: number };
    fakeDataInjection: { totalInjected: number };
    behaviorInterference: { totalInterferences: number };
  }> {
    await this.initialize();
    
    const [honeyPotStats] = await Promise.all([
      this.honeyPot.getStatistics()
    ]);
    
    return {
      honeyPot: {
        totalTriggers: honeyPotStats.totalTriggers,
        byTrap: honeyPotStats.byTrap
      },
      delayedDecisions: { pending: 0, completed: 0 },
      fakeDataInjection: { totalInjected: 0 },
      behaviorInterference: { totalInterferences: 0 }
    };
  }
}

// ==================== 导出单例 ====================

export const honeyPotSystem = new HoneyPotSystem();
export const delayedDecisionSystem = new DelayedDecisionSystem();
export const fakeDataInjectionSystem = new FakeDataInjectionSystem();
export const behaviorInterferenceSystem = new BehaviorInterferenceSystem();
export const countermeasureManager = new CountermeasureManager();

// 导出便捷方法
export async function evaluateCountermeasure(
  userId: number,
  riskScore: number,
  requestContext: {
    path: string;
    method: string;
    ip: string;
    userAgent: string;
    headers: Record<string, string>;
    body?: string;
  }
): Promise<CountermeasureResult> {
  return countermeasureManager.evaluate(userId, riskScore, requestContext);
}
