// WebSocket 工具类 - 用于浏览器端连接
// 注意：实际 WebSocket 服务器需要在服务端单独启动

export interface ChatMessage {
  id: number;
  userId: number;
  content: string;
  type: 'text' | 'image' | 'system' | 'recalled';
  replyTo?: number;
  mentions?: number[];
  imageUrl?: string;
  createdAt: string;
}

export interface ChatEvent {
  type: 'chat' | 'typing' | 'online' | 'recall' | 'delete' | 'pin' | 'pong';
  data: any;
}

export class ChatWebSocket {
  private ws: WebSocket | null = null;
  private url: string;
  private userId: number;
  private chatId: number;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private pingInterval: NodeJS.Timeout | null = null;
  
  public onMessage: ((event: ChatEvent) => void) | null = null;
  public onConnect: (() => void) | null = null;
  public onDisconnect: (() => void) | null = null;

  constructor(url: string, userId: number, chatId: number) {
    this.url = url;
    this.userId = userId;
    this.chatId = chatId;
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);
        
        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.reconnectAttempts = 0;
          this.startPing();
          this.onConnect?.();
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message: ChatEvent = JSON.parse(event.data);
            this.onMessage?.(message);
          } catch (error) {
            console.error('Failed to parse message:', error);
          }
        };

        this.ws.onclose = () => {
          console.log('WebSocket disconnected');
          this.stopPing();
          this.onDisconnect?.();
          this.attemptReconnect();
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  private startPing() {
    this.pingInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping' });
      }
    }, 30000);
  }

  private stopPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('Max reconnect attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
    
    setTimeout(() => {
      this.connect().catch(console.error);
    }, delay);
  }

  send(data: any) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  sendMessage(message: Partial<ChatMessage>) {
    this.send({
      type: 'chat',
      data: message
    });
  }

  sendTyping(isTyping: boolean) {
    this.send({
      type: 'typing',
      data: { isTyping }
    });
  }

  recallMessage(messageId: number) {
    this.send({
      type: 'recall',
      data: { messageId }
    });
  }

  disconnect() {
    this.stopPing();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

// 创建 WebSocket 连接的工厂函数
export function createChatConnection(channelId: number, chatId: number, userId: number): ChatWebSocket | null {
  // 检查是否支持 WebSocket
  if (typeof WebSocket === 'undefined') {
    console.warn('WebSocket is not supported');
    return null;
  }

  // 获取 WebSocket URL
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const url = `${protocol}//${host}/ws/chat/${channelId}/${chatId}?userId=${userId}`;

  return new ChatWebSocket(url, userId, chatId);
}
