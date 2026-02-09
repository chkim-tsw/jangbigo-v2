import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders, activityLogs } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * POST /api/my-orders/[orderId]/complete
 * 발주 완료 처리 (수주자 또는 발주자)
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.contractorId !== user.id && order.ordererId !== user.id) {
    throw new ForbiddenError("해당 발주에 대한 접근 권한이 없습니다")
  }

  const [updated] = await db
    .update(orders)
    .set({ status: "completed", completedAt: new Date() })
    .where(eq(orders.id, orderId))
    .returning()

  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "order_completed",
    message: "발주 완료 처리",
  })

  return successResponse({ order: updated })
})
