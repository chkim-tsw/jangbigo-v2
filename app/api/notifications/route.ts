import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"
import { getNotifications } from "@/lib/services/notification-service"

/**
 * GET /api/notifications
 * 알림 목록 조회
 */
export const GET = withErrorHandling(async (req) => {
  const user = await requireAuth(req)
  const notifications = await getNotifications(user.id)
  return successResponse({ notifications })
})
