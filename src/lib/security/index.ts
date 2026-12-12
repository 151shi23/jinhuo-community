/**
 * 安全工具模块导出
 */

export { JWT, Validator, authenticateUser, requireAdmin, requireModerator, 
         unauthorized, forbidden, badRequest, notFound, jsonResponse } from './auth';

export { generateFakeEmail, getDisplayEmail, isSoftwareClient, isBotRequest, getRequestFingerprint } from './privacy';

export { 
  checkRateLimit, 
  getClientIdentifier, 
  getRateLimitHeaders, 
  detectBotBehavior, 
  createRateLimitMiddleware,
  DEFAULT_RATE_LIMITS 
} from './rate-limit';
export type { RateLimitConfig } from './rate-limit';

export { resolveRequestAuth, checkAdminAuth, isSoftwareRequest, maskEmail } from './dual-auth';
export type { ResolvedAuth } from './dual-auth';
