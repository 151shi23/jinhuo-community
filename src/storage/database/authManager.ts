import { eq, and, gt } from "drizzle-orm";
import { getDb } from "coze-coding-dev-sdk";
import {
  users,
  verificationCodes,
} from "./shared/schema";

type User = typeof users.$inferSelect;

export class AuthManager {
  async sendVerificationCode(email: string, code: string, expiresAt: Date): Promise<void> {
    const db = await getDb();
    try {
      const result = await db.insert(verificationCodes).values({
        email,
        code,
        expiresAt: expiresAt.toISOString(),
      });
      console.log('插入结果:', result);
    } catch (error) {
      console.error('插入验证码失败:', error);
      const err = error as Error;
      console.error('错误类型:', typeof error);
      console.error('错误构造函数:', err.constructor.name);
      console.error('错误消息:', err.message);
      console.error('错误堆栈:', err.stack);
      throw error;
    }
  }

  async verifyCode(email: string, code: string): Promise<{ user: User; isNewUser: boolean } | null> {
    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    const validCode = await db
      .select()
      .from(verificationCodes)
      .where(
        and(
          eq(verificationCodes.email, email),
          eq(verificationCodes.code, code),
          eq(verificationCodes.used, false),
          gt(verificationCodes.expiresAt, nowStr)
        )
      )
      .orderBy(verificationCodes.createdAt)
      .limit(1);

    if (!validCode || validCode.length === 0) {
      return null;
    }

    const codeRecord = validCode[0];

    await db
      .update(verificationCodes)
      .set({ used: true })
      .where(eq(verificationCodes.id, codeRecord.id));

    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let user: User;

    if (existingUser && existingUser.length > 0) {
      user = existingUser[0];
      await db
        .update(users)
        .set({ updatedAt: now.toISOString() })
        .where(eq(users.id, user.id));
      return { user, isNewUser: false };
    } else {
      const userData = { email };
      const newUsers = await db.insert(users).values(userData).returning();
      user = newUsers[0];
      return { user, isNewUser: true };
    }
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const db = await getDb();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return user || null;
  }
}

export const authManager = new AuthManager();
