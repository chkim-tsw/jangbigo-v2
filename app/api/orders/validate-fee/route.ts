/**
 * 발주 수수료 검증 API
 * 
 * 클라이언트에서 계산한 수수료를 서버에서 재계산하여 검증
 * 실제 서비스에서 결제 전 필수로 호출해야 함
 */

import { NextRequest, NextResponse } from "next/server"
import { FeePolicy } from "@/lib/policies/matching-policy"
import { determinePriceTier } from "@/lib/price-tables"
import { parseHoursFromDuration } from "@/lib/price-calculator"

// 수수료 계산 요청 타입
interface FeeValidationRequest {
  equipmentType: "sky" | "ladder"
  priceInWon: number           // 작업 금액 (원)
  // 스카이용
  tonnage?: string             // 톤수 (예: "5톤")
  length?: number              // 길이 (예: 38)
  duration?: string            // 작업시간 (예: "4시간", "반나절")
  // 사다리용
  ladderType?: "moving" | "onsite"  // 이삿짐 / 현장
  // 클라이언트 계산값 (검증용)
  clientFee?: number           // 클라이언트에서 계산한 수수료
}

// 수수료 계산 응답 타입
interface FeeValidationResponse {
  valid: boolean               // 검증 결과
  serverFee: {
    baseFee: number            // 기본 수수료 (10%)
    additionalFee: number      // 추가 수수료 (등급/유형별)
    totalFee: number           // 총 수수료
  }
  tier?: "old" | "mid" | "new" // 스카이 단가 등급
  clientFee?: number           // 클라이언트 계산값
  difference?: number          // 차이 (검증 실패 시)
  message?: string             // 에러 메시지
}

// 스카이 수수료 계산 (서버)
function calculateSkyFeeServer(
  priceInWon: number,
  tonnage: string,
  length: number,
  duration: string
): { baseFee: number; tierFee: number; totalFee: number; tier: "old" | "mid" | "new" } {
  const baseFee = Math.round(priceInWon * FeePolicy.BASE_RATE)
  const price = priceInWon / 10000 // 원 -> 만원
  const tier = determinePriceTier(price, tonnage, String(length), duration)
  
  const tierFee = tier === "new"
    ? FeePolicy.SKY_TIER_FEE.new
    : tier === "mid"
    ? FeePolicy.SKY_TIER_FEE.mid
    : FeePolicy.SKY_TIER_FEE.old

  return {
    baseFee,
    tierFee,
    totalFee: baseFee + tierFee,
    tier,
  }
}

// 사다리 수수료 계산 (서버)
function calculateLadderFeeServer(
  priceInWon: number,
  ladderType: "moving" | "onsite"
): { baseFee: number; typeFee: number; totalFee: number } {
  const baseFee = Math.round(priceInWon * FeePolicy.BASE_RATE)
  const typeFee = ladderType === "moving"
    ? FeePolicy.LADDER_TYPE_FEE.moving
    : FeePolicy.LADDER_TYPE_FEE.onsite

  return {
    baseFee,
    typeFee,
    totalFee: baseFee + typeFee,
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: FeeValidationRequest = await request.json()
    const { equipmentType, priceInWon, clientFee } = body

    if (!equipmentType || !priceInWon) {
      return NextResponse.json(
        { valid: false, message: "필수 파라미터가 누락되었습니다." },
        { status: 400 }
      )
    }

    let response: FeeValidationResponse

    if (equipmentType === "sky") {
      const { tonnage, length, duration } = body
      if (!tonnage || !length || !duration) {
        return NextResponse.json(
          { valid: false, message: "스카이 수수료 계산에 필요한 파라미터가 누락되었습니다." },
          { status: 400 }
        )
      }

      const result = calculateSkyFeeServer(priceInWon, tonnage, length, duration)
      const valid = clientFee === undefined || Math.abs(result.totalFee - clientFee) < 100 // 100원 오차 허용

      response = {
        valid,
        serverFee: {
          baseFee: result.baseFee,
          additionalFee: result.tierFee,
          totalFee: result.totalFee,
        },
        tier: result.tier,
        clientFee,
        difference: clientFee ? Math.abs(result.totalFee - clientFee) : undefined,
        message: valid ? undefined : "클라이언트 계산값과 서버 계산값이 일치하지 않습니다.",
      }
    } else {
      const { ladderType } = body
      if (!ladderType) {
        return NextResponse.json(
          { valid: false, message: "사다리 수수료 계산에 필요한 파라미터가 누락되었습니다." },
          { status: 400 }
        )
      }

      const result = calculateLadderFeeServer(priceInWon, ladderType)
      const valid = clientFee === undefined || Math.abs(result.totalFee - clientFee) < 100

      response = {
        valid,
        serverFee: {
          baseFee: result.baseFee,
          additionalFee: result.typeFee,
          totalFee: result.totalFee,
        },
        clientFee,
        difference: clientFee ? Math.abs(result.totalFee - clientFee) : undefined,
        message: valid ? undefined : "클라이언트 계산값과 서버 계산값이 일치하지 않습니다.",
      }
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error("Fee validation error:", error)
    return NextResponse.json(
      { valid: false, message: "수수료 검증 중 오류가 발생했습니다." },
      { status: 500 }
    )
  }
}

// 수수료 정책 조회 (GET)
export async function GET() {
  return NextResponse.json({
    baseRate: FeePolicy.BASE_RATE,
    skyTierFees: FeePolicy.SKY_TIER_FEE,
    ladderTypeFees: FeePolicy.LADDER_TYPE_FEE,
    description: {
      baseRate: "기본 수수료율 (작업금액의 10%)",
      skyTierFees: {
        old: "구단가 (낮은 가격) 추가 수수료",
        mid: "중단가 (보통 가격) 추가 수수료",
        new: "신단가 (높은 가격) 추가 수수료",
      },
      ladderTypeFees: {
        moving: "이삿짐 작업 추가 수수료",
        onsite: "현장 작업 추가 수수료",
      },
    },
  })
}
