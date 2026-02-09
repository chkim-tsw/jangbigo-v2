import { db } from "@/lib/db"
import { cashTransactions } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"
import { depositRequestSchema } from "@/lib/api/validation"

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * POST /api/cash/deposit-request
 * 캐시 충전 요청
 * Body: { amount: number, description?: string }
 * 실제 PG 연동 전까지는 pending 상태로 생성
 */
export const POST = withErrorHandling(async (req) => {
  const user = await requireAuth(req)
  const body = await req.json()

  const parsed = depositRequestSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const [transaction] = await db
    .insert(cashTransactions)
    .values({
      id: generateId("tx"),
      userId: user.id,
      type: "charge",
      amount: BigInt(parsed.data.amount) as unknown as number,
      balance: 0,
      status: "pending",
      description: parsed.data.description ?? `캐시 충전 요청 (${parsed.data.amount.toLocaleString()}원)`,
    })
    .returning()

  return successResponse({ transaction }, 201)
})
