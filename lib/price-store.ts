"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"

// ==================== 타입 정의 ====================

// 스카이 단가표 엔트리
export interface SkyPriceEntry {
  id: string
  equipment: string         // 장비/차종 (예: "1톤", "5톤", "18톤", "굴절3.5톤")
  lengths: number[]         // 길이 옵션들 (M 단위, 예: [16, 18, 20, 21])
  prices: {
    basic: number           // 기본(1시간 이하) - 만원 단위
    halfDay: number         // 반나절(1~4시간) - 만원 단위
    hour5: number           // 5시간 - 만원 단위
    fullDay: number         // 하루(5~8시간) - 만원 단위
    extraHour: number       // 추가1시간 - 만원 단위
    monthly: number         // 월대 - 만원 단위
  }
  // 가격 등급 기준 (원 단위)
  gradeThresholds: {
    basic: { maxOld: number; maxMid: number }
    halfDay: { maxOld: number; maxMid: number }
    hour5: { maxOld: number; maxMid: number }
    fullDay: { maxOld: number; maxMid: number }
  }
}

// 사다리 단가표 엔트리
export interface LadderPriceEntry {
  id: string
  floor: string             // 층수 표시 (예: "2~5층", "14층")
  floorMin: number          // 최소 층수
  floorMax: number          // 최대 층수
  height: number            // 높이(M)
  onsite: {                 // 현장 작업
    hour1: number           // 기본(1시간) - 만원 단위
    hour4: number           // 반나절(4시간) - 만원 단위
    hour8: number           // 하루(8시간) - 만원 단위
    extraHour: number       // 추가1시간 - 만원 단위
  }
  moving: {                 // 이삿짐 (톤수별) - 만원 단위
    "1톤": number
    "5톤": number
    "6톤": number
    "7.5톤": number
    "10톤": number
    "12.5톤": number
    "15톤": number
    "17.5톤": number
    "20톤": number
  }
}

// 수수료 설정
export interface FeeSettings {
  sky: {
    new: number             // 신단가 수수료 (원)
    mid: number             // 중단가 수수료 (원)
    old: number             // 구단가 수수료 (원)
  }
  ladder: {
    onsite: number          // 현장 수수료 (원)
    moving: number          // 이삿짐 수수료 (원)
  }
}

// 가격 등급
export type PriceGrade = "old" | "mid" | "new"

// 수정 로그
export interface PriceChangeLog {
  id: string
  type: "sky" | "ladder" | "fee"
  entryId: string
  field: string
  oldValue: number
  newValue: number
  changedBy: string         // 회원 ID
  changedByName: string     // 회원 이름
  changedAt: string
}

// ==================== 시간 계산 유틸리티 ====================

/**
 * 도착시간과 작업시간을 기반으로 실제 작업 시간대 계산
 * @param arrivalTime 도착 예정 시간 (예: "09:00", "14:30")
 * @param workHours 작업 시간 (시간 단위)
 * @returns 시간대별 시간 분배
 */
export function calculateWorkTimeDistribution(
  arrivalTime: string,
  workHours: number
): {
  dayHours: number       // 주간 시간 (06:00~19:00)
  nightHours: number     // 야간 시간 (19:00~00:00)
  lateNightHours: number // 심야 시간 (00:00~06:00)
  totalHours: number
  priceCategory: "basic" | "halfDay" | "hour5" | "fullDay" | "extended"
} {
  // 도착시간 파싱
  const [hours, minutes] = arrivalTime.split(":").map(Number)
  const startMinutes = hours * 60 + (minutes || 0)
  const endMinutes = startMinutes + workHours * 60
  
  let dayHours = 0
  let nightHours = 0
  let lateNightHours = 0
  
  // 시간대 기준 (분 단위)
  const DAY_START = 6 * 60      // 06:00
  const NIGHT_START = 19 * 60   // 19:00
  const MIDNIGHT = 24 * 60      // 24:00
  
  // 시간대별 분배 계산
  for (let t = startMinutes; t < endMinutes; t += 60) {
    const currentHour = t % MIDNIGHT
    
    if (currentHour >= DAY_START && currentHour < NIGHT_START) {
      dayHours++
    } else if (currentHour >= NIGHT_START || currentHour < DAY_START) {
      if (currentHour >= NIGHT_START) {
        nightHours++
      } else {
        lateNightHours++
      }
    }
  }
  
  // 가격 카테고리 결정
  let priceCategory: "basic" | "halfDay" | "hour5" | "fullDay" | "extended"
  if (workHours <= 1) {
    priceCategory = "basic"
  } else if (workHours <= 4) {
    priceCategory = "halfDay"
  } else if (workHours === 5) {
    priceCategory = "hour5"
  } else if (workHours <= 8) {
    priceCategory = "fullDay"
  } else {
    priceCategory = "extended"
  }
  
  return {
    dayHours,
    nightHours,
    lateNightHours,
    totalHours: workHours,
    priceCategory
  }
}

