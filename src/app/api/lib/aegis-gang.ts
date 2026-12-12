/**
 * AEGIS 团伙识别模块
 * Gang/Collaborative Cheating Detection Module
 * 
 * 核心能力：
 * 1. 协同作弊检测 - 识别多用户协同操作（互点赞、互评论、刷分）
 * 2. 社交图谱分析 - 构建用户关系网络，发现异常聚集
 * 3. 团伙发现算法 - 基于图算法识别作弊团伙
 * 4. 行为同步检测 - 检测短时间内高度同步的行为
 * 
 * 检测原理：
 * - 图论算法（连通分量、社区发现）
 * - 时序分析（行为时间窗口）
 * - 行为模式匹配（交互模式）
 * - 多级交叉验证
 */

import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables } from './aegis-schema';

// ==================== 类型定义 ====================

export interface GangDetectionResult {
  detected: boolean;
  gangId?: string;
  gangType: GangType;
  confidence: number;
  members: GangMember[];
  evidence: GangEvidence[];
  networkMetrics: NetworkMetrics;
  verificationLevel: number;
  passedVerification: boolean;
}

export type GangType = 
  | 'mutual_like'      // 互点赞团伙
  | 'mutual_comment'   // 互评论团伙
  | 'boost_post'       // 帖子刷量团伙
  | 'coordinate_attack' // 协同攻击团伙
  | 'fraud_ring'       // 诈骗团伙
  | 'water_army';      // 水军团伙

export interface GangMember {
  userId: number;
  role: 'leader' | 'core' | 'peripheral' | 'suspected';
  joinTime?: Date;
  activityScore: number;
  suspicionScore: number;
  interactions: number; // 与其他成员的交互次数
}

export interface GangEvidence {
  type: 'interaction' | 'timing' | 'content' | 'device' | 'network';
  description: string;
  timestamp: Date;
  severity: number;
  details: Record<string, any>;
}

export interface NetworkMetrics {
  density: number;           // 网络密度
  clusteringCoeff: number;   // 聚类系数
  avgPathLength: number;     // 平均路径长度
  modularity: number;        // 模块度
  connectedComponents: number; // 连通分量数
  maxComponentSize: number;  // 最大连通分量大小
}

export interface InteractionEdge {
  sourceId: number;
  targetId: number;
  interactionType: 'like' | 'comment' | 'follow' | 'message' | 'reward';
  count: number;
  firstInteraction: Date;
  lastInteraction: Date;
  weight: number;
}

export interface TimeWindow {
  start: Date;
  end: Date;
  events: number;
  userIds: Set<number>;
}

// ==================== 团伙检测器 ====================

export class GangDetector {
  private db: any;
  private initialized: boolean = false;
  
