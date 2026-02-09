import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { respondSchema } from "@/lib/api/validation"
import { ordererResponse } from "@/lib/services/matching-service"

/**
 * POST /api/orders/[orderId]/respond
 * 발주자 취소 요청 응답
 * Body: { response: "approve" | "reject" | "auto_reorder" }
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.ordererId !== user.id) throw new ForbiddenError("발주자만 응답할 수 있습니다")

  const body = await req.json()
  const parsed = respondSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const result = await ordererResponse(orderId, parsed.data.response)
  return successResponse({ result })
})
