import { eq, and, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { cashTransactions, heldCash } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, ValidationError } from "@/lib/api/errors"
import { withdrawSchema } from "@/lib/api/validation"

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * POST /api/cash/withdraw
 * 캐시 출금 요청
 * Body: { amount: number }
 */
export const POST = withErrorHandling(async (req) => {
  const user = await requireAuth(req)
  const body = await req.json()

  const parsed = withdrawSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const amount = parsed.data.amount

  // 잔액 확인
  const [balanceResult] = await db
    .select({ total: sql<string>`COALESCE(SUM(amount), 0)` })
    .from(cashTransactions)
    .where(and(eq(cashTransactions.userId, user.id), eq(cashTransactions.status, "completed")))

  const [holdResult] = await db
    .select({ total: sql<string>`COALESCE(SUM(amount), 0)` })
    .from(heldCash)
    .where(and(eq(heldCash.userId, user.id), eq(heldCash.status, "held")))

  const totalCash = Number(balanceResult?.total ?? 0)
  const held = Number(holdResult?.total ?? 0)
  const available = totalCash - held

  if (amount > available) {
    throw new ValidationError(`출금 가능 금액이 부족합니다 (가용: ${available.toLocaleString()}원)`)
  }

  const [transaction] = await db
    .insert(cashTransactions)
    .values({
      id: generateId("tx"),
      userId: user.id,
      type: "withdraw",
      amount: BigInt(-amount) as unknown as number,
      balance: 0,
      status: "pending",
      description: `캐시 출금 요청 (${amount.toLocaleString()}원)`,
    })
    .returning()

  return successResponse({ transaction }, 201)
})
