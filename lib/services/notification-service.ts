import { eq, and, desc } from "drizzle-orm"
import { db } from "@/lib/db"
import { notifications } from "@/lib/db/schema"

/**
 * 알림 목록 조회
 */
export async function getNotifications(userId: string) {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.recipientId, userId))
    .orderBy(desc(notifications.time))
}

/**
 * 개별 알림 읽음 처리
 */
export async function markAsRead(notificationId: string, userId: string) {
  const [updated] = await db
    .update(notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(and(eq(notifications.id, notificationId), eq(notifications.recipientId, userId)))
    .returning()
  return updated
}

/**
 * 전체 알림 읽음 처리
 */
export async function markAllAsRead(userId: string) {
  await db
    .update(notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(and(eq(notifications.recipientId, userId), eq(notifications.isRead, false)))
}
