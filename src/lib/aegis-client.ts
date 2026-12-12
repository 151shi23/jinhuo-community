/**
 * AEGIS 反作弊系统 - 前端客户端（增强版）
 * 用于在前端调用 AEGIS API 接口
 * 
 * 主要功能：
 * 1. 风险评估获取
 * 2. 行为上报
 * 3. 操作检查
 * 4. 设备指纹生成
 * 5. 内容预检
 */

// 风险等级类型
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

// 风险评估结果
export interface RiskAssessment {
  score: number;
  level: RiskLevel;
  dimensions: {
    account: number;
    behavior: number;
    device: number;
    content: number;
  };
  factors: RiskFactor[];
  suggestions: ImprovementSuggestion[];
  lastUpdate: string;
}

// 风险因素
export interface RiskFactor {
  code: string;
  name: string;
  description: string;
  impact: number;
  severity: 'info' | 'warning' | 'danger';
}

// 改善建议
export interface ImprovementSuggestion {
  id: string;
  title: string;
  description: string;
  impact: string;
  priority: 'high' | 'medium' | 'low';
  category: 'account' | 'behavior' | 'content' | 'security';
}

// 风险事件
export interface RiskEvent {
  id: number;
  eventType: string;
  eventLevel: string;
  eventSource: string;
  title: string;
  description: string | null;
  evidence: any;
  relatedType: string | null;
  relatedId: number | null;
  scoreImpact: number;
  status: string;
  createdAt: string;
}

// 行为上报选项
export interface BehaviorReportOptions {
  actionType: string;
  actionDetail?: any;
  deviceFingerprint?: string;
  isSuspicious?: boolean;
  riskFactors?: string[];
}

// 操作检查选项
export interface OperationCheckOptions {
  operationType: string;
  targetId?: number;
  targetType?: string;
  deviceFingerprint?: string;
  content?: string;
  additionalData?: any;
}

// 内容检测结果
export interface ContentCheckResult {
  allowed: boolean;
  reason?: string;
  spamDetected: boolean;
  riskLevel: RiskLevel;
}

/**
 * AEGIS 客户端类
 */
export class AegisClient {
  private baseUrl: string;
  private deviceFingerprint: string | null = null;
  private userId: number | null = null;

  constructor(baseUrl: string = '') {
    this.baseUrl = baseUrl;
    // 初始化时生成设备指纹
    if (typeof window !== 'undefined') {
      this.deviceFingerprint = this.generateDeviceFingerprint();
    }
  }

  /**
   * 设置当前用户ID
   */
  setUserId(userId: number) {
    this.userId = userId;
  }

  /**
   * 获取当前用户ID
   */
  getUserId(): number | null {
    return this.userId;
  }

  /**
   * 获取设备指纹
   */
  getDeviceFingerprint(): string | null {
    return this.deviceFingerprint;
  }

