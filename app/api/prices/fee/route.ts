import { successResponse } from "@/lib/api/responses"
import { withErrorHandling, ValidationError } from "@/lib/api/errors"
import { feeSchema } from "@/lib/api/validation"
import { calculatePublicFee, calculateGroupFee } from "@/lib/services/fee-service"

/**
 * POST /api/prices/fee
 * 수수료 계산 (전체발주 / 모임방)
 */
export const POST = withErrorHandling(async (req) => {
  const body = await req.json()
  const parsed = feeSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError("amountInWon과 equipmentType이 필요합니다")

  const { amountInWon, equipmentType, groupId, equipment, length, hours, arrivalTime, workType } = parsed.data

  // 모임방 수수료
  if (groupId) {
    const result = await calculateGroupFee({ groupId, amountInWon })
    return successResponse({ fee: result })
  }

  // 전체발주 수수료
  const result = await calculatePublicFee({
    amountInWon,
    equipmentType,
    equipment,
    length,
    hours,
    arrivalTime,
    workType,
  })

  return successResponse({ fee: result })
})
