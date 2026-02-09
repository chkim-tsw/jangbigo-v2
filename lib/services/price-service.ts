/**
 * 단가표 관리 서비스 (PriceService)
 * 
 * 역할:
 * - 스카이/사다리 단가표 조회 및 관리
 * - 가격 계산 (시간, 장비, 층수 기반)
 * - 단가 등급 판정 (구단가/중단가/신단가)
 * - 수수료 계산
 * 
 * 백엔드 연동 시:
 * - PriceApi 클래스의 메서드를 실제 API 호출로 교체
 * - 단가표는 DB에서 관리하여 관리자가 수정 가능하게
 */

import {
  skyPriceTable,
  ladderPriceTable,
  skyPriceGradeTable,
  calculateSkyPrice,
  calculateLadderOnsitePrice,
  calculateLadderMovingPrice,
  getSkyPriceRow,
  getLadderPriceRow,
  determineSkyPriceGrade,
  getSkyPriceGradeThresholds,
  calculateSkyPriceForOrder,
  calculateLadderPriceForOrder,
  parseHoursFromDuration,
  extractDaysFromWorkDuration,
  parseTonnageFromVehicleType,
  parseLengthFromVehicleType,
  type PriceGrade,
} from "@/lib/price-calculator"

import {
  SKY_PRICE_TABLE,
  LADDER_PRICE_TABLE,
  PRICE_TIER_TABLE,
  SKY_TIER_FEES,
  LADDER_TYPE_FEES,
  calculateBasePrice,
  calculateLadderBasePrice,
  determinePriceTier,
  getFeeByPriceTier,
  getPriceTierLabel,
  findPriceEntry,
  findLadderPriceEntry,
  type SkyPriceEntry,
  type LadderPriceEntry,
  type PriceTier,
  type LadderWorkType,
} from "@/lib/price-tables"

import { FeePolicy } from "@/lib/policies/matching-policy"

// ==================== 타입 정의 ====================

export interface SkyPriceRequest {
  ton: string           // 톤수 (예: "5톤", "18톤", "굴절3.5톤")
  length: number        // 길이 (예: 38, 50, 60)
  hours: number         // 작업 시간
  arrivalTime?: string  // 도착 시간 (야간 할증용)
}

export interface LadderPriceRequest {
  floor: number         // 층수
  workType: "moving" | "onSite"  // 작업 유형
  hours?: number        // 작업 시간 (현장용)
  tonnage?: string      // 짐 톤수 (이삿짐용)
  isLoadAndUnload?: boolean  // 상하차 여부
}

export interface PriceResult {
  basePrice: number     // 기본 가격 (만원)
  totalPrice: number    // 총 가격 (만원)
  priceInWon: number    // 총 가격 (원)
  nightSurcharge?: number  // 야간 할증 (만원)
}

export interface FeeResult {
  baseFee: number       // 기본 수수료 (10%)
  tierFee: number       // 등급별 추가 수수료
  typeFee: number       // 유형별 추가 수수료
  totalFee: number      // 총 수수료
}

export interface PriceTableSummary {
  sky: {
    equipmentTypes: string[]
    lengthRange: { min: number; max: number }
    priceRange: { min: number; max: number }
  }
  ladder: {
    floorRange: { min: number; max: number }
    heightRange: { min: number; max: number }
    priceRange: { min: number; max: number }
  }
}

// ==================== API 클래스 (백엔드 연동 포인트) ====================

export class PriceApi {
  private static baseUrl = "/api/price-tables"

