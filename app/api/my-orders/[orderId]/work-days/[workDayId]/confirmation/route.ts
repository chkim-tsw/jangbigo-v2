import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { confirmationSchema } from "@/lib/api/validation"
import { updateWorkDayConfirmation } from "@/lib/services/work-service"

/**
 * POST /api/my-orders/[orderId]/work-days/[workDayId]/confirmation
 * 전자작업확인서 저장
 * Body: { signatureImage, companyName, phone }
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId, workDayId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.contractorId !== user.id && order.ordererId !== user.id) {
    throw new ForbiddenError("해당 발주에 대한 접근 권한이 없습니다")
  }

  const body = await req.json()
  const parsed = confirmationSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const result = await updateWorkDayConfirmation({
    workDayId,
    ...parsed.data,
  })

  return successResponse({ confirmation: result })
})
