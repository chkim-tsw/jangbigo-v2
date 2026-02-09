import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { expandToPublicOrder } from "@/lib/services/matching-service"

/**
 * POST /api/orders/[orderId]/expand-public
 * 모임방 발주 → 전체발주 전환
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.ordererId !== user.id && user.role !== "admin") {
    throw new ForbiddenError("발주자 또는 관리자만 전환할 수 있습니다")
  }

  const result = await expandToPublicOrder(orderId)
  return successResponse({ result })
})
