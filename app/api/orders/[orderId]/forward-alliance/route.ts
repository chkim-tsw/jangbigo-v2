import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"
import { forwardAllianceSchema } from "@/lib/api/validation"
import { forwardToAllianceGroup } from "@/lib/services/matching-service"

/**
 * POST /api/orders/[orderId]/forward-alliance
 * 연합모임방 전파
 * Body: { targetGroupId, targetGroupName }
 */
export const POST = withErrorHandling(async (req, context) => {
  await requireAuth(req)
  const { orderId } = await context.params

  const body = await req.json()
  const parsed = forwardAllianceSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const result = await forwardToAllianceGroup(orderId, parsed.data.targetGroupId, parsed.data.targetGroupName)
  return successResponse({ result })
})
