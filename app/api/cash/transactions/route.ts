import { eq, desc } from "drizzle-orm"
import { db } from "@/lib/db"
import { cashTransactions } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"

/**
 * GET /api/cash/transactions
 * 거래 내역 조회
 * Query: ?type=charge&limit=50
 */
export const GET = withErrorHandling(async (req) => {
  const user = await requireAuth(req)
  const { searchParams } = new URL(req.url)
  const type = searchParams.get("type")
  const limit = parseInt(searchParams.get("limit") ?? "50", 10)

  let query = db
    .select()
    .from(cashTransactions)
    .where(eq(cashTransactions.userId, user.id))
    .orderBy(desc(cashTransactions.date))
    .limit(limit)

  const results = await query

  // type 필터 (drizzle의 dynamic where 대신 후처리)
  const filtered = type ? results.filter((tx) => tx.type === type) : results

  return successResponse({ transactions: filtered })
})
