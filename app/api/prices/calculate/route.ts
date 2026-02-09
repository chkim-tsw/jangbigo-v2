import { successResponse } from "@/lib/api/responses"
import { withErrorHandling, ValidationError } from "@/lib/api/errors"
import { calculatePriceSchema } from "@/lib/api/validation"
import {
  calculateSkyPriceForOrder,
  calculateLadderOnsitePriceForOrder,
  calculateLadderMovingPrice,
} from "@/lib/services/price-service"

/**
 * POST /api/prices/calculate
 * 가격 계산 (스카이/사다리)
 */
export const POST = withErrorHandling(async (req) => {
  const body = await req.json()
  const parsed = calculatePriceSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError("입력 데이터가 유효하지 않습니다")

  const { equipmentType, equipment, length, workDuration, arrivalTime, floor, tonnage, isLoadAndUnload } = parsed.data

  if (equipmentType === "sky") {
    if (!equipment || !length || !workDuration) {
      throw new ValidationError("스카이 가격 계산에는 equipment, length, workDuration이 필요합니다")
    }
    const result = await calculateSkyPriceForOrder(equipment, length, workDuration, arrivalTime)
    if (!result) throw new ValidationError("해당 장비의 단가 정보를 찾을 수 없습니다")
    return successResponse({ price: result })
  }

  // Ladder
  if (!floor) throw new ValidationError("사다리 가격 계산에는 floor가 필요합니다")

  if (tonnage) {
    // 이삿짐
    const price = await calculateLadderMovingPrice(floor, tonnage, isLoadAndUnload)
    if (price === null) throw new ValidationError("해당 층수의 단가 정보를 찾을 수 없습니다")
    return successResponse({ price: { basePrice: price, totalPrice: price } })
  }

  // 현장
  if (!workDuration) throw new ValidationError("사다리 현장 가격에는 workDuration이 필요합니다")
  const price = await calculateLadderOnsitePriceForOrder(floor, workDuration)
  if (price === null) throw new ValidationError("해당 층수의 단가 정보를 찾을 수 없습니다")
  return successResponse({ price: { basePrice: price, totalPrice: price } })
})
