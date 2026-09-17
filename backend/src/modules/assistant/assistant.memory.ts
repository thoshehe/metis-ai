import { prisma } from '../../core/database/prisma.js';
import { Logger } from '../../core/logging/logger.js';

export interface MemoryRecord {
  id: string;
  userId: string;
  key: string;
  value: string;
  category: string;
  confidence: number;
  createdAt: Date;
  updatedAt: Date;
}

export class AssistantMemoryService {
  /**
   * Retrieves all stored memories for a user, optionally filtered by category.
   */
  public static async getMemories(userId: string, category?: string): Promise<MemoryRecord[]> {
    const memories = await prisma.userMemory.findMany({
      where: {
        userId,
        ...(category ? { category } : {}),
      },
      orderBy: { updatedAt: 'desc' },
    });
    return memories;
  }

  /**
   * Upserts a durable preference or memory for a user.
   */
  public static async rememberPreference(
    userId: string,
    key: string,
    value: string,
    category: string = 'preference',
    confidence: number = 1.0
  ): Promise<MemoryRecord> {
    const cleanKey = key.trim().toLowerCase().replace(/\s+/g, '_');
    const cleanVal = value.trim();

    const record = await prisma.userMemory.upsert({
      where: {
        userId_key: {
          userId,
          key: cleanKey,
        },
      },
      update: {
        value: cleanVal,
        category: category.trim(),
        confidence,
      },
      create: {
        userId,
        key: cleanKey,
        value: cleanVal,
        category: category.trim(),
        confidence,
      },
    });

    Logger.info(`[AssistantMemoryService] Saved memory "${cleanKey}" for user ${userId}`);
    return record;
  }

  /**
   * Deletes a user memory by key.
   */
  public static async forgetMemory(userId: string, key: string): Promise<{ success: boolean; deletedKey: string }> {
    const cleanKey = key.trim().toLowerCase().replace(/\s+/g, '_');
    await prisma.userMemory.deleteMany({
      where: {
        userId,
        key: cleanKey,
      },
    });

    Logger.info(`[AssistantMemoryService] Deleted memory "${cleanKey}" for user ${userId}`);
    return { success: true, deletedKey: cleanKey };
  }

  /**
   * Retrieves contextually relevant memories based on query keywords.
   */
  public static async getRelevantMemories(userId: string, query: string): Promise<MemoryRecord[]> {
    const all = await this.getMemories(userId);
    if (!all || all.length === 0) return [];

    const lowerQuery = query.toLowerCase();
    // Return memories matching query or durable preferences (limit to 10 most relevant)
    return all.filter((m) => {
      const keyWords = m.key.replace(/_/g, ' ');
      return (
        lowerQuery.includes(keyWords) ||
        lowerQuery.includes(m.value.toLowerCase()) ||
        m.category === 'preference' ||
        m.category === 'study_routine'
      );
    }).slice(0, 10);
  }
}
