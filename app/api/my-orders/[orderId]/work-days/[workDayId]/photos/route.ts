import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { photosSchema } from "@/lib/api/validation"
import { savePhotos } from "@/lib/services/work-service"

/**
 * POST /api/my-orders/[orderId]/work-days/[workDayId]/photos
 * 작업 사진 저장 (도착사진/작업사진)
 * Body: { photos: [{ type: "arrival"|"work", url: string }] }
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId, workDayId } = await context.params

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new NotFoundError("발주")
  if (order.contractorId !== user.id) throw new ForbiddenError("수주자만 사진을 등록할 수 있습니다")

  const body = await req.json()
  const parsed = photosSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const result = await savePhotos({
    orderId,
    workDayId,
    photos: parsed.data.photos,
  })

  return successResponse({ result })
})
