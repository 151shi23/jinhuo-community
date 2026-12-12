import { LLMClient, Config } from 'coze-coding-dev-sdk';
import { S3Storage } from 'coze-coding-dev-sdk';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// AI审核结果接口
export interface AIReviewResult {
  approved: boolean;
  reason: string;
}

// AI审核服务类
export class AIReviewer {
  private client: LLMClient;

  constructor() {
    const config = new Config();
    this.client = new LLMClient(config);
  }

  /**
   * 审核任务提交
   * @param taskDescription 任务描述
   * @param aiPrompt AI审核提示词
   * @param imageKeys 图片的S3存储keys
   * @returns 审核结果
   */
  async reviewTaskSubmission(
    taskDescription: string,
    aiPrompt: string,
    imageKeys: string[]
  ): Promise<AIReviewResult> {
    try {
      // 如果没有图片，直接转人工审核
      if (!imageKeys || imageKeys.length === 0) {
        return {
          approved: false,
          reason: '未上传截图，需要人工审核'
        };
      }

      // 生成图片签名URL用于AI分析
      const imageUrls = await Promise.all(
        imageKeys.map(async (key) => {
          return await storage.generatePresignedUrl({
            key: key,
            expireTime: 60 * 60, // 1小时
          });
        })
      );

      // 构建系统提示词
      const systemPrompt = `你是一个专业的任务审核AI助手。你的职责是审核用户提交的任务截图，判断用户是否完成了任务要求。

审核规则：
1. 仔细分析用户上传的截图内容
2. 对照任务描述和审核要求进行判断
3. 如果截图清楚地显示用户已完成任务要求，通过审核
4. 如果截图明显不符合任务要求或无法确认，拒绝审核
5. 必须以JSON格式返回结果，不要包含其他任何文字

返回格式要求：
- 通过审核：{"approved": true, "reason": "用户已完成任务"}
- 拒绝审核：{"approved": false, "reason": "具体的拒绝原因"}
- 无法判断：{"approved": false, "reason": "无法判断，需要人工审核"}`;

      // 构建用户消息
      const content: any[] = [
        {
          type: 'text',
          text: `请审核以下任务提交：

【任务描述】
${taskDescription}

【审核要求】
${aiPrompt}

【图片数量】
${imageUrls.length}张

请分析用户上传的截图，判断用户是否完成了任务要求。请只返回JSON格式结果。`
        }
      ];

      // 添加图片内容（最多5张）
      for (let i = 0; i < Math.min(imageUrls.length, 5); i++) {
        content.push({
          type: 'image_url',
          image_url: {
            url: imageUrls[i],
            detail: 'high'
          }
        });
      }

      // 调用豆包大模型（使用视觉模型）
      const messages = [
        {
          role: 'system' as const,
          content: systemPrompt
        },
        {
          role: 'user' as const,
          content: content
        }
      ];

      // 使用vision模型进行图片分析
      const response = await this.client.invoke(messages, {
        model: 'doubao-seed-1-6-vision-250815',
        temperature: 0.3, // 较低的温度以获得更确定的结果
        thinking: 'disabled'
      });

      console.log('AI审核原始响应:', response.content);

      // 解析AI响应
      const result = this.parseAIResponse(response.content);
      return result;

    } catch (error) {
      console.error('AI审核失败:', error);
      // AI审核失败，转人工审核
      return {
        approved: false,
        reason: '无法判断，需要人工审核'
      };
    }
  }

  /**
   * 解析AI响应
   * @param content AI返回的内容
   * @returns 解析后的审核结果
   */
  private parseAIResponse(content: string): AIReviewResult {
    try {
      // 尝试提取JSON（AI可能返回带文字说明的内容）
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonStr = jsonMatch[0];
        const parsed = JSON.parse(jsonStr);

        // 验证返回的格式
        if (typeof parsed.approved === 'boolean' && typeof parsed.reason === 'string') {
          return {
            approved: parsed.approved,
            reason: parsed.reason
          };
        }
      }

      // 如果无法解析JSON，根据文本内容判断
      const lowerContent = content.toLowerCase();
      if (lowerContent.includes('approved') || lowerContent.includes('已完成') || lowerContent.includes('通过')) {
        return {
          approved: true,
          reason: '用户已完成任务'
        };
      }

      if (lowerContent.includes('无法判断') || lowerContent.includes('需要人工')) {
        return {
          approved: false,
          reason: '无法判断，需要人工审核'
        };
      }

      // 默认转人工审核
      return {
        approved: false,
        reason: '无法判断，需要人工审核'
      };

    } catch (error) {
      console.error('解析AI响应失败:', error);
      return {
        approved: false,
        reason: '无法判断，需要人工审核'
      };
    }
  }
}

// 导出单例
export const aiReviewer = new AIReviewer();
