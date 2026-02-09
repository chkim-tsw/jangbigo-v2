import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders, workDays, workPhotos, workConfirmations } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { updateWorkDaySchema } from "@/lib/api/validation"
import { updateWorkDay, deleteWorkDay } from "@/lib/services/work-service"

/**
 * GET /api/my-orders/[orderId]/work-days/[workDayId]
 * 작업일 상세 (사진, 확인서 포함)
 */
export const GET = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId, workDayId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.contractorId !== user.id && order.ordererId !== user.id) {
    throw new ForbiddenError("해당 발주에 대한 접근 권한이 없습니다")
  }

  const [day] = await db.select().from(workDays).where(eq(workDays.id, workDayId))
  if (!day) throw new NotFoundError("작업일")

  const photos = await db.select().from(workPhotos).where(eq(workPhotos.workDayId, workDayId))
  const [confirmation] = await db
    .select()
    .from(workConfirmations)
    .where(eq(workConfirmations.workDayId, workDayId))

  return successResponse({ workDay: day, photos, confirmation: confirmation ?? null })
})

/**
 * PUT /api/my-orders/[orderId]/work-days/[workDayId]
 * 작업일 수정 (수주자만)
 */
export const PUT = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId, workDayId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.contractorId !== user.id) throw new ForbiddenError("수주자만 수정할 수 있습니다")

  const body = await req.json()
  const parsed = updateWorkDaySchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const updated = await updateWorkDay(workDayId, parsed.data)
  return successResponse({ workDay: updated })
})

/**
 * DELETE /api/my-orders/[orderId]/work-days/[workDayId]
 * 작업일 삭제 (수주자만, 1일차 삭제 불가)
 */
export const DELETE = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId, workDayId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.contractorId !== user.id) throw new ForbiddenError("수주자만 삭제할 수 있습니다")

  const result = await deleteWorkDay(workDayId)
  return successResponse({ result })
})