  // 스카이 단가표 조회
  static async getSkyPriceTable(): Promise<typeof SKY_PRICE_TABLE> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    // const response = await fetch(`${this.baseUrl}/sky`)
    // return response.json()
    return SKY_PRICE_TABLE
  }

  // 사다리 단가표 조회
  static async getLadderPriceTable(): Promise<typeof LADDER_PRICE_TABLE> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    // const response = await fetch(`${this.baseUrl}/ladder`)
    // return response.json()
    return LADDER_PRICE_TABLE
  }

  // 단가 등급 기준표 조회
  static async getPriceTierTable(): Promise<typeof PRICE_TIER_TABLE> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    // const response = await fetch(`${this.baseUrl}/tiers`)
    // return response.json()
    return PRICE_TIER_TABLE
  }

  // 수수료 정책 조회
  static async getFeePolicies(): Promise<{
    baseRate: number
    skyTierFees: typeof SKY_TIER_FEES
    ladderTypeFees: typeof LADDER_TYPE_FEES
  }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    return {
      baseRate: FeePolicy.BASE_RATE,
      skyTierFees: SKY_TIER_FEES,
      ladderTypeFees: LADDER_TYPE_FEES,
    }
  }

  // 스카이 단가표 수정 (관리자용)
  static async updateSkyPriceTable(
    data: Partial<SkyPriceEntry>[]
  ): Promise<{ success: boolean }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    // const response = await fetch(`${this.baseUrl}/sky`, {
    //   method: "PUT",
    //   body: JSON.stringify(data),
    // })
    // return response.json()
    console.log("updateSkyPriceTable:", data)
    return { success: true }
  }

  // 사다리 단가표 수정 (관리자용)
  static async updateLadderPriceTable(
    data: Partial<LadderPriceEntry>[]
  ): Promise<{ success: boolean }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    console.log("updateLadderPriceTable:", data)
    return { success: true }
  }

  // 가격 계산 API (서버 사이드 계산용)
  static async calculatePrice(params: {
    equipmentType: "sky" | "ladder"
    request: SkyPriceRequest | LadderPriceRequest
  }): Promise<PriceResult> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    // const response = await fetch(`${this.baseUrl}/calculate`, {
    //   method: "POST",
    //   body: JSON.stringify(params),
    // })
    // return response.json()
    
    if (params.equipmentType === "sky") {
      const req = params.request as SkyPriceRequest
      const price = calculateSkyPrice(req.ton, req.length, req.hours)
      return {
        basePrice: price || 0,
        totalPrice: price || 0,
        priceInWon: (price || 0) * 10000,
      }
    } else {
      const req = params.request as LadderPriceRequest
      let price: number | null = null
      
      if (req.workType === "onSite") {
        price = calculateLadderOnsitePrice(req.floor, req.hours || 4)
      } else {
        price = calculateLadderMovingPrice(
          req.floor,
          req.tonnage || "1톤",
          req.isLoadAndUnload
        )
      }
      
      return {
        basePrice: price || 0,
        totalPrice: price || 0,
        priceInWon: (price || 0) * 10000,
      }
    }
  }
}

// ==================== PriceService 메인 클래스 ====================