/**
 * 작업시간 문자열을 시간(숫자)으로 변환
 */
export function parseWorkDuration(duration: string): number {
  if (!duration) return 4 // 기본값: 반나절
  
  // 일 단위
  const dayMatch = duration.match(/(\d+)\s*일/)
  if (dayMatch) return parseInt(dayMatch[1], 10) * 8
  
  // 월대
  if (duration.includes("월대") || duration.includes("월")) return 8 * 22
  
  // 반나절/오전/오후
  if (duration.includes("반나절") || duration.includes("반일") || 
      duration === "오전" || duration === "오후") return 4
  
  // 하루
  if (duration.includes("하루") || duration.includes("8시간")) return 8
  
  // 시간 단위
  const hourMatch = duration.match(/(\d+)\s*시간/)
  if (hourMatch) return parseInt(hourMatch[1], 10)
  
  return 4 // 기본값
}

// ==================== 초기 데이터 ====================

const initialSkyPrices: SkyPriceEntry[] = [
  { 
    id: "sky-001", equipment: "1톤", lengths: [16, 18, 20, 21],
    prices: { basic: 30, halfDay: 40, hour5: 50, fullDay: 60, extraHour: 10, monthly: 1200 },
    gradeThresholds: { 
      basic: { maxOld: 249999, maxMid: 299999 },
      halfDay: { maxOld: 349999, maxMid: 399999 },
      hour5: { maxOld: 449999, maxMid: 499999 },
      fullDay: { maxOld: 549999, maxMid: 599999 }
    }
  },
  { 
    id: "sky-002", equipment: "2.5톤", lengths: [22, 24, 25],
    prices: { basic: 30, halfDay: 40, hour5: 50, fullDay: 60, extraHour: 10, monthly: 1200 },
    gradeThresholds: { 
      basic: { maxOld: 249999, maxMid: 299999 },
      halfDay: { maxOld: 349999, maxMid: 399999 },
      hour5: { maxOld: 449999, maxMid: 499999 },
      fullDay: { maxOld: 549999, maxMid: 599999 }
    }
  },
  { 
    id: "sky-003", equipment: "3.5톤", lengths: [26, 28, 30, 32, 34],
    prices: { basic: 30, halfDay: 40, hour5: 50, fullDay: 60, extraHour: 10, monthly: 1200 },
    gradeThresholds: { 
      basic: { maxOld: 249999, maxMid: 299999 },
      halfDay: { maxOld: 349999, maxMid: 399999 },
      hour5: { maxOld: 449999, maxMid: 499999 },
      fullDay: { maxOld: 549999, maxMid: 599999 }
    }
  },
  { 
    id: "sky-004", equipment: "5톤", lengths: [38, 40, 45],
    prices: { basic: 40, halfDay: 50, hour5: 60, fullDay: 70, extraHour: 10, monthly: 1400 },
    gradeThresholds: { 
      basic: { maxOld: 349999, maxMid: 399999 },       // 중단가 35~40만 (변경)
      halfDay: { maxOld: 449999, maxMid: 499999 },     // 중단가 45~50만 (변경)
      hour5: { maxOld: 549999, maxMid: 649999 },
      fullDay: { maxOld: 649999, maxMid: 699999 }
    }
  },
  { 
    id: "sky-005", equipment: "5톤", lengths: [50, 54],
    prices: { basic: 50, halfDay: 70, hour5: 100, fullDay: 100, extraHour: 15, monthly: 1700 },
    gradeThresholds: { 
      basic: { maxOld: 449999, maxMid: 499999 },       // 중단가 45~50만, 신단가 50만~ (변경)
      halfDay: { maxOld: 649999, maxMid: 699999 },     // 중단가 65~70만, 신단가 70만~ (변경)
      hour5: { maxOld: 899999, maxMid: 999999 },
      fullDay: { maxOld: 899999, maxMid: 999999 }
    }
  },
  { 
    id: "sky-006", equipment: "18톤", lengths: [58, 60],
    prices: { basic: 90, halfDay: 90, hour5: 120, fullDay: 120, extraHour: 20, monthly: 2000 },
    gradeThresholds: { 
      basic: { maxOld: 849999, maxMid: 899999 },       // 중단가 85~90만, 신단가 90만~ (변경)
      halfDay: { maxOld: 849999, maxMid: 899999 },     // 중단가 85~90만, 신단가 90만~ (변경)
      hour5: { maxOld: 1099999, maxMid: 1199999 },
      fullDay: { maxOld: 1099999, maxMid: 1199999 }
    }
  },
  { 
    id: "sky-007", equipment: "18톤", lengths: [65, 70],
    prices: { basic: 120, halfDay: 120, hour5: 150, fullDay: 150, extraHour: 25, monthly: 2200 },
    gradeThresholds: { 
      basic: { maxOld: 999999, maxMid: 1199999 },       // 중단가 100~120만, 신단가 120만~ (변경)
      halfDay: { maxOld: 999999, maxMid: 1199999 },     // 중단가 100~120만, 신단가 120만~ (변경)
      hour5: { maxOld: 1299999, maxMid: 1499999 },
      fullDay: { maxOld: 1299999, maxMid: 1499999 }
    }
  },
  { 
    id: "sky-008", equipment: "19톤", lengths: [75],
    prices: { basic: 130, halfDay: 130, hour5: 180, fullDay: 180, extraHour: 25, monthly: 2800 },
    gradeThresholds: { 
      basic: { maxOld: 1099999, maxMid: 1299999 },     // 중단가 110~130만, 신단가 130만~ (변경)
      halfDay: { maxOld: 1099999, maxMid: 1299999 },   // 중단가 110~130만, 신단가 130만~ (변경)
      hour5: { maxOld: 1599999, maxMid: 1799999 },
      fullDay: { maxOld: 1599999, maxMid: 1799999 }
    }
  },
  { 
    id: "sky-009", equipment: "굴절3.5톤", lengths: [28],
    prices: { basic: 70, halfDay: 70, hour5: 90, fullDay: 90, extraHour: 20, monthly: 1800 },
    gradeThresholds: { 
      basic: { maxOld: 599999, maxMid: 699999 },       // 중단가 60~70만, 신단가 70만~ (변경)
      halfDay: { maxOld: 599999, maxMid: 699999 },     // 중단가 60~70만, 신단가 70만~ (변경)
      hour5: { maxOld: 799999, maxMid: 899999 },
      fullDay: { maxOld: 799999, maxMid: 899999 }
    }
  },
  { 
    id: "sky-010", equipment: "굴절5톤", lengths: [40, 45],
    prices: { basic: 100, halfDay: 100, hour5: 120, fullDay: 120, extraHour: 30, monthly: 2400 },
    gradeThresholds: { 
      basic: { maxOld: 849999, maxMid: 999999 },       // 중단가 85~100만, 신단가 100만~ (변경)
      halfDay: { maxOld: 849999, maxMid: 999999 },     // 중단가 85~100만, 신단가 100만~ (변경)
      hour5: { maxOld: 1099999, maxMid: 1199999 },
      fullDay: { maxOld: 1099999, maxMid: 1199999 }
    }
  },
  { 
    id: "sky-011", equipment: "굴절60M", lengths: [60],
    prices: { basic: 250, halfDay: 250, hour5: 250, fullDay: 250, extraHour: 40, monthly: 4000 },
    gradeThresholds: { 
      basic: { maxOld: 2299999, maxMid: 2499999 },     // 중단가 230~250만, 신단가 250만~ (변경)
      halfDay: { maxOld: 2299999, maxMid: 2499999 },   // 중단가 230~250만, 신단가 250만~ (변경)
      hour5: { maxOld: 2299999, maxMid: 2499999 },
      fullDay: { maxOld: 2299999, maxMid: 2499999 }
    }
  },
  { 
    id: "sky-012", equipment: "굴절70M", lengths: [70],
    prices: { basic: 350, halfDay: 350, hour5: 350, fullDay: 350, extraHour: 50, monthly: 5000 },
    gradeThresholds: { 
      basic: { maxOld: 3299999, maxMid: 3499999 },
      halfDay: { maxOld: 3299999, maxMid: 3499999 },
      hour5: { maxOld: 3299999, maxMid: 3499999 },
      fullDay: { maxOld: 3299999, maxMid: 3499999 }
    }
  },
]

