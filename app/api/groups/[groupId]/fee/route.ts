import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"
import { groupFeeSchema } from "@/lib/api/validation"
import { calculateGroupFee } from "@/lib/services/fee-service"

/**
 * POST /api/groups/[groupId]/fee
 * 모임방 수수료 계산
 * Body: { amountInWon: number }
 */
export const POST = withErrorHandling(async (req, context) => {
  await requireAuth(req)
  const { groupId } = await context.params

  const body = await req.json()
  const parsed = groupFeeSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const result = await calculateGroupFee({ groupId, amountInWon: parsed.data.amountInWon })
  return successResponse({ fee: result })
})
