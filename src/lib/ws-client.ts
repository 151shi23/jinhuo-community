// WebSocket 客户端工具类 - 用于浏览器端连接

export interface WsMessage {
  type: string;
  payload: unknown;
}

export interface ChatMessage {
  id: number;
  userId: number;
  username?: string;
  userAvatar?: string;
  content: string;
  type: 'text' | 'image' | 'system' | 'recalled';
  replyTo?: number;
  mentions?: number[];
  imageUrl?: string;
  createdAt: string;
}

export interface ChatEvent {
  type: 'connected' | 'chat' | 'typing' | 'online' | 'recall' | 'error' | 'pong';
  payload: any;
}

export interface WsOptions {
  path: string;           // 例如 '/ws/chat/1/1?userId=1'
  onMessage: (msg: ChatEvent) => void;
  onOpen?: () => void;
  onClose?: () => void;
  reconnect?: boolean;    // 默认: true
  heartbeatMs?: number;   // 默认: 30000
}

export function createWsConnection(opts: WsOptions): { send: (msg: WsMessage) => void; close: () => void } {
  const { path, onMessage, onOpen, onClose, reconnect = true, heartbeatMs = 30000 } = opts;
  let ws: WebSocket;
  let heartbeatTimer: ReturnType<typeof setInterval>;
  let closed = false;

  function connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${location.host}${path}`);

    ws.onopen = () => {
      heartbeatTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', payload: null }));
        }
      }, heartbeatMs);
      onOpen?.();
    };

    ws.onmessage = (e) => {
      try {
        const msg: ChatEvent = JSON.parse(e.data);
        if (msg.type === 'pong') return;
        onMessage(msg);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      clearInterval(heartbeatTimer);
      onClose?.();
      if (reconnect && !closed) {
        setTimeout(connect, 1000);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  connect();

  return {
    send: (msg: WsMessage) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
      }
    },
    close: () => {
      closed = true;
      ws.close();
    },
  };
}

// 创建群聊 WebSocket 连接
export function createChatWsConnection(
  channelId: number,
  chatId: number,
  userId: number,
  onMessage: (msg: ChatEvent) => void
): { send: (msg: WsMessage) => void; close: () => void } | null {
  if (typeof WebSocket === 'undefined') {
    console.warn('WebSocket is not supported');
    return null;
  }

  const path = `/ws/chat/${channelId}/${chatId}?userId=${userId}`;
  
  return createWsConnection({
    path,
    onMessage,
    reconnect: true,
    heartbeatMs: 30000
  });
}

// React Hook
export function useChatWebSocket(
  channelId: number,
  chatId: number,
  userId: number,
  onMessage: (msg: ChatEvent) => void
) {
  const connRef = useRef<ReturnType<typeof createWsConnection> | null>(null);
  const onMessageRef = useRef(onMessage);

  // 更新回调引用
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    const conn = createChatWsConnection(channelId, chatId, userId, (msg) => {
      onMessageRef.current(msg);
    });
    
    if (conn) {
      connRef.current = conn;
    }

    return () => {
      conn?.close();
    };
  }, [channelId, chatId, userId]);

  const sendMessage = useCallback((content: string, type: 'text' | 'image' = 'text', options?: { replyTo?: number; mentions?: number[]; imageUrl?: string }) => {
    connRef.current?.send({
      type: 'chat',
      payload: { content, type, ...options }
    });
  }, []);

  const sendTyping = useCallback((isTyping: boolean) => {
    connRef.current?.send({
      type: 'typing',
      payload: { isTyping }
    });
  }, []);

  const recallMessage = useCallback((messageId: number) => {
    connRef.current?.send({
      type: 'recall',
      payload: { messageId }
    });
  }, []);

  return { sendMessage, sendTyping, recallMessage };
}

// 需要从 React 导入
import { useEffect, useRef, useCallback } from 'react';
