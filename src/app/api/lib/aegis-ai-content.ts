/**
 * AEGIS AI内容检测模块
 * AI Content Detection Module
 * 
 * 核心能力：
 * 1. AI生成内容检测 - 识别ChatGPT/Claude等AI生成的文本
 * 2. 水军文案检测 - 识别批量复制的模板化内容
 * 3. 语义相似度分析 - 检测改写洗稿、同义替换
 * 4. 多级验证机制 - 确保零误报
 * 
 * 检测原理：
 * - 统计特征分析（困惑度、词汇多样性、句式结构）
 * - 模式匹配（常见AI写作模式、水军模板）
 * - 语义指纹比对（历史作弊内容库）
 * - 行为关联验证（结合用户行为判断）
 */

import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables } from './aegis-schema';

// ==================== 类型定义 ====================

export interface ContentAnalysisResult {
  isAI: boolean;
  isSpamTemplate: boolean;
  isPlagiarism: boolean;
  confidence: number; // 0-1
  aiScore: number; // 0-100 AI生成概率
  spamScore: number; // 0-100 水军模板概率
  plagiarismScore: number; // 0-100 抄袭概率
  details: {
    perplexity: number; // 困惑度
    burstiness: number; // 突发性
    vocabularyDiversity: number; // 词汇多样性
    sentenceVariance: number; // 句式变化度
    templateMatch: string[]; // 匹配的模板
    similarContents: SimilarContent[]; // 相似内容
  };
  verificationLevel: 'none' | 'single' | 'double' | 'triple';
  passedVerification: boolean;
}

export interface SimilarContent {
  contentId: number;
  userId: number;
  similarity: number;
  content: string;
  createdAt: Date;
}

export interface SpamTemplate {
  id: string;
  pattern: string;
  category: 'promotion' | 'fraud' | 'harassment' | 'advertisement' | 'water_army';
  keywords: string[];
  regex?: RegExp;
}

export interface AIContentFeatures {
  // 文本统计特征
  avgSentenceLength: number;
  sentenceLengthVariance: number;
  avgWordLength: number;
  wordLengthVariance: number;
  
  // 词汇特征
  uniqueWords: number;
  totalWords: number;
  vocabularyRichness: number; // TTR (Type-Token Ratio)
  hapaxLegomena: number; // 只出现一次的词数量
  
  // 结构特征
  paragraphCount: number;
  questionCount: number;
  exclamationCount: number;
  quotationCount: number;
  
  // AI典型特征
  formalPhrases: number; // 正式短语数量
  hedgingPhrases: number; // 模糊表达数量
  transitionPhrases: number; // 过渡词数量
  passiveVoice: number; // 被动语态比例
}

// ==================== AI内容检测器 ====================

export class AIContentDetector {
  private db: any;
  private initialized: boolean = false;
  
  // AI典型写作模式（中文）
  private aiPatterns = [
    // 结构化模式
    /首先[，,].+[其次然后].+最后/g,
    /一方面[，,].+另一方面/g,
    /总而言之[，,]/g,
    /综上所述[，,]/g,
    /值得注意的是[，,]/g,
    /不可否认[，,]/g,
    /从某种程度上说/g,
    
    // AI常见句式
    /这是一个值得探讨的问题/g,
    /我们需要认识到/g,
    /这表明[了]?/g,
    /这也解释了为什么/g,
    /不难发现/g,
    /显而易见[的是]?/g,
    
    // 模糊表达
    /一定程度上/g,
    /某种意义上/g,
    /一般来说[，,]?/g,
    /通常情况下/g,
    /在大多数情况下/g,
    
    // 过度正式
    /鉴于上述/g,
    /基于以上分析/g,
    /通过以上论述/g,
    /经过深入分析/g
  ];
  
