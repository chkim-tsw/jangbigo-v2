import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders, workDays, workConfirmations, workPhotos, activityLogs } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"

/**
 * GET /api/my-orders/[orderId]
 * 내 수주/발주 상세 (workDays, confirmations, photos, logs 포함)
 */
export const GET = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.contractorId !== user.id && order.ordererId !== user.id) {
    throw new ForbiddenError("해당 발주에 대한 접근 권한이 없습니다")
  }

  const days = await db.select().from(workDays).where(eq(workDays.orderId, orderId))
  const confirmations = await db.select().from(workConfirmations).where(eq(workConfirmations.orderId, orderId))
  const photos = await db.select().from(workPhotos).where(eq(workPhotos.orderId, orderId))
  const logs = await db.select().from(activityLogs).where(eq(activityLogs.orderId, orderId))

  return successResponse({
    order,
    workDays: days,
    confirmations,
    photos,
    activityLogs: logs,
  })
})
