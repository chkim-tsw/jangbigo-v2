import { eq, and, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { cashTransactions, heldCash } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"

/**
 * GET /api/cash/balance
 * 캐시 잔액 조회
 * totalCash = sum of completed transactions
 * heldCash = sum of active holds
 * availableCash = totalCash - heldCash
 */
export const GET = withErrorHandling(async (req) => {
  const user = await requireAuth(req)

  // 총 잔액: 완료된 거래의 합계
  const [balanceResult] = await db
    .select({ total: sql<string>`COALESCE(SUM(amount), 0)` })
    .from(cashTransactions)
    .where(and(eq(cashTransactions.userId, user.id), eq(cashTransactions.status, "completed")))

  const totalCash = Number(balanceResult?.total ?? 0)

  // 홀드 금액
  const [holdResult] = await db
    .select({ total: sql<string>`COALESCE(SUM(amount), 0)` })
    .from(heldCash)
    .where(and(eq(heldCash.userId, user.id), eq(heldCash.status, "held")))

  const held = Number(holdResult?.total ?? 0)

  return successResponse({
    balance: {
      totalCash,
      heldCash: held,
      availableCash: totalCash - held,
    },
  })
})