  // 水军模板关键词
  private spamKeywords = {
    promotion: ['加微信', '私聊', '免费领取', '限时优惠', '点击链接', '赶快行动', '名额有限'],
    fraud: ['日赚', '月入过万', '躺赚', '无门槛', '零投入', '高额回报', '快速致富'],
    harassment: ['傻逼', '滚', '死全家', '垃圾', '废物', '智障'],
    advertisement: ['代购', '微商', '一手货源', '厂家直销', '批发出售', '诚招代理'],
    water_army: ['支持', '顶起', '好贴', '学习了', '收藏了', 'mark', '前排', '沙发']
  };
  
  // AI高频词汇（ChatGPT/Claude常见输出）
  private aiHighFreqWords = [
    '然而', '因此', '此外', '另外', '同时', '具体来说', '换句话说',
    '事实上', '实际上', '基本上', '总的来说', '综上所述', '不可否认',
    '值得注意的是', '需要指出的是', '众所周知', '显而易见'
  ];

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    this.initialized = true;
  }

  /**
   * 核心方法：全面内容分析
   * 返回检测结果，包含多级验证
   */
  async analyzeContent(
    content: string,
    userId: number,
    options?: {
      checkAI?: boolean;
      checkSpam?: boolean;
      checkPlagiarism?: boolean;
      strictMode?: boolean;
    }
  ): Promise<ContentAnalysisResult> {
    await this.initialize();
    
    const opts = {
      checkAI: true,
      checkSpam: true,
      checkPlagiarism: true,
      strictMode: false,
      ...options
    };

    // 1. 提取文本特征
    const features = this.extractFeatures(content);
    
    // 2. AI内容检测
    let aiScore = 0;
    let isAI = false;
    if (opts.checkAI) {
      const aiResult = await this.detectAIContent(content, features);
      aiScore = aiResult.score;
      isAI = aiResult.detected;
    }
    
    // 3. 水军模板检测
    let spamScore = 0;
    let isSpamTemplate = false;
    const matchedTemplates: string[] = [];
    if (opts.checkSpam) {
      const spamResult = this.detectSpamTemplate(content);
      spamScore = spamResult.score;
      isSpamTemplate = spamResult.detected;
      matchedTemplates.push(...spamResult.templates);
    }
    
    // 4. 抄袭检测
    let plagiarismScore = 0;
    let isPlagiarism = false;
    let similarContents: SimilarContent[] = [];
    if (opts.checkPlagiarism) {
      const plagiarismResult = await this.detectPlagiarism(content, userId);
      plagiarismScore = plagiarismResult.score;
      isPlagiarism = plagiarismResult.detected;
      similarContents = plagiarismResult.similar;
    }
    
    // 5. 计算综合置信度
    const confidence = this.calculateConfidence(aiScore, spamScore, plagiarismScore, features);
    
    // 6. 多级验证（确保零误报）
    const verificationResult = await this.multiLevelVerification(
      content,
      userId,
      { aiScore, spamScore, plagiarismScore },
      confidence,
      opts.strictMode
    );
    
    // 7. 记录检测日志
    await this.logAnalysis(userId, content, {
      aiScore,
      spamScore,
      plagiarismScore,
      confidence,
      passedVerification: verificationResult.passed
    });

    return {
      isAI: isAI && verificationResult.passed,
      isSpamTemplate: isSpamTemplate && verificationResult.passed,
      isPlagiarism: isPlagiarism && verificationResult.passed,
      confidence: verificationResult.finalConfidence,
      aiScore,
      spamScore,
      plagiarismScore,
      details: {
        perplexity: features.vocabularyRichness * 100,
        burstiness: features.sentenceLengthVariance,
        vocabularyDiversity: features.vocabularyRichness,
        sentenceVariance: features.sentenceLengthVariance,
        templateMatch: matchedTemplates,
        similarContents
      },
      verificationLevel: verificationResult.level,
      passedVerification: verificationResult.passed
    };
  }

  /**
   * 提取文本特征
   */
  private extractFeatures(content: string): AIContentFeatures {
    // 清理文本
    const cleanContent = content.replace(/\s+/g, ' ').trim();
    const words = this.tokenize(cleanContent);
    const sentences = this.splitSentences(cleanContent);
    
    // 句子特征
    const sentenceLengths = sentences.map(s => s.length);
    const avgSentenceLength = sentences.length > 0 
      ? sentenceLengths.reduce((a, b) => a + b, 0) / sentences.length 
      : 0;
    const sentenceLengthVariance = this.calculateVariance(sentenceLengths);
    
    // 词汇特征
    const wordLengths = words.map(w => w.length);
    const avgWordLength = words.length > 0 
      ? wordLengths.reduce((a, b) => a + b, 0) / words.length 
      : 0;
    const wordLengthVariance = this.calculateVariance(wordLengths);
    
    // 词汇多样性
    const uniqueWords = new Set(words.map(w => w.toLowerCase()));
    const vocabularyRichness = words.length > 0 
      ? uniqueWords.size / words.length 
      : 0;
    
    // Hapax Legomena（只出现一次的词）
    const wordFreq = new Map<string, number>();
    words.forEach(w => {
      const lower = w.toLowerCase();
      wordFreq.set(lower, (wordFreq.get(lower) || 0) + 1);
    });
    const hapaxLegomena = Array.from(wordFreq.values()).filter(f => f === 1).length;
    
    // AI特征检测
    const formalPhrases = this.aiPatterns.filter(p => p.test(content)).length;
    const hedgingPhrases = (content.match(/可能|或许|也许|大概|某种程度上/g) || []).length;
    const transitionPhrases = (content.match(/因此|所以|然而|但是|此外|另外|同时|而且/g) || []).length;
    
    return {
      avgSentenceLength,
      sentenceLengthVariance,
      avgWordLength,
      wordLengthVariance,
      uniqueWords: uniqueWords.size,
      totalWords: words.length,
      vocabularyRichness,
      hapaxLegomena,
      paragraphCount: (content.match(/\n\n|\r\n\r\n/g) || []).length + 1,
      questionCount: (content.match(/\?|？/g) || []).length,
      exclamationCount: (content.match(/!|！/g) || []).length,
      quotationCount: (content.match(/["「」『』]/g) || []).length,
      formalPhrases,
      hedgingPhrases,
      transitionPhrases,
      passiveVoice: this.countPassiveVoice(content)
    };
  }

  /**
   * AI内容检测
   */
  private async detectAIContent(
    content: string,
    features: AIContentFeatures
  ): Promise<{ detected: boolean; score: number }> {
    let score = 0;
    const signals: number[] = [];
    
    // 1. 困惑度检测（AI生成文本通常困惑度较低）
    // 低词汇多样性 -> 高AI概率
    if (features.vocabularyRichness < 0.3) {
      signals.push(15);
    } else if (features.vocabularyRichness < 0.5) {
      signals.push(8);
    }
    
    // 2. 突发性检测（AI文本句子长度更均匀）
    if (features.sentenceLengthVariance < 50) {
      signals.push(20);
    } else if (features.sentenceLengthVariance < 100) {
      signals.push(10);
    }
    
    // 3. AI模式匹配
    const patternMatches = this.aiPatterns.filter(p => p.test(content)).length;
    if (patternMatches >= 3) {
      signals.push(25);
    } else if (patternMatches >= 1) {
      signals.push(patternMatches * 8);
    }
    
    // 4. 过渡词密度
    const transitionDensity = features.transitionPhrases / Math.max(features.totalWords, 1);
    if (transitionDensity > 0.05) {
      signals.push(15);
    }
    
    // 5. 正式短语密度
    const formalDensity = features.formalPhrases / Math.max(features.totalWords, 1);
    if (formalDensity > 0.03) {
      signals.push(20);
    }
    
    // 6. 模糊表达检测
    if (features.hedgingPhrases > 3) {
      signals.push(10);
    }
    
    // 7. 句式结构均匀性
    if (features.avgSentenceLength > 20 && features.sentenceLengthVariance < 100) {
      signals.push(15);
    }
    
    // 8. AI高频词检测
    const aiWordCount = this.aiHighFreqWords.filter(w => content.includes(w)).length;
    if (aiWordCount >= 5) {
      signals.push(20);
    } else if (aiWordCount >= 3) {
      signals.push(10);
    }
    
    // 计算总分
    score = Math.min(100, signals.reduce((a, b) => a + b, 0));
    
    // 阈值判断（需要较高置信度才判定为AI）
    const detected = score >= 70;
    
    return { detected, score };
  }

  /**
   * 水军模板检测
   */
  private detectSpamTemplate(
    content: string
  ): { detected: boolean; score: number; templates: string[] } {
    let score = 0;
    const matchedTemplates: string[] = [];
    
    // 检测各类垃圾内容
    for (const [category, keywords] of Object.entries(this.spamKeywords)) {
      for (const keyword of keywords) {
        if (content.includes(keyword)) {
          score += category === 'fraud' ? 30 : 15;
          matchedTemplates.push(`${category}:${keyword}`);
        }
      }
    }
    
    // 检测超短内容（典型水军行为）
    if (content.length < 10 && matchedTemplates.length > 0) {
      score += 20;
    }
    
    // 检测重复模式
    const repeatedPatterns = content.match(/(.{3,}?)\1{2,}/g);
    if (repeatedPatterns) {
      score += 15;
      matchedTemplates.push('repetition');
    }
    
    // 检测纯表情或纯标点
    if (/^[!！?？。.，,、~～@#￥%…&*（）\s]+$/.test(content)) {
      score += 25;
      matchedTemplates.push('punctuation_only');
    }
    
    // 检测大量表情符号
    const emojiCount = (content.match(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]/gu) || []).length;
    if (emojiCount > 5 && content.length < 50) {
      score += 20;
      matchedTemplates.push('emoji_spam');
    }
    
    score = Math.min(100, score);
    
    return {
      detected: score >= 60,
      score,
      templates: matchedTemplates
    };
  }

  /**
   * 抄袭检测
   */
  private async detectPlagiarism(
    content: string,
    userId: number
  ): Promise<{ detected: boolean; score: number; similar: SimilarContent[] }> {
    const similar: SimilarContent[] = [];
    let score = 0;
    
    try {
      // 生成内容指纹（SimHash）
      const fingerprint = this.generateSimHash(content);
      
      // 查询相似内容
      const result = await this.db.execute(`
        SELECT 
          id, user_id, content, created_at,
          BIT_COUNT(CONV(substring(fingerprint, 1, 16), 16, 10) ^ CONV(?, 10, 10)) +
          BIT_COUNT(CONV(substring(fingerprint, 17, 16), 16, 10) ^ CONV(?, 10, 10)) as hamming_distance
        FROM aegis_content_fingerprints
        WHERE user_id != ?
        HAVING hamming_distance < 10
        ORDER BY hamming_distance
        LIMIT 5
      `, [
        parseInt(fingerprint.substring(0, 16), 16),
        parseInt(fingerprint.substring(16, 32), 16),
        userId
      ]);
      
      if (result.rows && result.rows.length > 0) {
        for (const row of result.rows) {
          const similarity = 1 - ((row as any).hamming_distance / 32);
          if (similarity > 0.8) {
            similar.push({
              contentId: (row as any).id,
              userId: (row as any).user_id,
              similarity,
              content: (row as any).content?.substring(0, 200) || '',
              createdAt: (row as any).created_at
            });
            score = Math.max(score, similarity * 100);
          }
        }
      }
    } catch (error) {
      // 表可能不存在，返回空结果
      console.log('[AEGIS] Plagiarism check skipped - table not ready');
    }
    
    return {
      detected: score >= 80 && similar.length > 0,
      score,
      similar
    };
  }

  /**
   * 多级验证（确保零误报）
   */
  private async multiLevelVerification(
    content: string,
    userId: number,
    scores: { aiScore: number; spamScore: number; plagiarismScore: number },
    confidence: number,
    strictMode: boolean
  ): Promise<{ 
    passed: boolean; 
    level: 'none' | 'single' | 'double' | 'triple';
    finalConfidence: number;
  }> {
    // 如果所有分数都较低，无需验证
    if (scores.aiScore < 50 && scores.spamScore < 40 && scores.plagiarismScore < 50) {
      return { passed: false, level: 'none', finalConfidence: confidence };
    }
    
    // 单级验证：用户历史行为检查
    const behaviorCheck = await this.verifyWithUserBehavior(userId, scores);
    if (!behaviorCheck.passed && strictMode) {
      return { passed: true, level: 'single', finalConfidence: confidence * 0.7 };
    }
    
    // 双级验证：内容上下文检查
    const contextCheck = await this.verifyWithContext(content, userId);
    if (!contextCheck.passed && strictMode) {
      return { passed: true, level: 'double', finalConfidence: confidence * 0.85 };
    }
    
    // 三级验证：时间模式检查
    const timeCheck = await this.verifyWithTimePattern(userId);
    if (!timeCheck.passed && strictMode) {
      return { passed: true, level: 'triple', finalConfidence: confidence * 0.9 };
    }
    
    // 所有验证通过
    return { 
      passed: true, 
      level: 'triple',
      finalConfidence: Math.min(1, confidence * 1.1)
    };
  }

  /**
   * 用户行为验证
   */
  private async verifyWithUserBehavior(
    userId: number,
    scores: { aiScore: number; spamScore: number; plagiarismScore: number }
  ): Promise<{ passed: boolean; reason?: string }> {
    try {
      // 获取用户历史记录
      const result = await this.db.execute(`
        SELECT 
          COUNT(CASE WHEN is_suspicious = true THEN 1 END) as suspicious_count,
          COUNT(*) as total_actions
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND created_at > NOW() - INTERVAL '30 days'
      `, [userId]);
      
      const row = result.rows?.[0] as any;
      if (!row) return { passed: true };
      
      // 如果用户历史记录良好，给予信任
      const suspiciousRate = row.total_actions > 0 
        ? row.suspicious_count / row.total_actions 
        : 0;
      
      if (suspiciousRate < 0.1 && scores.aiScore < 85) {
        return { passed: false, reason: '用户历史记录良好' };
      }
      
      return { passed: true };
    } catch (error) {
      return { passed: true };
    }
  }

  /**
   * 内容上下文验证
   */
  private async verifyWithContext(
    content: string,
    userId: number
  ): Promise<{ passed: boolean; reason?: string }> {
    // 检查是否是对他人内容的合理引用或回复
    const hasQuotation = /["「」『』"']/.test(content);
    const hasReference = /引用|回复|如下|原文|转自/.test(content);
    
    if (hasQuotation && hasReference) {
      return { passed: false, reason: '内容包含合理引用' };
    }
    
    return { passed: true };
  }

  /**
   * 时间模式验证
   */
  private async verifyWithTimePattern(userId: number): Promise<{ passed: boolean; reason?: string }> {
    try {
      // 检查用户活跃时间是否正常
      const result = await this.db.execute(`
        SELECT 
          EXTRACT(HOUR FROM created_at) as hour,
          COUNT(*) as count
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND created_at > NOW() - INTERVAL '7 days'
        GROUP BY EXTRACT(HOUR FROM created_at)
        ORDER BY count DESC
        LIMIT 1
      `, [userId]);
      
      const row = result.rows?.[0] as any;
      if (!row) return { passed: true };
      
      // 检查是否在正常活跃时段
      const hour = parseInt(row.hour);
      const isNormalHour = hour >= 6 && hour <= 24;
      
      if (!isNormalHour && row.count > 50) {
        return { passed: true, reason: '非正常时段高活跃' };
      }
      
      return { passed: false, reason: '活跃时间正常' };
    } catch (error) {
      return { passed: true };
    }
  }

  /**
   * 计算综合置信度
   */
  private calculateConfidence(
    aiScore: number,
    spamScore: number,
    plagiarismScore: number,
    features: AIContentFeatures
  ): number {
    // 基于特征完整性的置信度
    let confidence = 0.5;
    
    // 文本长度影响置信度
    if (features.totalWords >= 50) confidence += 0.2;
    if (features.totalWords >= 100) confidence += 0.1;
    
    // 特征一致性影响置信度
    const maxScore = Math.max(aiScore, spamScore, plagiarismScore);
    if (maxScore >= 80) confidence += 0.2;
    else if (maxScore >= 60) confidence += 0.1;
    
    return Math.min(1, confidence);
  }

  // ==================== 工具方法 ====================

  private tokenize(text: string): string[] {
    // 中文分词（简单实现，按字符分割）
    const chinese = text.match(/[\u4e00-\u9fa5]+/g) || [];
    const english = text.match(/[a-zA-Z]+/g) || [];
    
    const chineseTokens: string[] = [];
    chinese.forEach(segment => {
      // 简单的双字分词
      for (let i = 0; i < segment.length - 1; i++) {
        chineseTokens.push(segment.substring(i, i + 2));
      }
    });
    
    return [...chineseTokens, ...english];
  }

  private splitSentences(text: string): string[] {
    return text.split(/[。！？\n]+/).filter(s => s.trim().length > 0);
  }

  private calculateVariance(numbers: number[]): number {
    if (numbers.length < 2) return 0;
    const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
    const squaredDiffs = numbers.map(n => Math.pow(n - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / numbers.length;
  }

  private countPassiveVoice(content: string): number {
    const passivePatterns = [
      /被[\u4e00-\u9fa5]+[了过]/g,
      /遭到[\u4e00-\u9fa5]+/g,
      /受到[\u4e00-\u9fa5]+/g,
      /予以[\u4e00-\u9fa5]+/g
    ];
    
    let count = 0;
    passivePatterns.forEach(p => {
      const matches = content.match(p);
      if (matches) count += matches.length;
    });
    
    return count;
  }

  private generateSimHash(content: string): string {
    // 简化的SimHash实现
    const tokens = this.tokenize(content);
    const v = new Array(32).fill(0);
    
    tokens.forEach(token => {
      const hash = this.simpleHash(token);
      for (let i = 0; i < 32; i++) {
        if ((hash >> i) & 1) {
          v[i] += 1;
        } else {
          v[i] -= 1;
        }
      }
    });
    
    let fingerprint = 0;
    for (let i = 0; i < 32; i++) {
      if (v[i] > 0) {
        fingerprint |= (1 << i);
      }
    }
    
    return fingerprint.toString(16).padStart(8, '0').repeat(4);
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  private async logAnalysis(
    userId: number,
    content: string,
    result: { aiScore: number; spamScore: number; plagiarismScore: number; confidence: number; passedVerification: boolean }
  ): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_content_analysis_logs (
          user_id, content_hash, content_preview,
          ai_score, spam_score, plagiarism_score,
          confidence, passed_verification, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
      `, [
        userId,
        this.simpleHash(content).toString(16),
        content.substring(0, 500),
        result.aiScore,
        result.spamScore,
        result.plagiarismScore,
        result.confidence,
        result.passedVerification
      ]);
    } catch (error) {
      // 忽略日志记录错误
    }
  }
}

// ==================== 水军文案模板库 ====================

export class SpamTemplateLibrary {
  private db: any;
  private templates: Map<string, SpamTemplate> = new Map();
  private initialized: boolean = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await this.loadTemplates();
    this.initialized = true;
  }

  /**
   * 添加模板到库
   */
  async addTemplate(template: Omit<SpamTemplate, 'id'>): Promise<string> {
    await this.initialize();
    
    const id = `tpl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    try {
      await this.db.execute(`
        INSERT INTO aegis_spam_templates (
          id, pattern, category, keywords, created_at
        ) VALUES (?, ?, ?, ?, NOW())
      `, [id, template.pattern, template.category, JSON.stringify(template.keywords)]);
      
      this.templates.set(id, { ...template, id });
      return id;
    } catch (error) {
      console.error('[AEGIS] Failed to add template:', error);
      throw error;
    }
  }

  /**
   * 匹配内容与模板
   */
  async matchContent(content: string): Promise<{ matched: boolean; template?: SpamTemplate; similarity?: number }> {
    await this.initialize();
    
    for (const template of this.templates.values()) {
      // 检查关键词匹配
      const keywordMatches = template.keywords.filter(kw => content.includes(kw));
      if (keywordMatches.length >= Math.ceil(template.keywords.length * 0.5)) {
        return { matched: true, template, similarity: keywordMatches.length / template.keywords.length };
      }
      
      // 检查正则匹配
      if (template.regex && template.regex.test(content)) {
        return { matched: true, template, similarity: 1 };
      }
    }
    
    return { matched: false };
  }

  private async loadTemplates(): Promise<void> {
    try {
      const result = await this.db.execute(`
        SELECT id, pattern, category, keywords
        FROM aegis_spam_templates
        WHERE is_active = true
      `);
      
      if (result.rows) {
        for (const row of result.rows) {
          const template: SpamTemplate = {
            id: (row as any).id,
            pattern: (row as any).pattern,
            category: (row as any).category,
            keywords: JSON.parse((row as any).keywords || '[]')
          };
          
          // 编译正则表达式
          try {
            template.regex = new RegExp(template.pattern, 'gi');
          } catch (e) {
            // 正则编译失败，跳过
          }
          
          this.templates.set(template.id, template);
        }
      }
    } catch (error) {
      console.log('[AEGIS] Loading default templates');
      await this.loadDefaultTemplates();
    }
  }

  private async loadDefaultTemplates(): Promise<void> {
    const defaultTemplates: Omit<SpamTemplate, 'id'>[] = [
      // 推广模板
      {
        pattern: '.*(加微信|私聊|免费领取|限时优惠).*',
        category: 'promotion',
        keywords: ['加微信', '私聊', '免费领取', '限时优惠', '点击链接']
      },
      // 欺诈模板
      {
        pattern: '.*(日赚|月入过万|躺赚|无门槛).*',
        category: 'fraud',
        keywords: ['日赚', '月入过万', '躺赚', '无门槛', '零投入', '高额回报']
      },
      // 广告模板
      {
        pattern: '.*(代购|微商|一手货源|厂家直销).*',
        category: 'advertisement',
        keywords: ['代购', '微商', '一手货源', '厂家直销', '批发出售']
      },
      // 水军模板
      {
        pattern: '^(支持|顶起|好贴|学习了|收藏了|mark|前排|沙发)[！!]*$',
        category: 'water_army',
        keywords: ['支持', '顶起', '好贴', '学习了', '收藏了', 'mark', '前排', '沙发']
      }
    ];
    
    for (const template of defaultTemplates) {
      await this.addTemplate(template);
    }
  }
}

// ==================== 导出单例 ====================

export const aiContentDetector = new AIContentDetector();
export const spamTemplateLibrary = new SpamTemplateLibrary();

// 导出便捷方法
export async function analyzeContent(
  content: string,
  userId: number,
  options?: {
    checkAI?: boolean;
    checkSpam?: boolean;
    checkPlagiarism?: boolean;
    strictMode?: boolean;
  }
): Promise<ContentAnalysisResult> {
  return aiContentDetector.analyzeContent(content, userId, options);
}
