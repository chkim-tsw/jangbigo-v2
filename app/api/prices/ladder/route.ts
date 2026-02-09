import { db } from "@/lib/db"
import { ladderPriceTable } from "@/lib/db/schema"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"

/** GET /api/prices/ladder - 사다리 전체 단가 조회 */
export const GET = withErrorHandling(async () => {
  const rows = await db.select().from(ladderPriceTable)
  return successResponse({ prices: rows })
})