const initialLadderPrices: LadderPriceEntry[] = [
  { id: "ldr-001", floor: "2~5층", floorMin: 2, floorMax: 5, height: 13, 
    onsite: { hour1: 12, hour4: 35, hour8: 55, extraHour: 8 }, 
    moving: { "1톤": 12, "5톤": 15, "6톤": 18, "7.5톤": 21, "10톤": 24, "12.5톤": 27, "15톤": 30, "17.5톤": 33, "20톤": 36 } },
  { id: "ldr-002", floor: "6~7층", floorMin: 6, floorMax: 7, height: 18, 
    onsite: { hour1: 13, hour4: 35, hour8: 55, extraHour: 8 }, 
    moving: { "1톤": 13, "5톤": 16, "6톤": 19, "7.5톤": 22, "10톤": 25, "12.5톤": 28, "15톤": 31, "17.5톤": 34, "20톤": 37 } },
  { id: "ldr-003", floor: "8~9층", floorMin: 8, floorMax: 9, height: 23, 
    onsite: { hour1: 14, hour4: 40, hour8: 60, extraHour: 9 }, 
    moving: { "1톤": 14, "5톤": 17, "6톤": 20, "7.5톤": 23, "10톤": 26, "12.5톤": 29, "15톤": 32, "17.5톤": 35, "20톤": 38 } },
  { id: "ldr-004", floor: "10~11층", floorMin: 10, floorMax: 11, height: 28, 
    onsite: { hour1: 15, hour4: 45, hour8: 65, extraHour: 10 }, 
    moving: { "1톤": 15, "5톤": 18, "6톤": 21, "7.5톤": 24, "10톤": 27, "12.5톤": 30, "15톤": 33, "17.5톤": 36, "20톤": 39 } },
  { id: "ldr-005", floor: "12~13층", floorMin: 12, floorMax: 13, height: 33, 
    onsite: { hour1: 16, hour4: 45, hour8: 65, extraHour: 10 }, 
    moving: { "1톤": 16, "5톤": 19, "6톤": 22, "7.5톤": 25, "10톤": 28, "12.5톤": 31, "15톤": 34, "17.5톤": 37, "20톤": 40 } },
  { id: "ldr-006", floor: "14층", floorMin: 14, floorMax: 14, height: 35, 
    onsite: { hour1: 17, hour4: 45, hour8: 65, extraHour: 10 }, 
    moving: { "1톤": 17, "5톤": 20, "6톤": 23, "7.5톤": 26, "10톤": 29, "12.5톤": 32, "15톤": 35, "17.5톤": 38, "20톤": 41 } },
  { id: "ldr-007", floor: "15층", floorMin: 15, floorMax: 15, height: 38, 
    onsite: { hour1: 18, hour4: 50, hour8: 70, extraHour: 11 }, 
    moving: { "1톤": 18, "5톤": 21, "6톤": 24, "7.5톤": 27, "10톤": 30, "12.5톤": 33, "15톤": 36, "17.5톤": 39, "20톤": 42 } },
  { id: "ldr-008", floor: "16층", floorMin: 16, floorMax: 16, height: 40, 
    onsite: { hour1: 19, hour4: 50, hour8: 70, extraHour: 11 }, 
    moving: { "1톤": 19, "5톤": 22, "6톤": 25, "7.5톤": 28, "10톤": 31, "12.5톤": 34, "15톤": 37, "17.5톤": 40, "20톤": 43 } },
  { id: "ldr-009", floor: "17층", floorMin: 17, floorMax: 17, height: 43, 
    onsite: { hour1: 20, hour4: 50, hour8: 70, extraHour: 11 }, 
    moving: { "1톤": 20, "5톤": 23, "6톤": 26, "7.5톤": 29, "10톤": 32, "12.5톤": 35, "15톤": 38, "17.5톤": 41, "20톤": 44 } },
  { id: "ldr-010", floor: "18층", floorMin: 18, floorMax: 18, height: 45, 
    onsite: { hour1: 22, hour4: 60, hour8: 80, extraHour: 12 }, 
    moving: { "1톤": 22, "5톤": 25, "6톤": 28, "7.5톤": 31, "10톤": 34, "12.5톤": 37, "15톤": 40, "17.5톤": 43, "20톤": 46 } },
  { id: "ldr-011", floor: "19층", floorMin: 19, floorMax: 19, height: 48, 
    onsite: { hour1: 24, hour4: 60, hour8: 80, extraHour: 12 }, 
    moving: { "1톤": 23, "5톤": 26, "6톤": 29, "7.5톤": 32, "10톤": 35, "12.5톤": 39, "15톤": 42, "17.5톤": 45, "20톤": 48 } },
  { id: "ldr-012", floor: "20층", floorMin: 20, floorMax: 20, height: 50, 
    onsite: { hour1: 26, hour4: 60, hour8: 80, extraHour: 12 }, 
    moving: { "1톤": 25, "5톤": 28, "6톤": 31, "7.5톤": 34, "10톤": 37, "12.5톤": 41, "15톤": 44, "17.5톤": 47, "20톤": 50 } },
  { id: "ldr-013", floor: "21층", floorMin: 21, floorMax: 21, height: 53, 
    onsite: { hour1: 29, hour4: 65, hour8: 90, extraHour: 13 }, 
    moving: { "1톤": 28, "5톤": 31, "6톤": 34, "7.5톤": 37, "10톤": 40, "12.5톤": 47, "15톤": 50, "17.5톤": 53, "20톤": 56 } },
  { id: "ldr-014", floor: "22층", floorMin: 22, floorMax: 22, height: 55, 
    onsite: { hour1: 32, hour4: 65, hour8: 90, extraHour: 13 }, 
    moving: { "1톤": 31, "5톤": 34, "6톤": 37, "7.5톤": 40, "10톤": 43, "12.5톤": 50, "15톤": 53, "17.5톤": 56, "20톤": 59 } },
  { id: "ldr-015", floor: "23층", floorMin: 23, floorMax: 23, height: 58, 
    onsite: { hour1: 35, hour4: 65, hour8: 90, extraHour: 13 }, 
    moving: { "1톤": 34, "5톤": 37, "6톤": 40, "7.5톤": 43, "10톤": 46, "12.5톤": 53, "15톤": 56, "17.5톤": 59, "20톤": 62 } },
  { id: "ldr-016", floor: "24층", floorMin: 24, floorMax: 24, height: 61, 
    onsite: { hour1: 40, hour4: 75, hour8: 100, extraHour: 15 }, 
    moving: { "1톤": 38, "5톤": 40, "6톤": 43, "7.5톤": 46, "10톤": 49, "12.5톤": 56, "15톤": 59, "17.5톤": 62, "20톤": 65 } },
  { id: "ldr-017", floor: "25층", floorMin: 25, floorMax: 25, height: 65, 
    onsite: { hour1: 45, hour4: 80, hour8: 110, extraHour: 16 }, 
    moving: { "1톤": 41, "5톤": 43, "6톤": 46, "7.5톤": 49, "10톤": 52, "12.5톤": 59, "15톤": 62, "17.5톤": 65, "20톤": 68 } },
]

