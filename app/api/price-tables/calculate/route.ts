import { NextResponse } from "next/server"
import {
  calculateSkyPrice,
  calculateSkyPriceWithNightSurcharge,
  determineSkyPriceGrade,
  determineSkyPriceGradeWithSurcharge,
  calculateLadderOnsitePrice,
  calculateLadderMovingPrice,
  parseHoursFromDuration,
  parseLengthToNumber,
  getTotalSurchargeMultiplier,
} from "@/lib/price-calculator"
import { feePolicyData } from "@/app/api/price-tables/route"

// 가격 계산 API
// POST: 가격 및 수수료 계산

interface SkyCalculateRequest {
  type: "sky"
  ton: string           // 톤수 (예: "5톤", "18톤")
  length: number | string // 길이 (예: 38, "38M")
  hours: number | string  // 작업시간 (예: 8, "8시간", "하루")
  price?: number          // 발주금액 (원) - 등급 판정용
  arrivalTime?: string    // 도착시간 (예: "08:00") - 야간할증용
}

interface LadderMovingCalculateRequest {
  type: "ladder-moving"
  floor: number | string  // 층수 (예: 10, "10층")
  tonnage: string         // 톤수 (예: "5톤", "10톤")
  isLoadAndUnload?: boolean // 상·하차 여부
}

interface LadderOnsiteCalculateRequest {
  type: "ladder-onsite"
  floor: number | string  // 층수 (예: 10, "10층")
  hours: number | string  // 작업시간 (예: 4, "4시간", "반나절")
}

type CalculateRequest = SkyCalculateRequest | LadderMovingCalculateRequest | LadderOnsiteCalculateRequest

export async function POST(request: Request) {
  try {
    const body: CalculateRequest = await request.json()
    
    switch (body.type) {
      case "sky": {
        const { ton, length, hours, price, arrivalTime } = body
        
        // 길이 파싱
        const lengthNum = typeof length === "string" ? parseLengthToNumber(length) : length
        
        // 시간 파싱
        const hoursNum = typeof hours === "string" ? parseHoursFromDuration(hours) : hours
        
        // 기본 가격 계산
        let basePrice = calculateSkyPrice(ton, lengthNum, hoursNum)
        if (basePrice === null) {
          return NextResponse.json({
            success: false,
            error: "Invalid equipment configuration"
          }, { status: 400 })
        }
        
        // 야간/심야 할증 계산
        let priceWithSurcharge = basePrice
        let surchargeBreakdown = null
        
        if (arrivalTime) {
          const result = calculateSkyPriceWithNightSurcharge(ton, lengthNum, arrivalTime, hoursNum)
          if (result) {
            priceWithSurcharge = result.totalPrice
            surchargeBreakdown = result.breakdown
          }
        }
        
        // 등급 판정 (가격이 제공된 경우)
        let gradeResult = null
        if (price !== undefined) {
          if (arrivalTime) {
            gradeResult = determineSkyPriceGradeWithSurcharge(ton, lengthNum, hoursNum, price, arrivalTime)
          } else {
            gradeResult = determineSkyPriceGrade(ton, lengthNum, hoursNum, price)
          }
        }
        
        // 수수료 계산
        const tierFee = gradeResult 
          ? feePolicyData.skyTierFees[gradeResult.grade === "구단가" ? "old" : gradeResult.grade === "중단가" ? "mid" : "new"]
          : feePolicyData.skyTierFees.mid
        
        const baseFee = Math.round((price || basePrice * 10000) * feePolicyData.baseRate)
        const totalFee = baseFee + tierFee
        
        return NextResponse.json({
          success: true,
          data: {
            basePrice,              // 기본 가격 (만원)
            priceWithSurcharge,     // 할증 적용 가격 (만원)
            surchargeBreakdown,     // 할증 상세
            grade: gradeResult,     // 등급 판정 결과
            fee: {
              baseFee,              // 기본 수수료 (10%)
              tierFee,              // 등급별 추가 수수료
              totalFee,             // 총 수수료
            }
          }
        })
      }
      
      case "ladder-moving": {
        const { floor, tonnage, isLoadAndUnload = false } = body
        
        // 층수 파싱
        const floorNum = typeof floor === "string" 
          ? parseInt(floor.replace(/[^0-9]/g, ""), 10) 
          : floor
        
        // 가격 계산
        const basePrice = calculateLadderMovingPrice(floorNum, tonnage, isLoadAndUnload)
        if (basePrice === null) {
          return NextResponse.json({
            success: false,
            error: "Invalid floor or tonnage"
          }, { status: 400 })
        }
        
        // 수수료 계산
        const baseFee = Math.round(basePrice * 10000 * feePolicyData.baseRate)
        const typeFee = feePolicyData.ladderTypeFees.moving
        const totalFee = baseFee + typeFee
        
        return NextResponse.json({
          success: true,
          data: {
            basePrice,              // 기본 가격 (만원)
            isDoubled: isLoadAndUnload, // 2배 적용 여부
            fee: {
              baseFee,              // 기본 수수료 (10%)
              typeFee,              // 유형별 추가 수수료
              totalFee,             // 총 수수료
            }
          }
        })
      }
      
      case "ladder-onsite": {
        const { floor, hours } = body
        
        // 층수 파싱
        const floorNum = typeof floor === "string" 
          ? parseInt(floor.replace(/[^0-9]/g, ""), 10) 
          : floor
        
        // 시간 파싱
        const hoursNum = typeof hours === "string" ? parseHoursFromDuration(hours) : hours
        
        // 가격 계산
        const basePrice = calculateLadderOnsitePrice(floorNum, hoursNum)
        if (basePrice === null) {
          return NextResponse.json({
            success: false,
            error: "Invalid floor or hours"
          }, { status: 400 })
        }
        
        // 수수료 계산
        const baseFee = Math.round(basePrice * 10000 * feePolicyData.baseRate)
        const typeFee = feePolicyData.ladderTypeFees.onsite
        const totalFee = baseFee + typeFee
        
        return NextResponse.json({
          success: true,
          data: {
            basePrice,              // 기본 가격 (만원)
            fee: {
              baseFee,              // 기본 수수료 (10%)
              typeFee,              // 유형별 추가 수수료
              totalFee,             // 총 수수료
            }
          }
        })
      }
      
      default:
        return NextResponse.json({
          success: false,
          error: "Invalid calculation type"
        }, { status: 400 })
    }
  } catch (error) {
    console.error("[v0] Price calculation error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to calculate price" },
      { status: 500 }
    )
  }
}
