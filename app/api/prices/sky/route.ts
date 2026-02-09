import { db } from "@/lib/db"
import { skyPriceTable } from "@/lib/db/schema"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"

/** GET /api/prices/sky - 스카이 전체 단가 조회 */
export const GET = withErrorHandling(async () => {
  const rows = await db.select().from(skyPriceTable)
  return successResponse({ prices: rows })
})