  /**
   * 获取用户风险评估
   */
  async getRiskAssessment(userId: number): Promise<RiskAssessment> {
    const headers = this.getAuthHeaders();
    
    const response = await fetch(`${this.baseUrl}/api/aegis/risk?userId=${userId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: '请求失败' }));
      throw new Error(errorData.error || `获取风险评估失败: ${response.statusText}`);
    }

    const data = await response.json();
    
    // 检查返回数据是否有效
    if (!data.success) {
      throw new Error(data.error || '获取风险评估失败');
    }
    
    return data.data;
  }

  /**
   * 上报用户行为
   */
  async reportBehavior(userId: number, options: BehaviorReportOptions): Promise<{ success: boolean }> {
    const headers = this.getAuthHeaders();
    
    const response = await fetch(`${this.baseUrl}/api/aegis/behavior`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({
        userId,
        deviceFingerprint: this.deviceFingerprint,
        ...options,
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || `行为上报失败: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * 检查操作是否允许
   */
  async checkOperation(userId: number, options: OperationCheckOptions): Promise<{
    allowed: boolean;
    reason?: string;
    riskLevel?: RiskLevel;
    suggestions?: string[];
  }> {
    const headers = this.getAuthHeaders();
    
    const response = await fetch(`${this.baseUrl}/api/aegis/check`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({
        userId,
        deviceFingerprint: this.deviceFingerprint,
        ...options,
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      return {
        allowed: response.status === 429 ? false : true,
        reason: data.error || '检查失败',
        riskLevel: 'medium'
      };
    }

    return response.json();
  }

  /**
   * 获取用户风险事件列表
   */
  async getRiskEvents(userId: number, options?: {
    limit?: number;
    offset?: number;
    eventLevel?: string;
  }): Promise<{ events: RiskEvent[]; total: number }> {
    const headers = this.getAuthHeaders();
    
    const params = new URLSearchParams();
    params.append('userId', String(userId));
    if (options?.limit) params.append('limit', String(options.limit));
    if (options?.offset) params.append('offset', String(options.offset));
    if (options?.eventLevel) params.append('eventLevel', options.eventLevel);

    const response = await fetch(`${this.baseUrl}/api/aegis/events?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: '请求失败' }));
      throw new Error(errorData.error || `获取风险事件失败: ${response.statusText}`);
    }

    const data = await response.json();
    
    // 检查返回数据是否有效
    if (!data.success) {
      throw new Error(data.error || '获取风险事件失败');
    }
    
    return data.data || { events: [], total: 0 };
  }

  /**
   * 客户端内容预检（本地快速检测）
   */
  checkContentLocal(content: string): ContentCheckResult {
    if (!content || content.trim().length === 0) {
      return {
        allowed: false,
        reason: '内容不能为空',
        spamDetected: true,
        riskLevel: 'low'
      };
    }

    const trimmed = content.trim();

    // 1. 检测纯表情/符号
    const emojiPattern = /^[\p{Emoji}\s\p{P}]+$/u;
    if (emojiPattern.test(trimmed)) {
      return {
        allowed: true,
        reason: '内容主要为表情符号',
        spamDetected: true,
        riskLevel: 'low'
      };
    }

    // 2. 检测纯重复字符
    const repeatPattern = /^(.)\1{4,}$/;
    if (repeatPattern.test(trimmed)) {
      return {
        allowed: false,
        reason: '请勿发布纯重复字符',
        spamDetected: true,
        riskLevel: 'medium'
      };
    }

    // 3. 检测有效内容过短
    const meaningfulChars = trimmed.replace(/[\s\p{P}]/gu, '');
    if (meaningfulChars.length < 2) {
      return {
        allowed: true,
        reason: '内容过短',
        spamDetected: true,
        riskLevel: 'low'
      };
    }

    // 4. 检测常见垃圾话
    const spamPatterns = [
      /^(好|顶|赞|支持|沙发|前排|路过|打卡|签到|水)+$/,
      /^(test|测试|asdf|qwer)+$/i,
      /^(.)\1*$/,
    ];
    
    for (const pattern of spamPatterns) {
      if (pattern.test(trimmed)) {
        return {
          allowed: true,
          reason: '疑似无意义内容',
          spamDetected: true,
          riskLevel: 'low'
        };
      }
    }

    // 5. 检测广告关键词
    const adKeywords = ['加微信', '加QQ', '私聊', '代练', '代打', '刷钻', '外挂', 
      '代充', '便宜卖', '出售账号', '买号', '卖号'];
    const hasAdKeyword = adKeywords.some(kw => trimmed.includes(kw));
    if (hasAdKeyword) {
      return {
        allowed: false,
        reason: '内容包含广告关键词',
        spamDetected: true,
        riskLevel: 'high'
      };
    }

    return {
      allowed: true,
      spamDetected: false,
      riskLevel: 'low'
    };
  }

  /**
   * 获取认证头
   */
  private getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    
    if (this.userId) {
      headers['Authorization'] = `Bearer ${this.userId}`;
    }
    
    // 从cookie获取用户信息
    if (typeof document !== 'undefined') {
      const userIdMatch = document.cookie.match(/user_id=([^;]+)/);
      if (userIdMatch && !this.userId) {
        headers['Authorization'] = `Bearer ${userIdMatch[1]}`;
      }
    }
    
    return headers;
  }

  /**
   * 生成设备指纹
   */
  generateDeviceFingerprint(): string {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return 'server-side';
    }

    const components: string[] = [];

    // 1. 浏览器基础信息
    components.push(navigator.userAgent);
    components.push(navigator.language);
    components.push(String(navigator.hardwareConcurrency || 0));
    components.push(String(navigator.maxTouchPoints || 0));
    
    // 2. 屏幕信息
    if (screen) {
      components.push(String(screen.width));
      components.push(String(screen.height));
      components.push(String(screen.colorDepth));
      components.push(String(screen.pixelDepth || 0));
    }

    // 3. 时区
    components.push(String(new Date().getTimezoneOffset()));

    // 4. Canvas 指纹
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = 200;
        canvas.height = 50;
        ctx.textBaseline = 'top';
        ctx.font = '14px Arial';
        ctx.fillStyle = '#f60';
        ctx.fillRect(125, 1, 62, 20);
        ctx.fillStyle = '#069';
        ctx.fillText('AEGIS-Fingerprint', 2, 2);
        // 只取部分数据避免过长
        const dataUrl = canvas.toDataURL();
        components.push(dataUrl.substring(dataUrl.length - 100));
      }
    } catch (e) {
      components.push('canvas-error');
    }

    // 5. WebGL 指纹
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl') as WebGLRenderingContext;
      if (gl) {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          components.push(String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL)));
          components.push(String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)));
        }
      }
    } catch (e) {
      components.push('webgl-error');
    }

    // 6. 存储能力检测
    try {
      localStorage.setItem('aegis_test', '1');
      localStorage.removeItem('aegis_test');
      components.push('ls-yes');
    } catch (e) {
      components.push('ls-no');
    }

    try {
      sessionStorage.setItem('aegis_test', '1');
      sessionStorage.removeItem('aegis_test');
      components.push('ss-yes');
    } catch (e) {
      components.push('ss-no');
    }

    // 生成最终指纹（使用简单哈希）
    const fingerprint = components.join('|');
    return this.simpleHash(fingerprint);
  }

  /**
   * 简单哈希函数（用于指纹生成）
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  /**
   * 获取风险等级的颜色
   */
  getRiskLevelColor(level: RiskLevel): string {
    switch (level) {
      case 'low':
        return 'text-green-600 bg-green-100';
      case 'medium':
        return 'text-yellow-600 bg-yellow-100';
      case 'high':
        return 'text-orange-600 bg-orange-100';
      case 'critical':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  }

  /**
   * 获取风险等级的中文名称
   */
  getRiskLevelName(level: RiskLevel): string {
    switch (level) {
      case 'low':
        return '低风险';
      case 'medium':
        return '中等风险';
      case 'high':
        return '高风险';
      case 'critical':
        return '极高风险';
      default:
        return '未知';
    }
  }

  /**
   * 获取优先级的中文名称
   */
  getPriorityName(priority: 'high' | 'medium' | 'low'): string {
    switch (priority) {
      case 'high':
        return '高优先级';
      case 'medium':
        return '中优先级';
      case 'low':
        return '低优先级';
      default:
        return '未知';
    }
  }

  /**
   * 获取优先级的颜色
   */
  getPriorityColor(priority: 'high' | 'medium' | 'low'): string {
    switch (priority) {
      case 'high':
        return 'text-red-600 bg-red-50';
      case 'medium':
        return 'text-yellow-600 bg-yellow-50';
      case 'low':
        return 'text-green-600 bg-green-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  }
}

// 创建默认实例
export const aegisClient = new AegisClient();
