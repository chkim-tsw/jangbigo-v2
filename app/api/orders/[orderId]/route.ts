import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders, workDays, activityLogs } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { updateOrderSchema } from "@/lib/api/validation"
import { updateOrder, cancelOrder } from "@/lib/services/order-service"

/**
 * GET /api/orders/[orderId]
 * 발주 상세 조회
 */
export const GET = withErrorHandling(async (req, context) => {
  await requireAuth(req)
  const { orderId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")

  const days = await db.select().from(workDays).where(eq(workDays.orderId, orderId))
  const logs = await db.select().from(activityLogs).where(eq(activityLogs.orderId, orderId))

  return successResponse({ order, workDays: days, activityLogs: logs })
})

/**
 * PUT /api/orders/[orderId]
 * 발주 수정 (발주자만)
 */
export const PUT = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.ordererId !== user.id) throw new ForbiddenError("본인의 발주만 수정할 수 있습니다")

  const body = await req.json()
  const parsed = updateOrderSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const updated = await updateOrder(orderId, parsed.data)
  return successResponse({ order: updated })
})

/**
 * DELETE /api/orders/[orderId]
 * 발주 취소 (매칭 전, 발주자만)
 */
export const DELETE = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.ordererId !== user.id) throw new ForbiddenError("본인의 발주만 취소할 수 있습니다")

  const cancelled = await cancelOrder(orderId)
  return successResponse({ order: cancelled })
})
