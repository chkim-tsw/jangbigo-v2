import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { cancelSchema } from "@/lib/api/validation"
import { directCancel, requestCancelToOrderer } from "@/lib/services/matching-service"

/**
 * POST /api/orders/[orderId]/cancel
 * 수주 취소 (수주자)
 * Body: { type: "direct" | "request" }
 *   direct: 수수료 포기 직접 취소
 *   request: 발주자에게 취소 요청
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.contractorId !== user.id) throw new ForbiddenError("수주자만 취소할 수 있습니다")

  const body = await req.json()
  const parsed = cancelSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  if (parsed.data.type === "direct") {
    const result = await directCancel(orderId)
    return successResponse({ cancel: result })
  }

  const result = await requestCancelToOrderer(orderId)
  return successResponse({ cancelRequest: result })
})
