import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError } from "@/lib/api/errors"
import { markAsRead } from "@/lib/services/notification-service"

/**
 * POST /api/notifications/[notificationId]/read
 * 개별 알림 읽음 처리
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { notificationId } = await context.params

  const updated = await markAsRead(notificationId, user.id)
  if (!updated) throw new NotFoundError("알림")

  return successResponse({ notification: updated })
})