const initialFeeSettings: FeeSettings = {
  sky: { new: 20000, mid: 10000, old: 0 },
  ladder: { onsite: 5000, moving: 3000 }
}

// ==================== Store 인터페이스 ====================

interface PriceStore {
  // 데이터
  skyPrices: SkyPriceEntry[]
  ladderPrices: LadderPriceEntry[]
  feeSettings: FeeSettings
  changeLogs: PriceChangeLog[]
  
  // 스카이 단가 조회
  getSkyPrice: (equipment: string, length: number) => SkyPriceEntry | null
  getSkyPriceByEquipment: (equipment: string) => SkyPriceEntry[]
  
  // 스카이 가격 계산 (도착시간 + 작업시간 기반)
  calculateSkyPrice: (
    equipment: string, 
    length: number, 
    arrivalTime: string, 
    workDuration: string
  ) => {
    basePrice: number
    totalPrice: number
    workHours: number
    priceCategory: string
    timeDistribution: { dayHours: number; nightHours: number; lateNightHours: number }
  } | null
  
  // 스카이 가격 등급 판정
  determineSkyGrade: (
    equipment: string, 
    length: number, 
    workHours: number, 
    price: number
  ) => { grade: PriceGrade; label: string; fee: number } | null
  
  // 사다리 단가 조회
  getLadderPrice: (floor: number) => LadderPriceEntry | null
  getLadderPriceByHeight: (height: number) => LadderPriceEntry | null
  
