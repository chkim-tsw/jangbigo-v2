import { eq, or, desc } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"

/**
 * GET /api/my-orders
 * 내 수주/발주 목록 (수주자 또는 발주자로 참여한 모든 발주)
 * Query: ?role=contractor|orderer (기본: 양쪽 모두)
 */
export const GET = withErrorHandling(async (req) => {
  const user = await requireAuth(req)
  const { searchParams } = new URL(req.url)
  const role = searchParams.get("role")

  let condition
  if (role === "contractor") {
    condition = eq(orders.contractorId, user.id)
  } else if (role === "orderer") {
    condition = eq(orders.ordererId, user.id)
  } else {
    condition = or(eq(orders.contractorId, user.id), eq(orders.ordererId, user.id))
  }

  const results = await db
    .select()
    .from(orders)
    .where(condition)
    .orderBy(desc(orders.registeredAt))

  return successResponse({ orders: results })
})
