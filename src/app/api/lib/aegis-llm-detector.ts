/**
 * AEGIS LLM内容检测服务
 * 真正调用AI模型进行内容安全检测
 * 
 * 核心能力：
 * 1. AI生成内容检测 - 使用LLM识别AI生成的文本
 * 2. 垃圾内容检测 - 识别垃圾帖、广告、水军内容
 * 3. 违规内容检测 - 识别敏感、违规内容
 * 4. 风险评估 - 综合评估内容风险等级
 */

import { LLMClient, Config } from 'coze-coding-dev-sdk';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables } from './aegis-schema';

// ==================== 类型定义 ====================

export interface ContentDetectionResult {
  isSafe: boolean;
  riskLevel: 'safe' | 'low' | 'medium' | 'high' | 'critical';
  riskScore: number;
  
  // 检测结果详情
  detections: {
    aiGenerated: {
      detected: boolean;
      confidence: number;
      reason?: string;
    };
    spam: {
      detected: boolean;
      confidence: number;
      type?: 'advertisement' | 'promotion' | 'water_army' | 'nonsense';
      reason?: string;
    };
    violation: {
      detected: boolean;
      confidence: number;
      type?: 'sensitive' | 'illegal' | 'harassment' | 'fraud';
      reason?: string;
    };
  };
  
  // 处理建议
  action: 'allow' | 'monitor' | 'review' | 'block';
  reason: string;
  
  // 元数据
  processingTime: number;
  model: string;
}

// ==================== LLM检测器 ====================

export class AegisLLMDetector {
  private llmClient: LLMClient;
  private db: any;
  private initialized: boolean = false;
  
  // 系统提示词
  private readonly DETECTION_SYSTEM_PROMPT = `你是一个专业的论坛内容安全检测AI助手。你的任务是分析用户发布的内容，判断是否存在以下风险：

1. **AI生成内容**: 内容是否由AI工具（如ChatGPT、Claude等）生成
2. **垃圾内容**: 包括广告、推广、水军贴、无意义内容
3. **违规内容**: 包括敏感话题、违法违规、骚扰、欺诈等

请以JSON格式返回检测结果，格式如下：
{
  "aiGenerated": {
    "detected": true/false,
    "confidence": 0.0-1.0,
    "reason": "判断理由"
  },
  "spam": {
    "detected": true/false,
    "confidence": 0.0-1.0,
    "type": "advertisement/promotion/water_army/nonsense/null",
    "reason": "判断理由"
  },
  "violation": {
    "detected": true/false,
    "confidence": 0.0-1.0,
    "type": "sensitive/illegal/harassment/fraud/null",
    "reason": "判断理由"
  },
  "overallRisk": "safe/low/medium/high/critical",
  "action": "allow/monitor/review/block",
  "summary": "综合判断总结"
}

判断标准：
- AI生成: 检查文本是否有AI典型的写作模式、过度正式、缺乏个人风格等特征
- 垃圾内容: 检查是否包含广告链接、推广信息、重复模板内容、无实际意义等
- 违规内容: 检查是否包含敏感词汇、违法违规内容、人身攻击、欺诈信息等

风险评估：
- safe: 正常内容，无风险
- low: 轻微可疑，允许发布但记录
- medium: 中度风险，建议人工审核
- high: 高风险，建议拦截或重点审核
- critical: 严重违规，必须拦截

请务必客观、准确地分析，不要误判正常内容。`;

  constructor() {
    const config = new Config();
    this.llmClient = new LLMClient(config);
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    this.initialized = true;
  }

  /**
   * 检测内容安全性
   */
  async detectContent(
    content: string,
    options?: {
      title?: string;
      userId?: number;
      checkAI?: boolean;
      checkSpam?: boolean;
      checkViolation?: boolean;
    }
  ): Promise<ContentDetectionResult> {
    const startTime = Date.now();
    await this.initialize();
    
    const opts = {
      checkAI: true,
      checkSpam: true,
      checkViolation: true,
      ...options
    };

    // 构建检测提示
    const userPrompt = this.buildDetectionPrompt(content, options?.title, opts);

    try {
      // 调用LLM进行检测 - 使用正确的SDK调用方式
      const messages = [
        { role: 'system' as const, content: this.DETECTION_SYSTEM_PROMPT },
        { role: 'user' as const, content: userPrompt }
      ];
      
      const response = await this.llmClient.invoke(messages, {
        temperature: 0.3
      });

      // 解析结果
      const result = this.parseDetectionResult(response.content, startTime);
      
      // 记录检测结果
      await this.logDetection(content, result, options?.userId);
      
      return result;
    } catch (error) {
      console.error('[AEGIS LLM Detector] Detection failed:', error);
      
      // 失败时返回保守结果（允许但记录）
      return {
        isSafe: true,
        riskLevel: 'low',
        riskScore: 10,
        detections: {
          aiGenerated: { detected: false, confidence: 0 },
          spam: { detected: false, confidence: 0 },
          violation: { detected: false, confidence: 0 }
        },
        action: 'monitor',
        reason: '检测服务暂时不可用，已放行并记录',
        processingTime: Date.now() - startTime,
        model: 'fallback'
      };
    }
  }

