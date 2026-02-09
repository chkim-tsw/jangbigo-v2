import { successResponse } from "@/lib/api/responses"
import { withErrorHandling, ValidationError } from "@/lib/api/errors"
import { gradeSchema } from "@/lib/api/validation"
import { determineSkyPriceGrade } from "@/lib/services/price-service"

/**
 * POST /api/prices/grade
 * 스카이 가격 등급 판정 (구단가/중단가/신단가)
 */
export const POST = withErrorHandling(async (req) => {
  const body = await req.json()
  const parsed = gradeSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError("equipment, length, hours, priceInWon이 필요합니다")

  const { equipment, length, hours, priceInWon, arrivalTime } = parsed.data
  const result = await determineSkyPriceGrade(equipment, length, hours, priceInWon, arrivalTime)

  if (!result) throw new ValidationError("해당 장비의 등급 정보를 찾을 수 없습니다")

  return successResponse({ grade: result })
})