export const PriceService = {
  // -------------------- 스카이 가격 관련 --------------------
  
  // 스카이 가격 계산
  calculateSkyPrice: (ton: string, length: number, hours: number): number | null => {
    return calculateSkyPrice(ton, length, hours)
  },

  // 스카이 가격 상세 조회
  getSkyPriceRow: (ton: string, length: number) => {
    return getSkyPriceRow(ton, length)
  },

  // 스카이 발주용 가격 계산 (통합)
  calculateSkyPriceForOrder: (
    vehicleType: string,
    workDuration: string,
    arrivalTime?: string
  ) => {
    return calculateSkyPriceForOrder(vehicleType, workDuration, arrivalTime)
  },

  // 스카이 단가 등급 판정
  determineSkyPriceGrade: (
    ton: string,
    length: number,
    hours: number,
    priceInWon: number
  ) => {
    return determineSkyPriceGrade(ton, length, hours, priceInWon)
  },

  // 스카이 단가 등급 기준 조회
  getSkyPriceGradeThresholds: (ton: string, length: number, hours: number) => {
    return getSkyPriceGradeThresholds(ton, length, hours)
  },

  // -------------------- 사다리 가격 관련 --------------------
  
  // 사다리 현장 가격 계산
  calculateLadderOnsitePrice: (
    floor: number,
    hours: number,
    isPackage: boolean = false
  ): number | null => {
    return calculateLadderOnsitePrice(floor, hours, isPackage)
  },

  // 사다리 이삿짐 가격 계산
  calculateLadderMovingPrice: (
    floor: number,
    tonnage: string,
    isLoadAndUnload: boolean = false
  ): number | null => {
    return calculateLadderMovingPrice(floor, tonnage, isLoadAndUnload)
  },

  // 사다리 가격 상세 조회
  getLadderPriceRow: (floor: number) => {
    return getLadderPriceRow(floor)
  },

  // 사다리 발주용 가격 계산 (통합)
  calculateLadderPriceForOrder: (
    floor: number | string,
    workType: "moving" | "onSite",
    duration: string,
    tonnage?: string
  ) => {
    return calculateLadderPriceForOrder(floor, workType, duration, tonnage)
  },

  // -------------------- 수수료 계산 --------------------
  
  // 스카이 수수료 계산
  // overrideTier: 외부에서 단가 등급을 직접 전달하면 그 값 사용 (야간 할증 제외한 기본가 기준 판정용)
  calculateSkyFee: (
    priceInWon: number,
    ton: string,
    length: number,
    hours: number,
    overrideTier?: "old" | "mid" | "new"
  ): FeeResult => {
    const baseFee = Math.round(priceInWon * FeePolicy.BASE_RATE)
    
    let tierFee = FeePolicy.SKY_TIER_FEE.mid
    if (overrideTier) {
      // 외부에서 전달된 단가 등급 사용 (야간 할증 제외 기본가 기준)
      tierFee = FeePolicy.SKY_TIER_FEE[overrideTier]
    } else {
      // 자동 판정 (priceInWon 기준)
      const grade = determineSkyPriceGrade(ton, length, hours, priceInWon)
      if (grade) {
        if (grade.grade === "구단가") tierFee = FeePolicy.SKY_TIER_FEE.old
        else if (grade.grade === "신단가") tierFee = FeePolicy.SKY_TIER_FEE.new
      }
    }

    return {
      baseFee,
      tierFee,
      typeFee: 0,
      totalFee: baseFee + tierFee,
    }
  },

  // 사다리 수수료 계산
  calculateLadderFee: (
    priceInWon: number,
    workType: "moving" | "onSite"
  ): FeeResult => {
    const baseFee = Math.round(priceInWon * FeePolicy.BASE_RATE)
    const typeFee = workType === "moving" 
      ? FeePolicy.LADDER_TYPE_FEE.moving 
      : FeePolicy.LADDER_TYPE_FEE.onsite

    return {
      baseFee,
      tierFee: 0,
      typeFee,
      totalFee: baseFee + typeFee,
    }
  },

  // -------------------- 단가표 조회 --------------------
  
  // 전체 스카이 단가표
  getSkyPriceTable: () => skyPriceTable,
  
  // 전체 사다리 단가표
  getLadderPriceTable: () => ladderPriceTable,
  
  // 스카이 단가 등급 기준표
  getSkyPriceGradeTable: () => skyPriceGradeTable,

  // 단가표 요약 정보
  getPriceTableSummary: (): PriceTableSummary => {
    const skyLengths = skyPriceTable.flatMap(r => r.lengths)
    const skyPrices = skyPriceTable.map(r => r.fullDay)
    const ladderFloors = ladderPriceTable.map(r => r.floorMax)
    const ladderHeights = ladderPriceTable.map(r => r.height)
    const ladderPrices = ladderPriceTable.map(r => r.onsite.hour8)

    return {
      sky: {
        equipmentTypes: [...new Set(skyPriceTable.map(r => r.ton))],
        lengthRange: { min: Math.min(...skyLengths), max: Math.max(...skyLengths) },
        priceRange: { min: Math.min(...skyPrices), max: Math.max(...skyPrices) },
      },
      ladder: {
        floorRange: { min: 2, max: Math.max(...ladderFloors) },
        heightRange: { min: Math.min(...ladderHeights), max: Math.max(...ladderHeights) },
        priceRange: { min: Math.min(...ladderPrices), max: Math.max(...ladderPrices) },
      },
    }
  },

  // -------------------- 유틸리티 --------------------
  
  // 작업 시간 파싱
  parseHoursFromDuration,
  
  // 다일 발주 일수 추출
  extractDaysFromWorkDuration,
  
  // 차종에서 톤수 추출
  parseTonnageFromVehicleType,
  
  // 차종에서 길이 추출
  parseLengthFromVehicleType,

  // 가격 포맷팅 (만원 -> 원)
  formatPriceToWon: (priceInMan: number): string => {
    return `${(priceInMan * 10000).toLocaleString()}원`
  },

  // 가격 포맷팅 (원 -> 만원)
  formatPriceToMan: (priceInWon: number): string => {
    const man = priceInWon / 10000
    return man >= 1 ? `${man}만원` : `${priceInWon.toLocaleString()}원`
  },
}

// Re-export 타입
export type { PriceGrade, PriceTier, LadderWorkType, SkyPriceEntry, LadderPriceEntry }

export default PriceService