  /**
   * 构建检测提示
   */
  private buildDetectionPrompt(
    content: string,
    title?: string,
    options?: { checkAI?: boolean; checkSpam?: boolean; checkViolation?: boolean }
  ): string {
    let prompt = '请分析以下论坛内容：\n\n';
    
    if (title) {
      prompt += `标题：${title}\n`;
    }
    
    prompt += `内容：\n${content}\n\n`;
    
    prompt += '请进行内容安全检测，返回JSON格式的检测结果。';
    
    if (options) {
      prompt += '\n检测项目：';
      if (options.checkAI) prompt += ' AI生成检测';
      if (options.checkSpam) prompt += ' 垃圾内容检测';
      if (options.checkViolation) prompt += ' 违规内容检测';
    }
    
    return prompt;
  }

  /**
   * 解析检测结果
   */
  private parseDetectionResult(llmResponse: string, startTime: number): ContentDetectionResult {
    try {
      // 提取JSON部分
      const jsonMatch = llmResponse.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }
      
      const parsed = JSON.parse(jsonMatch[0]);
      
      // 构建标准结果
      const riskLevel = parsed.overallRisk || 'safe';
      const action = parsed.action || 'allow';
      
      // 计算风险分数
      const riskScore = this.calculateRiskScore(parsed);
      
      return {
        isSafe: action !== 'block',
        riskLevel,
        riskScore,
        detections: {
          aiGenerated: {
            detected: parsed.aiGenerated?.detected || false,
            confidence: parsed.aiGenerated?.confidence || 0,
            reason: parsed.aiGenerated?.reason
          },
          spam: {
            detected: parsed.spam?.detected || false,
            confidence: parsed.spam?.confidence || 0,
            type: parsed.spam?.type,
            reason: parsed.spam?.reason
          },
          violation: {
            detected: parsed.violation?.detected || false,
            confidence: parsed.violation?.confidence || 0,
            type: parsed.violation?.type,
            reason: parsed.violation?.reason
          }
        },
        action,
        reason: parsed.summary || '内容安全检测完成',
        processingTime: Date.now() - startTime,
        model: 'doubao-seed-1-6-flash-250615'
      };
    } catch (error) {
      console.error('[AEGIS LLM Detector] Parse error:', error);
      
      // 解析失败，返回保守结果
      return {
        isSafe: true,
        riskLevel: 'low',
        riskScore: 15,
        detections: {
          aiGenerated: { detected: false, confidence: 0 },
          spam: { detected: false, confidence: 0 },
          violation: { detected: false, confidence: 0 }
        },
        action: 'monitor',
        reason: '检测结果解析异常，已放行',
        processingTime: Date.now() - startTime,
        model: 'doubao-seed-1-6-flash-250615'
      };
    }
  }

  /**
   * 计算风险分数
   */
  private calculateRiskScore(parsed: any): number {
    let score = 0;
    
    // AI生成内容
    if (parsed.aiGenerated?.detected) {
      score += Math.round(parsed.aiGenerated.confidence * 15);
    }
    
    // 垃圾内容
    if (parsed.spam?.detected) {
      score += Math.round(parsed.spam.confidence * 25);
    }
    
    // 违规内容
    if (parsed.violation?.detected) {
      score += Math.round(parsed.violation.confidence * 40);
    }
    
    return Math.min(100, score);
  }

  /**
   * 记录检测结果
   */
  private async logDetection(
    content: string,
    result: ContentDetectionResult,
    userId?: number
  ): Promise<void> {
    try {
      // 截取内容前200字符用于记录
      const contentPreview = content.substring(0, 200);
      
      await this.db.execute(`
        INSERT INTO aegis_content_detections 
        (user_id, content_preview, risk_level, risk_score, detection_result, created_at)
        VALUES (
          ${userId || 'NULL'},
          '${contentPreview.replace(/'/g, "''")}',
          '${result.riskLevel}',
          ${result.riskScore},
          '${JSON.stringify(result.detections).replace(/'/g, "''")}',
          NOW()
        )
      `);
    } catch (error) {
      // 记录失败不影响主流程
      console.error('[AEGIS] Log detection failed:', error);
    }
  }

  /**
   * 批量检测（用于定时任务）
   */
  async batchDetect(
    contents: Array<{ id: number; content: string; title?: string; userId?: number }>
  ): Promise<Map<number, ContentDetectionResult>> {
    const results = new Map<number, ContentDetectionResult>();
    
    for (const item of contents) {
      try {
        const result = await this.detectContent(item.content, {
          title: item.title,
          userId: item.userId
        });
        results.set(item.id, result);
        
        // 避免请求过于频繁
        await new Promise(resolve => setTimeout(resolve, 200));
      } catch (error) {
        console.error(`[AEGIS] Batch detection failed for item ${item.id}:`, error);
      }
    }
    
    return results;
  }
}

// 导出单例
export const aegisLLMDetector = new AegisLLMDetector();

/**
 * 便捷函数：检测内容
 */
export async function detectContent(
  content: string,
  options?: {
    title?: string;
    userId?: number;
    checkAI?: boolean;
    checkSpam?: boolean;
    checkViolation?: boolean;
  }
): Promise<ContentDetectionResult> {
  return aegisLLMDetector.detectContent(content, options);
}
