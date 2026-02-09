import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"
import { matchSchema } from "@/lib/api/validation"
import { approveMatching } from "@/lib/services/matching-service"

/**
 * POST /api/orders/[orderId]/match
 * 수주 매칭 (수주자가 발주를 수주)
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { orderId } = await context.params

  const body = await req.json()
  const parsed = matchSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const result = await approveMatching({
    orderId,
    contractorId: user.id,
    contractorName: parsed.data.contractorName ?? user.name,
  })

  return successResponse({ match: result })
})