  // 사다리 가격 계산 (도착시간 + 작업시간 기반)
  calculateLadderOnsitePrice: (
    floor: number,
    arrivalTime: string,
    workDuration: string
  ) => {
    basePrice: number
    totalPrice: number
    workHours: number
    priceCategory: string
  } | null
  
  calculateLadderMovingPrice: (
    floor: number,
    tonnage: string,
    isLoadAndUnload?: boolean
  ) => number | null
  
  // 수수료 조회
  getSkyFee: (grade: PriceGrade) => number
  getLadderFee: (type: "onsite" | "moving") => number
  
  // 관리자 기능: 단가 ���정
  updateSkyPrice: (id: string, updates: Partial<SkyPriceEntry["prices"]>, adminId: string, adminName: string) => void
  updateLadderPrice: (id: string, updates: Partial<LadderPriceEntry["onsite"]>, adminId: string, adminName: string) => void
  updateFeeSettings: (updates: Partial<FeeSettings>, adminId: string, adminName: string) => void
  
  // 로그 조회
  getChangeLogs: (type?: "sky" | "ladder" | "fee") => PriceChangeLog[]
}

// ==================== Store 구현 ====================

export const usePriceStore = create<PriceStore>()(
  persist(
    (set, get) => ({
      skyPrices: initialSkyPrices,
      ladderPrices: initialLadderPrices,
      feeSettings: initialFeeSettings,
      changeLogs: [],
      
      // 스카이 단가 조회
      getSkyPrice: (equipment: string, length: number) => {
        return get().skyPrices.find(
          e => e.equipment === equipment && e.lengths.includes(length)
        ) || null
      },
      
      getSkyPriceByEquipment: (equipment: string) => {
        return get().skyPrices.filter(e => e.equipment === equipment)
      },
      
      // 스카이 가격 계산 (도착시간 + 작업시간 기반)
      calculateSkyPrice: (equipment, length, arrivalTime, workDuration) => {
        const entry = get().getSkyPrice(equipment, length)
        if (!entry) return null
        
        // 작업시간 파싱
        const workHours = parseWorkDuration(workDuration)
        
        // 시간대별 분배 계산
        const timeDistribution = calculateWorkTimeDistribution(arrivalTime, workHours)
        
        // 기본 가격 결정
        let basePrice: number
        if (workHours <= 1) {
          basePrice = entry.prices.basic
        } else if (workHours <= 4) {
          basePrice = entry.prices.halfDay
        } else if (workHours === 5) {
          basePrice = entry.prices.hour5
        } else if (workHours <= 8) {
          basePrice = entry.prices.fullDay
        } else {
          // 8시간 초과
          const extraHours = workHours - 8
          basePrice = entry.prices.fullDay + (extraHours * entry.prices.extraHour)
        }
        
        // 야간/심야 할증 적용 (야간 1.5배, 심야 2배 - 해당 시간 비율만큼)
        const nightSurcharge = timeDistribution.nightHours * 0.5 * (basePrice / workHours)
        const lateNightSurcharge = timeDistribution.lateNightHours * 1.0 * (basePrice / workHours)
        const totalPrice = basePrice + nightSurcharge + lateNightSurcharge
        
        return {
          basePrice,
          totalPrice: Math.round(totalPrice),
          workHours,
          priceCategory: timeDistribution.priceCategory,
          timeDistribution: {
            dayHours: timeDistribution.dayHours,
            nightHours: timeDistribution.nightHours,
            lateNightHours: timeDistribution.lateNightHours
          }
        }
      },
      
// 스카이 가격 등급 판정
      determineSkyGrade: (equipment, length, workHours, price) => {
  const entry = get().getSkyPrice(equipment, length)
  if (!entry) return null
  
  // 시간에 따른 기준 선택
  let thresholds: { maxOld: number; maxMid: number }
  if (workHours <= 1) {
  thresholds = entry.gradeThresholds.basic
  } else if (workHours <= 4) {
  thresholds = entry.gradeThresholds.halfDay
  } else if (workHours === 5) {
  thresholds = entry.gradeThresholds.hour5
  } else if (workHours <= 8) {
  thresholds = entry.gradeThresholds.fullDay
  } else {
  thresholds = entry.gradeThresholds.fullDay
  }
        
        // 가격을 원 단위로 변환 (만원 단위로 입력된 경우)
        const priceInWon = price < 10000 ? price * 10000 : price
        
        const { sky } = get().feeSettings
        
        if (priceInWon <= thresholds.maxOld) {
          return { grade: "old" as PriceGrade, label: "구단가", fee: sky.old }
        } else if (priceInWon <= thresholds.maxMid) {
          return { grade: "mid" as PriceGrade, label: "중단가", fee: sky.mid }
        } else {
          return { grade: "new" as PriceGrade, label: "신단가", fee: sky.new }
        }
      },
      
      // 사다리 단가 조회
      getLadderPrice: (floor: number) => {
        return get().ladderPrices.find(
          e => floor >= e.floorMin && floor <= e.floorMax
        ) || null
      },
      
      getLadderPriceByHeight: (height: number) => {
        return get().ladderPrices.find(e => e.height >= height) || 
               get().ladderPrices[get().ladderPrices.length - 1]
      },
      
      // 사다리 현장 가격 계산
      calculateLadderOnsitePrice: (floor, arrivalTime, workDuration) => {
        const entry = get().getLadderPrice(floor)
        if (!entry) return null
        
        const workHours = parseWorkDuration(workDuration)
        
        let basePrice: number
        let priceCategory: string
        
        if (workHours <= 1) {
          basePrice = entry.onsite.hour1
          priceCategory = "basic"
        } else if (workHours <= 4) {
          // 1~4시간: 기본 + 추가 × (시간-1) 또는 반나절 패키지
          const calcPrice = entry.onsite.hour1 + (workHours - 1) * entry.onsite.extraHour
          basePrice = Math.min(calcPrice, entry.onsite.hour4) // 반나절보다 비싸면 반나절
          priceCategory = "halfDay"
        } else if (workHours <= 8) {
          // 5~8시간: 계산 vs 하루 패키지 비교
          const calcPrice = entry.onsite.hour4 + (workHours - 4) * entry.onsite.extraHour
          basePrice = Math.min(calcPrice, entry.onsite.hour8)
          priceCategory = "fullDay"
        } else {
          // 8시간 초과
          const extraHours = workHours - 8
          basePrice = entry.onsite.hour8 + extraHours * entry.onsite.extraHour
          priceCategory = "extended"
        }
        
        return {
          basePrice,
          totalPrice: basePrice,
          workHours,
          priceCategory
        }
      },
      
      // 사다리 이삿짐 가격 계산
      calculateLadderMovingPrice: (floor, tonnage, isLoadAndUnload = false) => {
        const entry = get().getLadderPrice(floor)
        if (!entry) return null
        
        // 톤수 정규화
        const normalizedTonnage = tonnage.replace(/짐$/, "") as keyof LadderPriceEntry["moving"]
        const price = entry.moving[normalizedTonnage]
        
        if (price === undefined) return null
        
        return isLoadAndUnload ? price * 2 : price
      },
      
      // 수수료 조회
      getSkyFee: (grade: PriceGrade) => {
        return get().feeSettings.sky[grade]
      },
      
      getLadderFee: (type: "onsite" | "moving") => {
        return get().feeSettings.ladder[type]
      },
      
      // 단가 수정 (관리자)
      updateSkyPrice: (id, updates, adminId, adminName) => {
        set(state => {
          const entry = state.skyPrices.find(e => e.id === id)
          if (!entry) return state
          
          const logs: PriceChangeLog[] = []
          const newPrices = { ...entry.prices }
          
          for (const [key, value] of Object.entries(updates)) {
            if (value !== undefined && entry.prices[key as keyof typeof entry.prices] !== value) {
              logs.push({
                id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                type: "sky",
                entryId: id,
                field: key,
                oldValue: entry.prices[key as keyof typeof entry.prices],
                newValue: value,
                changedBy: adminId,
                changedByName: adminName,
                changedAt: new Date().toISOString()
              })
              newPrices[key as keyof typeof newPrices] = value
            }
          }
          
          return {
            skyPrices: state.skyPrices.map(e => 
              e.id === id ? { ...e, prices: newPrices } : e
            ),
            changeLogs: [...logs, ...state.changeLogs]
          }
        })
      },
      
      updateLadderPrice: (id, updates, adminId, adminName) => {
        set(state => {
          const entry = state.ladderPrices.find(e => e.id === id)
          if (!entry) return state
          
          const logs: PriceChangeLog[] = []
          const newOnsite = { ...entry.onsite }
          
          for (const [key, value] of Object.entries(updates)) {
            if (value !== undefined && entry.onsite[key as keyof typeof entry.onsite] !== value) {
              logs.push({
                id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                type: "ladder",
                entryId: id,
                field: key,
                oldValue: entry.onsite[key as keyof typeof entry.onsite],
                newValue: value,
                changedBy: adminId,
                changedByName: adminName,
                changedAt: new Date().toISOString()
              })
              newOnsite[key as keyof typeof newOnsite] = value
            }
          }
          
          return {
            ladderPrices: state.ladderPrices.map(e => 
              e.id === id ? { ...e, onsite: newOnsite } : e
            ),
            changeLogs: [...logs, ...state.changeLogs]
          }
        })
      },
      
      updateFeeSettings: (updates, adminId, adminName) => {
        set(state => {
          const logs: PriceChangeLog[] = []
          const newSettings = { ...state.feeSettings }
          
          if (updates.sky) {
            for (const [key, value] of Object.entries(updates.sky)) {
              if (value !== undefined && state.feeSettings.sky[key as keyof typeof state.feeSettings.sky] !== value) {
                logs.push({
                  id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                  type: "fee",
                  entryId: "sky",
                  field: key,
                  oldValue: state.feeSettings.sky[key as keyof typeof state.feeSettings.sky],
                  newValue: value,
                  changedBy: adminId,
                  changedByName: adminName,
                  changedAt: new Date().toISOString()
                })
              }
            }
            newSettings.sky = { ...state.feeSettings.sky, ...updates.sky }
          }
          
          if (updates.ladder) {
            for (const [key, value] of Object.entries(updates.ladder)) {
              if (value !== undefined && state.feeSettings.ladder[key as keyof typeof state.feeSettings.ladder] !== value) {
                logs.push({
                  id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                  type: "fee",
                  entryId: "ladder",
                  field: key,
                  oldValue: state.feeSettings.ladder[key as keyof typeof state.feeSettings.ladder],
                  newValue: value,
                  changedBy: adminId,
                  changedByName: adminName,
                  changedAt: new Date().toISOString()
                })
              }
            }
            newSettings.ladder = { ...state.feeSettings.ladder, ...updates.ladder }
          }
          
          return {
            feeSettings: newSettings,
            changeLogs: [...logs, ...state.changeLogs]
          }
        })
      },
      
      getChangeLogs: (type) => {
        const logs = get().changeLogs
        return type ? logs.filter(log => log.type === type) : logs
      }
    }),
    {
      name: "price-store",
      version: 2,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Record<string, unknown>
        if (version < 2) {
          // v2: 3.5톤 lengths 수정 [28,30,32,35] -> [26,28,30,32,34]
          const skyPrices = state.skyPrices as SkyPriceEntry[] | undefined
          if (skyPrices) {
            const entry = skyPrices.find(e => e.id === "sky-003")
            if (entry) {
              entry.lengths = [26, 28, 30, 32, 34]
            }
          }
        }
        return state as PriceStore
      }
    }
  )
)

// ==================== API 엔드포인트 매핑 ====================

export const PRICE_API_ENDPOINTS = {
  // 스카이 단가
  GET_SKY_PRICES: "/api/prices/sky",
  GET_SKY_PRICE: "/api/prices/sky/:id",
  UPDATE_SKY_PRICE: "/api/prices/sky/:id",
  
  // 사다리 단가
  GET_LADDER_PRICES: "/api/prices/ladder",
  GET_LADDER_PRICE: "/api/prices/ladder/:id",
  UPDATE_LADDER_PRICE: "/api/prices/ladder/:id",
  
  // 수수료 설정
  GET_FEE_SETTINGS: "/api/prices/fees",
  UPDATE_FEE_SETTINGS: "/api/prices/fees",
  
  // 가격 계산
  CALCULATE_SKY_PRICE: "/api/prices/calculate/sky",
  CALCULATE_LADDER_PRICE: "/api/prices/calculate/ladder",
  
  // 변경 로그
  GET_CHANGE_LOGS: "/api/prices/logs",
}
