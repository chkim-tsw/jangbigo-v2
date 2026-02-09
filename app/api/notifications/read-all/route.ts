import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"
import { markAllAsRead } from "@/lib/services/notification-service"

/**
 * POST /api/notifications/read-all
 * 전체 알림 읽음 처리
 */
export const POST = withErrorHandling(async (req) => {
  const user = await requireAuth(req)
  await markAllAsRead(user.id)
  return successResponse({ message: "모든 알림이 읽음 처리되었습니다" })
})
