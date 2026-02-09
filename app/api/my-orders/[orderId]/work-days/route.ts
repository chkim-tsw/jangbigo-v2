import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders, workDays } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { addWorkDaySchema } from "@/lib/api/validation"
import { addWorkDay } from "@/lib/services/work-service"

/**
 * GET /api/my-orders/[orderId]/work-days
 * 작업일 목록 조회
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
  return successResponse({ workDays: days })
})

/**
 * POST /api/my-orders/[orderId]/work-days
 * 작업일 추가 (수주자만)
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.contractorId !== user.id) throw new ForbiddenError("수주자만 작업일을 추가할 수 있습니다")

  const body = await req.json()
  const parsed = addWorkDaySchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const result = await addWorkDay({
    orderId,
    contractorId: user.id,
    ...parsed.data,
  })

  return successResponse({ workDay: result }, 201)
})