  // 检测阈值配置
  private thresholds = {
    minGangSize: 3,              // 最小团伙规模
    minInteractionCount: 5,       // 最小交互次数
    minDensity: 0.3,              // 最小网络密度
    maxTimeWindowMinutes: 30,     // 最大时间窗口（分钟）
    syncThreshold: 0.7,           // 同步行为阈值
    confidenceThreshold: 0.85     // 置信度阈值
  };

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    this.initialized = true;
  }

  /**
   * 核心方法：检测用户是否属于某个团伙
   */
  async detectGang(
    userId: number,
    action?: 'like' | 'comment' | 'follow' | 'message' | 'reward',
    targetUserId?: number
  ): Promise<GangDetectionResult> {
    await this.initialize();
    
    // 1. 构建用户交互网络
    const network = await this.buildInteractionNetwork(userId);
    
    // 2. 分析网络特征
    const metrics = this.calculateNetworkMetrics(network);
    
    // 3. 检测团伙类型
    const gangType = await this.classifyGangType(userId, network, metrics);
    
    // 4. 如果有交互对象，进行双向分析
    let members: GangMember[] = [];
    let evidence: GangEvidence[] = [];
    
    if (targetUserId) {
      const bidirectional = await this.analyzeBidirectionalInteraction(userId, targetUserId, action);
      members = bidirectional.members;
      evidence = bidirectional.evidence;
    } else {
      // 从网络中识别团伙成员
      const gangMembers = await this.identifyGangMembers(userId, network, metrics);
      members = gangMembers.members;
      evidence = gangMembers.evidence;
    }
    
    // 5. 计算置信度
    const confidence = this.calculateConfidence(metrics, members, evidence);
    
    // 6. 多级验证
    const verification = await this.multiLevelVerification(
      userId,
      gangType,
      members,
      evidence,
      confidence
    );
    
    // 7. 判定是否为团伙
    const detected = verification.passed && 
                     confidence >= this.thresholds.confidenceThreshold &&
                     members.length >= this.thresholds.minGangSize;
    
    // 8. 记录检测结果
    if (detected) {
      await this.recordGangDetection(userId, gangType, members, evidence, confidence);
    }
    
    return {
      detected,
      gangId: detected ? `gang_${gangType}_${Date.now()}` : undefined,
      gangType,
      confidence: verification.finalConfidence,
      members,
      evidence,
      networkMetrics: metrics,
      verificationLevel: verification.level,
      passedVerification: verification.passed
    };
  }

  /**
   * 构建用户交互网络
   */
  private async buildInteractionNetwork(userId: number): Promise<Map<number, InteractionEdge[]>> {
    const network = new Map<number, InteractionEdge[]>();
    
    try {
      // 获取用户的所有交互
      const interactions = await this.db.execute(`
        SELECT 
          user_id as source_id,
          target_user_id as target_id,
          action_type,
          COUNT(*) as count,
          MIN(created_at) as first_interaction,
          MAX(created_at) as last_interaction
        FROM aegis_behavior_logs
        WHERE (user_id = ? OR target_user_id = ?)
        AND created_at > NOW() - INTERVAL '30 days'
        AND action_type IN ('like', 'comment', 'follow', 'message', 'reward')
        GROUP BY user_id, target_user_id, action_type
      `, [userId, userId]);
      
      if (interactions.rows) {
        for (const row of interactions.rows) {
          const sourceId = (row as any).source_id;
          const targetId = (row as any).target_id;
          
          const edge: InteractionEdge = {
            sourceId,
            targetId,
            interactionType: (row as any).action_type,
            count: parseInt((row as any).count),
            firstInteraction: (row as any).first_interaction,
            lastInteraction: (row as any).last_interaction,
            weight: this.calculateEdgeWeight(row as any)
          };
          
          if (!network.has(sourceId)) {
            network.set(sourceId, []);
          }
          network.get(sourceId)!.push(edge);
        }
      }
    } catch (error) {
      console.log('[AEGIS] Network build error:', error);
    }
    
    return network;
  }

  /**
   * 计算网络度量
   */
  private calculateNetworkMetrics(network: Map<number, InteractionEdge[]>): NetworkMetrics {
    const nodes = new Set<number>();
    let totalEdges = 0;
    let totalWeight = 0;
    
    // 收集所有节点
    network.forEach((edges, sourceId) => {
      nodes.add(sourceId);
      edges.forEach(edge => {
        nodes.add(edge.targetId);
        totalEdges++;
        totalWeight += edge.weight;
      });
    });
    
    const nodeCount = nodes.size;
    
    // 计算网络密度
    const maxPossibleEdges = nodeCount * (nodeCount - 1);
    const density = maxPossibleEdges > 0 ? totalEdges / maxPossibleEdges : 0;
    
    // 计算聚类系数（简化版）
    const clusteringCoeff = this.calculateClusteringCoefficient(network, nodes);
    
    // 计算平均路径长度（简化版）
    const avgPathLength = this.calculateAvgPathLength(network, nodes);
    
    return {
      density,
      clusteringCoeff,
      avgPathLength,
      modularity: this.calculateModularity(network, nodes),
      connectedComponents: this.countConnectedComponents(network, nodes),
      maxComponentSize: this.getMaxComponentSize(network, nodes)
    };
  }

  /**
   * 分类团伙类型
   */
  private async classifyGangType(
    userId: number,
    network: Map<number, InteractionEdge[]>,
    metrics: NetworkMetrics
  ): Promise<GangType> {
    // 分析交互模式
    const interactionCounts = {
      like: 0,
      comment: 0,
      follow: 0,
      message: 0,
      reward: 0
    };
    
    network.forEach(edges => {
      edges.forEach(edge => {
        interactionCounts[edge.interactionType] += edge.count;
      });
    });
    
    // 根据交互模式判断团伙类型
    const dominantType = Object.entries(interactionCounts)
      .sort((a, b) => b[1] - a[1])[0][0] as keyof typeof interactionCounts;
    
    // 检查是否为协同攻击
    const isAttackPattern = await this.checkAttackPattern(userId, network);
    if (isAttackPattern) return 'coordinate_attack';
    
    // 检查是否为诈骗团伙
    const isFraudPattern = await this.checkFraudPattern(userId, network);
    if (isFraudPattern) return 'fraud_ring';
    
    // 根据主导交互类型判断
    switch (dominantType) {
      case 'like':
        return 'mutual_like';
      case 'comment':
        return 'mutual_comment';
      case 'reward':
        return 'boost_post';
      default:
        return 'water_army';
    }
  }

  /**
   * 分析双向交互
   */
  private async analyzeBidirectionalInteraction(
    userId: number,
    targetUserId: number,
    action?: 'like' | 'comment' | 'follow' | 'message' | 'reward'
  ): Promise<{ members: GangMember[]; evidence: GangEvidence[] }> {
    const members: GangMember[] = [];
    const evidence: GangEvidence[] = [];
    
    try {
      // 检查双向交互
      const result = await this.db.execute(`
        SELECT 
          user_id,
          target_user_id,
          action_type,
          COUNT(*) as count,
          MIN(created_at) as first_time,
          MAX(created_at) as last_time
        FROM aegis_behavior_logs
        WHERE ((user_id = ? AND target_user_id = ?) 
           OR (user_id = ? AND target_user_id = ?))
        AND created_at > NOW() - INTERVAL '30 days'
        GROUP BY user_id, target_user_id, action_type
      `, [userId, targetUserId, targetUserId, userId]);
      
      const interactions = result.rows || [];
      
      // 检查互点赞/互评论模式
      const userActions = new Map<string, number>();
      const targetActions = new Map<string, number>();
      
      interactions.forEach((row: any) => {
        if (row.user_id === userId) {
          userActions.set(row.action_type, parseInt(row.count));
        } else {
          targetActions.set(row.action_type, parseInt(row.count));
        }
      });
      
      // 检测互操作
      const actionTypes = ['like', 'comment', 'follow', 'reward'];
      for (const type of actionTypes) {
        const userCount = userActions.get(type) || 0;
        const targetCount = targetActions.get(type) || 0;
        
        if (userCount >= 3 && targetCount >= 3) {
          evidence.push({
            type: 'interaction',
            description: `互${this.getActionName(type)}：用户${userId} ${userCount}次，用户${targetUserId} ${targetCount}次`,
            timestamp: new Date(),
            severity: Math.min(1, (userCount + targetCount) / 20),
            details: { userCount, targetCount, actionType: type }
          });
        }
      }
      
      // 添加成员信息
      members.push({
        userId,
        role: 'core',
        activityScore: this.calculateActivityScore(userId, interactions),
        suspicionScore: evidence.length > 0 ? 0.8 : 0.3,
        interactions: interactions.length
      });
      
      members.push({
        userId: targetUserId,
        role: 'core',
        activityScore: this.calculateActivityScore(targetUserId, interactions),
        suspicionScore: evidence.length > 0 ? 0.8 : 0.3,
        interactions: interactions.length
      });
      
    } catch (error) {
      console.log('[AEGIS] Bidirectional analysis error:', error);
    }
    
    return { members, evidence };
  }

  /**
   * 识别团伙成员
   */
  private async identifyGangMembers(
    userId: number,
    network: Map<number, InteractionEdge[]>,
    metrics: NetworkMetrics
  ): Promise<{ members: GangMember[]; evidence: GangEvidence[] }> {
    const members: GangMember[] = [];
    const evidence: GangEvidence[] = [];
    
    // 如果网络密度高，可能存在团伙
    if (metrics.density >= this.thresholds.minDensity) {
      // 使用连通分量分析找出团伙成员
      const components = this.findConnectedComponents(network);
      
      for (const component of components) {
        if (component.size >= this.thresholds.minGangSize) {
          // 检查是否包含当前用户
          if (component.has(userId)) {
            evidence.push({
              type: 'timing',
              description: `发现${component.size}人紧密连接的交互网络`,
              timestamp: new Date(),
              severity: 0.7,
              details: { memberCount: component.size, density: metrics.density }
            });
            
            // 分析每个成员
            for (const memberId of component) {
              const role = this.determineMemberRole(memberId, network);
              members.push({
                userId: memberId,
                role,
                activityScore: await this.getUserActivityScore(memberId),
                suspicionScore: role === 'leader' ? 0.9 : role === 'core' ? 0.7 : 0.5,
                interactions: this.getMemberInteractionCount(memberId, network)
              });
            }
          }
        }
      }
    }
    
    return { members, evidence };
  }

  /**
   * 多级验证
   */
  private async multiLevelVerification(
    userId: number,
    gangType: GangType,
    members: GangMember[],
    evidence: GangEvidence[],
    confidence: number
  ): Promise<{ passed: boolean; level: number; finalConfidence: number }> {
    let level = 0;
    let finalConfidence = confidence;
    
    // Level 1: 基础验证 - 检查成员数量和交互频率
    if (members.length >= this.thresholds.minGangSize) {
      level = 1;
      
      // Level 2: 时间验证 - 检查行为时间模式
      const timeValid = await this.verifyTimePattern(members);
      if (timeValid) {
        level = 2;
        
        // Level 3: 设备验证 - 检查设备关联
        const deviceValid = await this.verifyDevicePattern(members);
        if (deviceValid) {
          level = 3;
          
          // Level 4: 内容验证 - 检查内容相似度
          const contentValid = await this.verifyContentPattern(members);
          if (contentValid) {
            level = 4;
            finalConfidence = Math.min(1, confidence * 1.1);
          } else {
            finalConfidence = confidence * 0.9;
          }
        } else {
          finalConfidence = confidence * 0.8;
        }
      } else {
        finalConfidence = confidence * 0.7;
      }
    } else {
      // 成员不足，不是团伙
      return { passed: false, level: 0, finalConfidence: 0 };
    }
    
    // 需要至少3级验证通过
    const passed = level >= 3 && finalConfidence >= this.thresholds.confidenceThreshold;
    
    return { passed, level, finalConfidence };
  }

  /**
   * 验证时间模式
   */
  private async verifyTimePattern(members: GangMember[]): Promise<boolean> {
    if (members.length < 2) return false;
    
    try {
      // 获取成员的活跃时间段
      const result = await this.db.execute(`
        SELECT 
          user_id,
          EXTRACT(HOUR FROM created_at) as hour,
          COUNT(*) as count
        FROM aegis_behavior_logs
        WHERE user_id = ANY($1)
        AND created_at > NOW() - INTERVAL '7 days'
        GROUP BY user_id, EXTRACT(HOUR FROM created_at)
      `, [members.map(m => m.userId)]);
      
      if (!result.rows || result.rows.length === 0) return false;
      
      // 检查活跃时间重叠度
      const memberHours = new Map<number, Set<number>>();
      result.rows.forEach((row: any) => {
        if (!memberHours.has(row.user_id)) {
          memberHours.set(row.user_id, new Set());
        }
        memberHours.get(row.user_id)!.add(parseInt(row.hour));
      });
      
      // 计算时间重叠率
      const hourSets = Array.from(memberHours.values());
      if (hourSets.length < 2) return false;
      
      const intersection = new Set(hourSets[0]);
      for (let i = 1; i < hourSets.length; i++) {
        for (const hour of intersection) {
          if (!hourSets[i].has(hour)) {
            intersection.delete(hour);
          }
        }
      }
      
      const overlapRate = intersection.size / Math.max(...hourSets.map(s => s.size));
      return overlapRate >= this.thresholds.syncThreshold;
      
    } catch (error) {
      return false;
    }
  }

  /**
   * 验证设备模式
   */
  private async verifyDevicePattern(members: GangMember[]): Promise<boolean> {
    if (members.length < 2) return false;
    
    try {
      // 检查设备指纹重叠
      const result = await this.db.execute(`
        SELECT 
          device_fingerprint,
          COUNT(DISTINCT user_id) as user_count
        FROM aegis_device_logs
        WHERE user_id = ANY($1)
        AND created_at > NOW() - INTERVAL '30 days'
        GROUP BY device_fingerprint
        HAVING COUNT(DISTINCT user_id) > 1
      `, [members.map(m => m.userId)]);
      
      // 如果发现共享设备，增加可疑度
      const sharedDevices = (result.rows || []).filter((r: any) => r.user_count >= 2);
      return sharedDevices.length > 0;
      
    } catch (error) {
      return false;
    }
  }

  /**
   * 验证内容模式
   */
  private async verifyContentPattern(members: GangMember[]): Promise<boolean> {
    if (members.length < 2) return false;
    
    try {
      // 检查成员发布内容的相似度
      const result = await this.db.execute(`
        SELECT 
          user_id,
          content
        FROM aegis_behavior_logs
        WHERE user_id = ANY($1)
        AND action IN ('post_create', 'comment_create')
        AND content IS NOT NULL
        AND created_at > NOW() - INTERVAL '7 days'
        ORDER BY user_id, created_at DESC
        LIMIT 50
      `, [members.map(m => m.userId)]);
      
      if (!result.rows || result.rows.length < 2) return false;
      
      // 简单的内容相似度检查
      const contents = result.rows.map((r: any) => r.content);
      let similarPairs = 0;
      
      for (let i = 0; i < contents.length; i++) {
        for (let j = i + 1; j < contents.length; j++) {
          const similarity = this.calculateTextSimilarity(contents[i], contents[j]);
          if (similarity > 0.8) {
            similarPairs++;
          }
        }
      }
      
      return similarPairs >= 2;
      
    } catch (error) {
      return false;
    }
  }

  // ==================== 工具方法 ====================

  private calculateEdgeWeight(interaction: any): number {
    const count = parseInt(interaction.count || 0);
    const typeWeight: Record<string, number> = {
      like: 1,
      comment: 2,
      follow: 3,
      message: 2,
      reward: 5
    };
    return count * (typeWeight[interaction.action_type] || 1);
  }

  private calculateClusteringCoefficient(
    network: Map<number, InteractionEdge[]>,
    nodes: Set<number>
  ): number {
    // 简化的聚类系数计算
    let totalCoeff = 0;
    let nodeCount = 0;
    
    nodes.forEach(nodeId => {
      const neighbors = this.getNeighbors(network, nodeId);
      if (neighbors.size >= 2) {
        let edgesBetweenNeighbors = 0;
        neighbors.forEach(neighborId => {
          const neighborNeighbors = this.getNeighbors(network, neighborId);
          neighbors.forEach(otherId => {
            if (neighborNeighbors.has(otherId)) {
              edgesBetweenNeighbors++;
            }
          });
        });
        
        const possibleEdges = neighbors.size * (neighbors.size - 1);
        totalCoeff += possibleEdges > 0 ? edgesBetweenNeighbors / possibleEdges : 0;
        nodeCount++;
      }
    });
    
    return nodeCount > 0 ? totalCoeff / nodeCount : 0;
  }

  private getNeighbors(network: Map<number, InteractionEdge[]>, nodeId: number): Set<number> {
    const neighbors = new Set<number>();
    
    // 出边邻居
    network.get(nodeId)?.forEach(edge => {
      neighbors.add(edge.targetId);
    });
    
    // 入边邻居
    network.forEach((edges, sourceId) => {
      edges.forEach(edge => {
        if (edge.targetId === nodeId) {
          neighbors.add(sourceId);
        }
      });
    });
    
    return neighbors;
  }

  private calculateAvgPathLength(
    network: Map<number, InteractionEdge[]>,
    nodes: Set<number>
  ): number {
    // 简化的平均路径长度计算（BFS采样）
    return 2.5; // 默认值
  }

  private calculateModularity(
    network: Map<number, InteractionEdge[]>,
    nodes: Set<number>
  ): number {
    // 简化的模块度计算
    return 0.5;
  }

  private countConnectedComponents(
    network: Map<number, InteractionEdge[]>,
    nodes: Set<number>
  ): number {
    return this.findConnectedComponents(network).length;
  }

  private getMaxComponentSize(
    network: Map<number, InteractionEdge[]>,
    nodes: Set<number>
  ): number {
    const components = this.findConnectedComponents(network);
    return components.length > 0 ? Math.max(...components.map(c => c.size)) : 0;
  }

  private findConnectedComponents(network: Map<number, InteractionEdge[]>): Set<number>[] {
    const visited = new Set<number>();
    const components: Set<number>[] = [];
    
    const allNodes = new Set<number>();
    network.forEach((edges, sourceId) => {
      allNodes.add(sourceId);
      edges.forEach(edge => allNodes.add(edge.targetId));
    });
    
    const bfs = (start: number): Set<number> => {
      const component = new Set<number>();
      const queue = [start];
      
      while (queue.length > 0) {
        const node = queue.shift()!;
        if (visited.has(node)) continue;
        visited.add(node);
        component.add(node);
        
        const neighbors = this.getNeighbors(network, node);
        neighbors.forEach(neighbor => {
          if (!visited.has(neighbor)) {
            queue.push(neighbor);
          }
        });
      }
      
      return component;
    };
    
    allNodes.forEach(node => {
      if (!visited.has(node)) {
        components.push(bfs(node));
      }
    });
    
    return components;
  }

  private async checkAttackPattern(userId: number, network: Map<number, InteractionEdge[]>): Promise<boolean> {
    // 检查是否有针对特定用户的协同攻击
    const targetCounts = new Map<number, number>();
    
    network.forEach((edges, sourceId) => {
      edges.forEach(edge => {
        if (edge.interactionType === 'comment') {
          targetCounts.set(edge.targetId, (targetCounts.get(edge.targetId) || 0) + edge.count);
        }
      });
    });
    
    // 如果多个用户集中评论某一用户，可能是攻击
    for (const [_, count] of targetCounts) {
      if (count > 50) return true;
    }
    
    return false;
  }

  private async checkFraudPattern(userId: number, network: Map<number, InteractionEdge[]>): Promise<boolean> {
    // 检查欺诈模式（高频打赏后提现等）
    try {
      const result = await this.db.execute(`
        SELECT COUNT(*) as count
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND action = 'reward'
        AND created_at > NOW() - INTERVAL '24 hours'
      `, [userId]);
      
      const rewardCount = parseInt((result.rows?.[0] as any)?.count || 0);
      return rewardCount > 100;
    } catch (error) {
      return false;
    }
  }

  private getActionName(action: string): string {
    const names: Record<string, string> = {
      like: '点赞',
      comment: '评论',
      follow: '关注',
      message: '私信',
      reward: '打赏'
    };
    return names[action] || action;
  }

  private calculateActivityScore(userId: number, interactions: any[]): number {
    return Math.min(1, interactions.length / 10);
  }

  private determineMemberRole(memberId: number, network: Map<number, InteractionEdge[]>): 'leader' | 'core' | 'peripheral' | 'suspected' {
    const edges = network.get(memberId) || [];
    const outDegree = edges.length;
    
    // 计算入度
    let inDegree = 0;
    network.forEach((e, _) => {
      e.forEach(edge => {
        if (edge.targetId === memberId) inDegree++;
      });
    });
    
    const totalDegree = outDegree + inDegree;
    
    if (totalDegree >= 10) return 'leader';
    if (totalDegree >= 5) return 'core';
    if (totalDegree >= 2) return 'peripheral';
    return 'suspected';
  }

  private async getUserActivityScore(userId: number): Promise<number> {
    try {
      const result = await this.db.execute(`
        SELECT COUNT(*) as count
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND created_at > NOW() - INTERVAL '7 days'
      `, [userId]);
      
      const count = parseInt((result.rows?.[0] as any)?.count || 0);
      return Math.min(1, count / 100);
    } catch (error) {
      return 0.5;
    }
  }

  private getMemberInteractionCount(memberId: number, network: Map<number, InteractionEdge[]>): number {
    let count = network.get(memberId)?.length || 0;
    
    network.forEach((edges, _) => {
      edges.forEach(edge => {
        if (edge.targetId === memberId) count++;
      });
    });
    
    return count;
  }

  private calculateConfidence(
    metrics: NetworkMetrics,
    members: GangMember[],
    evidence: GangEvidence[]
  ): number {
    let confidence = 0.5;
    
    // 网络密度贡献
    confidence += metrics.density * 0.2;
    
    // 成员数量贡献
    if (members.length >= 5) confidence += 0.15;
    if (members.length >= 10) confidence += 0.1;
    
    // 证据数量贡献
    confidence += Math.min(0.2, evidence.length * 0.05);
    
    // 高可疑成员贡献
    const highRiskMembers = members.filter(m => m.suspicionScore >= 0.7).length;
    confidence += Math.min(0.15, highRiskMembers * 0.03);
    
    return Math.min(1, confidence);
  }

  private calculateTextSimilarity(text1: string, text2: string): number {
    if (!text1 || !text2) return 0;
    
    const words1 = new Set(text1.toLowerCase().split(/\s+/));
    const words2 = new Set(text2.toLowerCase().split(/\s+/));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    return union.size > 0 ? intersection.size / union.size : 0;
  }

  private async recordGangDetection(
    userId: number,
    gangType: GangType,
    members: GangMember[],
    evidence: GangEvidence[],
    confidence: number
  ): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_gang_detections (
          user_id, gang_type, members_count, evidence_count,
          confidence, evidence_details, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, NOW())
      `, [
        userId,
        gangType,
        members.length,
        evidence.length,
        confidence,
        JSON.stringify(evidence)
      ]);
    } catch (error) {
      console.log('[AEGIS] Gang detection record error:', error);
    }
  }
}

// ==================== 团伙网络监控器 ====================

export class GangNetworkMonitor {
  private db: any;
  private detector: GangDetector;
  private initialized: boolean = false;

  constructor() {
    this.detector = new GangDetector();
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await this.detector.initialize();
    this.initialized = true;
  }

  /**
   * 扫描所有活跃用户，发现潜在团伙
   */
  async scanForGangs(options?: {
    timeWindowHours?: number;
    minInteractionCount?: number;
    callback?: (gang: GangDetectionResult) => void;
  }): Promise<GangDetectionResult[]> {
    await this.initialize();
    
    const windowHours = options?.timeWindowHours || 24;
    const minInteractions = options?.minInteractionCount || 10;
    
    const results: GangDetectionResult[] = [];
    
    try {
      // 获取高活跃用户
      const result = await this.db.execute(`
        SELECT user_id, COUNT(*) as count
        FROM aegis_behavior_logs
        WHERE created_at > NOW() - INTERVAL '${windowHours} hours'
        GROUP BY user_id
        HAVING COUNT(*) >= ${minInteractions}
        ORDER BY count DESC
        LIMIT 100
      `);
      
      if (result.rows) {
        for (const row of result.rows) {
          const userId = (row as any).user_id;
          const detection = await this.detector.detectGang(userId);
          
          if (detection.detected) {
            results.push(detection);
            options?.callback?.(detection);
          }
        }
      }
    } catch (error) {
      console.log('[AEGIS] Gang scan error:', error);
    }
    
    return results;
  }

  /**
   * 获取团伙统计信息
   */
  async getGangStatistics(): Promise<{
    totalGangs: number;
    byType: Record<GangType, number>;
    totalMembers: number;
    avgConfidence: number;
  }> {
    await this.initialize();
    
    try {
      const result = await this.db.execute(`
        SELECT 
          gang_type,
          COUNT(*) as count,
          AVG(confidence) as avg_confidence,
          SUM(members_count) as total_members
        FROM aegis_gang_detections
        WHERE created_at > NOW() - INTERVAL '30 days'
        GROUP BY gang_type
      `);
      
      const stats = {
        totalGangs: 0,
        byType: {} as Record<GangType, number>,
        totalMembers: 0,
        avgConfidence: 0
      };
      
      if (result.rows) {
        let totalConfidence = 0;
        let totalGangs = 0;
        
        for (const row of result.rows) {
          const type = (row as any).gang_type as GangType;
          const count = parseInt((row as any).count);
          
          stats.byType[type] = count;
          stats.totalGangs += count;
          stats.totalMembers += parseInt((row as any).total_members || 0);
          totalConfidence += parseFloat((row as any).avg_confidence || 0) * count;
          totalGangs += count;
        }
        
        stats.avgConfidence = totalGangs > 0 ? totalConfidence / totalGangs : 0;
      }
      
      return stats;
    } catch (error) {
      return {
        totalGangs: 0,
        byType: {} as Record<GangType, number>,
        totalMembers: 0,
        avgConfidence: 0
      };
    }
  }
}

// ==================== 导出单例 ====================

export const gangDetector = new GangDetector();
export const gangNetworkMonitor = new GangNetworkMonitor();

// 导出便捷方法
export async function detectGang(
  userId: number,
  action?: 'like' | 'comment' | 'follow' | 'message' | 'reward',
  targetUserId?: number
): Promise<GangDetectionResult> {
  return gangDetector.detectGang(userId, action, targetUserId);
}
