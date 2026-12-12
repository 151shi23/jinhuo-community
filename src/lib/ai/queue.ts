/**
 * AI 请求排队管理器
 * 全局串行化 + 速率限制 + 心跳检测（无超时限制）
 */

const MIN_INTERVAL_MS = 5000; // 5秒间隔
const MAX_REQUESTS_PER_MINUTE = 5;
const HEARTBEAT_INTERVAL_MS = 10000; // 10秒心跳

interface QueueState {
  lock: Promise<void> | null;
  requestTimestamps: number[];
  pendingCount: number;
}

const state: QueueState = {
  lock: null,
  requestTimestamps: [],
  pendingCount: 0,
};

// 生图独立队列
const imageState: QueueState = {
  lock: null,
  requestTimestamps: [],
  pendingCount: 0,
};

function startHeartbeat(_queueState: QueueState): void {
  // 心跳仅用于保持连接活跃，不再检测stale lock
}

function stopHeartbeat(_queueState: QueueState): void {
  // 无操作
}

function cleanupTimestamps(queueState: QueueState): void {
  const oneMinuteAgo = Date.now() - 60000;
  queueState.requestTimestamps = queueState.requestTimestamps.filter(t => t > oneMinuteAgo);
}

export function checkRateLimit(): { allowed: boolean; waitSeconds: number; message?: string } {
  cleanupTimestamps(state);
  if (state.requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    const oldest = state.requestTimestamps[0];
    const waitSeconds = Math.ceil((oldest + 60000 - Date.now()) / 1000);
    return { allowed: false, waitSeconds, message: `请求过于频繁，请 ${waitSeconds} 秒后重试` };
  }
  return { allowed: true, waitSeconds: 0 };
}

export function checkImageRateLimit(): { allowed: boolean; waitSeconds: number; message?: string } {
  cleanupTimestamps(imageState);
  if (imageState.requestTimestamps.length >= 3) {
    const oldest = imageState.requestTimestamps[0];
    const waitSeconds = Math.ceil((oldest + 60000 - Date.now()) / 1000);
    return { allowed: false, waitSeconds, message: `生图请求过于频繁，请 ${waitSeconds} 秒后重试` };
  }
  return { allowed: true, waitSeconds: 0 };
}

export function getQueueStatus(): { pending: number; isProcessing: boolean } {
  return { pending: state.pendingCount, isProcessing: state.lock !== null };
}

export function getImageQueueStatus(): { pending: number; isProcessing: boolean } {
  return { pending: imageState.pendingCount, isProcessing: imageState.lock !== null };
}

export async function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  state.pendingCount++;

  const prevLock = state.lock || Promise.resolve();

  const newLock = prevLock.then(async () => {
    await new Promise(resolve => setTimeout(resolve, MIN_INTERVAL_MS));
  });

  state.lock = newLock;

  try {
    await newLock;
    state.requestTimestamps.push(Date.now());
    cleanupTimestamps(state);

    // 无超时限制，直接执行
    return await fn();
  } finally {
    state.pendingCount = Math.max(0, state.pendingCount - 1);
    if (state.pendingCount === 0) {
      state.lock = null;
    }
  }
}

export async function enqueueImage<T>(fn: () => Promise<T>): Promise<T> {
  imageState.pendingCount++;
  const prevLock = imageState.lock || Promise.resolve();

  const newLock = prevLock.then(async () => {
    await new Promise(resolve => setTimeout(resolve, 10000));
  });

  imageState.lock = newLock;

  try {
    await newLock;
    imageState.requestTimestamps.push(Date.now());
    cleanupTimestamps(imageState);

    // 无超时限制，直接执行
    return await fn();
  } finally {
    imageState.pendingCount = Math.max(0, imageState.pendingCount - 1);
    if (imageState.pendingCount === 0) {
      imageState.lock = null;
    }
  }
}
