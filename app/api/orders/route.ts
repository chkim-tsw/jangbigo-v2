import { eq, and, desc } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"
import { createOrderSchema } from "@/lib/api/validation"
import { registerOrder } from "@/lib/services/order-service"

/**
 * GET /api/orders
 * 전체 발주 목록 조회
 * Query: ?status=pending&equipmentType=sky&groupId=xxx&my=true
 */
export const GET = withErrorHandling(async (req) => {
  const user = await requireAuth(req)
  const { searchParams } = new URL(req.url)

  const status = searchParams.get("status")
  const equipmentType = searchParams.get("equipmentType")
  const groupId = searchParams.get("groupId")
  const myOrders = searchParams.get("my") === "true"

  const conditions = []
  if (myOrders) conditions.push(eq(orders.ordererId, user.id))
  if (status) conditions.push(eq(orders.status, status))
  if (equipmentType) conditions.push(eq(orders.equipmentType, equipmentType))
  if (groupId) conditions.push(eq(orders.groupId, groupId))

  const results = await db
    .select()
    .from(orders)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(orders.registeredAt))

  return successResponse({ orders: results })
})

/**
 * POST /api/orders
 * 발주 등록
 */
export const POST = withErrorHandling(async (req) => {
  const user = await requireAuth(req)
  const body = await req.json()

  const parsed = createOrderSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const order = await registerOrder({
    ...parsed.data,
    ordererId: user.id,
    ordererName: user.name,
  })

  return successResponse({ order }, 201)
})
