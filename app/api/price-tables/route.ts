import { NextResponse } from "next/server"
import {
  skyPriceTable,
  ladderPriceTable,
  skyPriceGradeTable,
} from "@/lib/price-calculator"
import { FeePolicy, RefundPolicy, PolicySummary } from "@/lib/policies/matching-policy"

// 단가표 및 수수료 정책 API
// 관리자 페이지에서 수정 가능하도록 API 형태로 제공

// 수수료 정책 데이터 - 중앙 정책 모듈에서 가져옴
export const feePolicyData = {
  // 기본 수수료율 (정책 모듈에서)
  baseRate: FeePolicy.BASE_RATE,
  
  // 스카이 단가 등급별 추가 수수료 (원)
  skyTierFees: {
    old: FeePolicy.SKY_TIER_FEE.old,
    mid: FeePolicy.SKY_TIER_FEE.mid,
    new: FeePolicy.SKY_TIER_FEE.new,
  },
  
  // 사다리 유형별 추가 수수료 (원)
  ladderTypeFees: {
    moving: FeePolicy.LADDER_TYPE_FEE.moving,
    onsite: FeePolicy.LADDER_TYPE_FEE.onsite,
  },
  
  // 야간/심야 할증 배율
  nightSurcharge: {
    day: { start: 6, end: 19, multiplier: 1.0 },      // 주간 06~19시
    night: { start: 19, end: 22, multiplier: 1.5 },   // 야간 19~22시
    lateNight: { start: 22, end: 6, multiplier: 2.0 }, // 심야 22~익일06시
  },
  
  // 지정 발주 수수료 면제
  designatedOrderFeeExempt: true,
  
  // 환불 정책 (참조용)
  refundPolicy: RefundPolicy,
  
  // 정책 요약 (관리자용)
  policySummary: PolicySummary,
}

// GET: 단가표 및 수수료 정책 조회
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const type = searchParams.get("type") // sky, ladder, fee, all
  
  try {
    switch (type) {
      case "sky":
        return NextResponse.json({
          success: true,
          data: {
            priceTable: skyPriceTable,
            gradeTable: skyPriceGradeTable,
          }
        })
      
      case "ladder":
        return NextResponse.json({
          success: true,
          data: {
            priceTable: ladderPriceTable,
          }
        })
      
      case "fee":
        return NextResponse.json({
          success: true,
          data: feePolicyData,
        })
      
      case "all":
      default:
        return NextResponse.json({
          success: true,
          data: {
            sky: {
              priceTable: skyPriceTable,
              gradeTable: skyPriceGradeTable,
            },
            ladder: {
              priceTable: ladderPriceTable,
            },
            feePolicy: feePolicyData,
          }
        })
    }
  } catch (error) {
    return NextResponse.json(
      { success: false, error: "Failed to fetch price tables" },
      { status: 500 }
    )
  }
}
