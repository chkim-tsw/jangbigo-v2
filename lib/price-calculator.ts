// 스카이 단가표 (단위: 만원)
// 장비/차종, 길이(M), 기본(1시간이하), 반나절(1~4시간), 5시간, 하루(5~8시간), 추가1시간, 월대
export const skyPriceTable = [
  { ton: "1톤", lengths: [16, 18, 20, 21], basic: 30, halfDay: 40, hour5: 50, fullDay: 60, extraHour: 10, monthly: 1200 },
  { ton: "2.5톤", lengths: [22, 24, 25], basic: 30, halfDay: 40, hour5: 50, fullDay: 60, extraHour: 10, monthly: 1200 },
  { ton: "3.5톤", lengths: [26, 28, 30, 32, 34], basic: 30, halfDay: 40, hour5: 50, fullDay: 60, extraHour: 10, monthly: 1200 },
  { ton: "5톤", lengths: [38, 40, 45], basic: 40, halfDay: 50, hour5: 60, fullDay: 70, extraHour: 10, monthly: 1400 },
  { ton: "5톤", lengths: [50, 54], basic: 50, halfDay: 70, hour5: 100, fullDay: 100, extraHour: 15, monthly: 1700 }, // 5시간 = 하루요금
  { ton: "18톤", lengths: [58, 60], basic: 90, halfDay: 90, hour5: 120, fullDay: 120, extraHour: 20, monthly: 2000 }, // 5시간 = 하루요금
  { ton: "18톤", lengths: [65, 70], basic: 120, halfDay: 120, hour5: 150, fullDay: 150, extraHour: 25, monthly: 2200 }, // 5시간 = 하루요금
  { ton: "19톤", lengths: [75], basic: 130, halfDay: 130, hour5: 180, fullDay: 180, extraHour: 25, monthly: 2800 }, // 5시간 = 하루요금
  { ton: "굴절3.5톤", lengths: [28], basic: 70, halfDay: 70, hour5: 90, fullDay: 90, extraHour: 20, monthly: 1800 }, // 5시간 = 하루요금
  { ton: "굴절5톤", lengths: [40], basic: 100, halfDay: 100, hour5: 120, fullDay: 120, extraHour: 30, monthly: 2400 }, // 5시간 = 하루요금
  { ton: "굴절60M", lengths: [60], basic: 250, halfDay: 250, hour5: 250, fullDay: 250, extraHour: 40, monthly: 4000 }, // 5시간 = 하루요금
  { ton: "굴절70M", lengths: [70], basic: 350, halfDay: 350, hour5: 350, fullDay: 350, extraHour: 50, monthly: 5000 }, // 5시간 = 하루요금
]

// 사다리 단가표 (층수, 높이(m), 현장, 이삿짐 통합 / 단위: 만원)
export const ladderPriceTable = [
  { floor: "2~5층", floorMin: 2, floorMax: 5, height: 13, onsite: { hour1: 12, hour4: 35, hour8: 55, extraHour: 8 }, moving: { "1톤": 12, "5톤": 15, "6톤": 18, "7.5톤": 21, "10톤": 24, "12.5톤": 27, "15톤": 30, "17.5톤": 33, "20톤": 36 } },
  { floor: "6~7층", floorMin: 6, floorMax: 7, height: 18, onsite: { hour1: 13, hour4: 35, hour8: 55, extraHour: 8 }, moving: { "1톤": 13, "5톤": 16, "6톤": 19, "7.5톤": 22, "10톤": 25, "12.5톤": 28, "15톤": 31, "17.5톤": 34, "20톤": 37 } },
  { floor: "8~9층", floorMin: 8, floorMax: 9, height: 23, onsite: { hour1: 14, hour4: 40, hour8: 60, extraHour: 9 }, moving: { "1톤": 14, "5톤": 17, "6톤": 20, "7.5톤": 23, "10톤": 26, "12.5톤": 29, "15톤": 32, "17.5톤": 35, "20톤": 38 } },
  { floor: "10~11층", floorMin: 10, floorMax: 11, height: 28, onsite: { hour1: 15, hour4: 45, hour8: 65, extraHour: 10 }, moving: { "1톤": 15, "5톤": 18, "6톤": 21, "7.5톤": 24, "10톤": 27, "12.5톤": 30, "15톤": 33, "17.5톤": 36, "20톤": 39 } },
  { floor: "12~13층", floorMin: 12, floorMax: 13, height: 33, onsite: { hour1: 16, hour4: 45, hour8: 65, extraHour: 10 }, moving: { "1톤": 16, "5톤": 19, "6톤": 22, "7.5톤": 25, "10톤": 28, "12.5톤": 31, "15톤": 34, "17.5톤": 37, "20톤": 40 } },
  { floor: "14층", floorMin: 14, floorMax: 14, height: 35, onsite: { hour1: 17, hour4: 45, hour8: 65, extraHour: 10 }, moving: { "1톤": 17, "5톤": 20, "6톤": 23, "7.5톤": 26, "10톤": 29, "12.5톤": 32, "15톤": 35, "17.5톤": 38, "20톤": 41 } },
  { floor: "15층", floorMin: 15, floorMax: 15, height: 38, onsite: { hour1: 18, hour4: 50, hour8: 70, extraHour: 11 }, moving: { "1톤": 18, "5톤": 21, "6톤": 24, "7.5톤": 27, "10톤": 30, "12.5톤": 33, "15톤": 36, "17.5톤": 39, "20톤": 42 } },
  { floor: "16층", floorMin: 16, floorMax: 16, height: 40, onsite: { hour1: 19, hour4: 50, hour8: 70, extraHour: 11 }, moving: { "1톤": 19, "5톤": 22, "6톤": 25, "7.5톤": 28, "10톤": 31, "12.5톤": 34, "15톤": 37, "17.5톤": 40, "20톤": 43 } },
  { floor: "17층", floorMin: 17, floorMax: 17, height: 43, onsite: { hour1: 20, hour4: 50, hour8: 70, extraHour: 11 }, moving: { "1톤": 20, "5톤": 23, "6톤": 26, "7.5톤": 29, "10톤": 32, "12.5톤": 35, "15톤": 38, "17.5톤": 41, "20톤": 44 } },
  { floor: "18층", floorMin: 18, floorMax: 18, height: 45, onsite: { hour1: 22, hour4: 60, hour8: 80, extraHour: 12 }, moving: { "1톤": 22, "5톤": 25, "6톤": 28, "7.5톤": 31, "10톤": 34, "12.5톤": 37, "15톤": 40, "17.5톤": 43, "20톤": 46 } },
  { floor: "19층", floorMin: 19, floorMax: 19, height: 48, onsite: { hour1: 24, hour4: 60, hour8: 80, extraHour: 12 }, moving: { "1톤": 23, "5톤": 26, "6톤": 29, "7.5톤": 32, "10톤": 35, "12.5톤": 39, "15톤": 42, "17.5톤": 45, "20톤": 48 } },
  { floor: "20층", floorMin: 20, floorMax: 20, height: 50, onsite: { hour1: 26, hour4: 60, hour8: 80, extraHour: 12 }, moving: { "1톤": 25, "5톤": 28, "6톤": 31, "7.5톤": 34, "10톤": 37, "12.5톤": 41, "15톤": 44, "17.5톤": 47, "20톤": 50 } },
  { floor: "21층", floorMin: 21, floorMax: 21, height: 53, onsite: { hour1: 29, hour4: 65, hour8: 90, extraHour: 13 }, moving: { "1톤": 28, "5톤": 31, "6톤": 34, "7.5톤": 37, "10톤": 40, "12.5톤": 47, "15톤": 50, "17.5톤": 53, "20톤": 56 } },
  { floor: "22층", floorMin: 22, floorMax: 22, height: 55, onsite: { hour1: 32, hour4: 65, hour8: 90, extraHour: 13 }, moving: { "1톤": 31, "5톤": 34, "6톤": 37, "7.5톤": 40, "10톤": 43, "12.5톤": 50, "15톤": 53, "17.5톤": 56, "20톤": 59 } },
  { floor: "23층", floorMin: 23, floorMax: 23, height: 58, onsite: { hour1: 35, hour4: 65, hour8: 90, extraHour: 13 }, moving: { "1톤": 34, "5톤": 37, "6톤": 40, "7.5톤": 43, "10톤": 46, "12.5톤": 53, "15톤": 56, "17.5톤": 59, "20톤": 62 } },
  { floor: "24층", floorMin: 24, floorMax: 24, height: 61, onsite: { hour1: 40, hour4: 75, hour8: 100, extraHour: 15 }, moving: { "1톤": 38, "5톤": 40, "6톤": 43, "7.5톤": 46, "10톤": 49, "12.5톤": 56, "15톤": 59, "17.5톤": 62, "20톤": 65 } },
  { floor: "25층", floorMin: 25, floorMax: 25, height: 65, onsite: { hour1: 45, hour4: 80, hour8: 110, extraHour: 16 }, moving: { "1톤": 41, "5톤": 43, "6톤": 46, "7.5톤": 49, "10톤": 52, "12.5톤": 59, "15톤": 62, "17.5톤": 65, "20톤": 68 } },
]

/**
 * 스카이 장비 가격 계산
 * @param ton 톤수 (예: "5톤", "18톤", "굴절3.5톤")
 * @param length 길이 (예: 38, 50, 60)
 * @param hours 작업 시간 (숫자)
 * @returns 가격 (만원 단위) 또는 null (해당 조합 없음)
 */
export function calculateSkyPrice(ton: string, length: number, hours: number): number | null {
  // 1. 톤수와 길이로 해당 행 찾기
  const row = skyPriceTable.find(r => r.ton === ton && r.lengths.includes(length))
  if (!row) return null
  
  // 2. 시간에 따른 가격 결정
  if (hours <= 1) {
    return row.basic
  } else if (hours <= 4) {
    return row.halfDay
  } else if (hours === 5) {
    return row.hour5
  } else if (hours <= 8) {
    return row.fullDay
  } else {
    // 8시간 초과: 하루요금 + (초과시간 * 추가1시간)
    const extraHours = hours - 8
    return row.fullDay + (extraHours * row.extraHour)
  }
}

/**
 * 스카이 장비 가격 상세 조회
 * @param ton 톤수
 * @param length 길이
 * @returns 해당 장비의 전체 가격 정보 또는 null
 */
export function getSkyPriceRow(ton: string, length: number) {
  return skyPriceTable.find(r => r.ton === ton && r.lengths.includes(length)) || null
}

/**
 * 사다리 현장 가격 계산 (층수 기준)
 * 시간 단위: 기본(1시간) + 추가시간 × (시간-1)
 * 패키지: 반나절(hour4), 하루(hour8)는 별도 함수로 처리
 * @param floor 층수 (숫자)
 * @param hours 작업 시간 (숫자)
 * @param isPackage 패키지 여부 (반나절/하루 선택 시 true)
 * @returns 가격 (만원 단위) 또는 null
 */
export function calculateLadderOnsitePrice(floor: number, hours: number, isPackage: boolean = false): number | null {
  // 1. 층수로 해당 행 찾기
  const row = ladderPriceTable.find(r => floor >= r.floorMin && floor <= r.floorMax)
  if (!row) return null
  
  // 2. 패키지 가격 (반나절/하루 선택 시)
  if (isPackage) {
    if (hours === 4) {
      return row.onsite.hour4 // 반나절 패키지
    } else if (hours >= 8) {
      return row.onsite.hour8 // 하루 패키지
    }
  }
  
  // 3. 시간 단위 가격 계산: 반나절(4시간)/하루(8시간) 패키지 기준
  if (hours <= 1) {
    return row.onsite.hour1
  } else if (hours <= 3) {
    return row.onsite.hour1 + ((hours - 1) * row.onsite.extraHour)
  } else if (hours <= 4) {
    return row.onsite.hour4
  } else if (hours <= 7) {
    return row.onsite.hour4 + ((hours - 4) * row.onsite.extraHour)
  } else if (hours <= 8) {
    return row.onsite.hour8
  } else {
    // 8시간 초과: 하루요금 + (초과시간 * 추가1시간)
    return row.onsite.hour8 + ((hours - 8) * row.onsite.extraHour)
  }
}

/**
 * 사다리 현장 가격 계산 (높이 기준)
 * @param height 높이 (m 단위, 숫자)
 * @param hours 작업 시간 (숫자)
 * @param isPackage 패키지 여부 (반나절/하루 선택 시 true)
 * @returns 가격 (만원 단위) 또는 null
 */
export function calculateLadderOnsitePriceByHeight(height: number, hours: number, isPackage: boolean = false): number | null {
  // 1. 높이로 해당 행 찾기 (정확히 일치하거나 가장 가까운 높이 이상)
  const row = ladderPriceTable.find(r => r.height >= height) || ladderPriceTable[ladderPriceTable.length - 1]
  if (!row) return null
  
  // 2. 패키지 가격 (반나절/하루 선택 시)
  if (isPackage) {
    if (hours === 4) {
      return row.onsite.hour4
    } else if (hours >= 8) {
      return row.onsite.hour8
    }
  }
  
  // 3. 시간 단위 가격 계산: 반나절(4시간)/하루(8시간) 패키지 기준
  if (hours <= 1) {
    return row.onsite.hour1
  } else if (hours <= 3) {
    return row.onsite.hour1 + ((hours - 1) * row.onsite.extraHour)
  } else if (hours <= 4) {
    return row.onsite.hour4
  } else if (hours <= 7) {
    return row.onsite.hour4 + ((hours - 4) * row.onsite.extraHour)
  } else if (hours <= 8) {
    return row.onsite.hour8
  } else {
    return row.onsite.hour8 + ((hours - 8) * row.onsite.extraHour)
  }
}

/**
 * 층수로 해당하는 높이(m) 조회
 * @param floor 층수
 * @returns 높이 (m) 또는 null
 */
export function getHeightByFloor(floor: number): number | null {
  const row = ladderPriceTable.find(r => floor >= r.floorMin && floor <= r.floorMax)
  return row ? row.height : null
}

/**
 * 높이(m)로 해당하는 층수 범위 조회
 * @param height 높이 (m)
 * @returns { floorMin, floorMax, floorLabel } 또는 null
 */
export function getFloorByHeight(height: number): { floorMin: number; floorMax: number; floor: string } | null {
  const row = ladderPriceTable.find(r => r.height === height)
  return row ? { floorMin: row.floorMin, floorMax: row.floorMax, floor: row.floor } : null
}

/**
 * 톤수 문자열 정규화 ("5톤짐" -> "5톤", "1톤짐" -> "1톤")
 * @param tonnage 톤수 문자열
 * @returns 정규화된 톤수 문자열
 */
function normalizeTonnage(tonnage: string): string {
  // "짐" 접미사 제거 (예: "5톤짐" -> "5톤")
  return tonnage.replace(/짐$/, "")
}

/**
 * 사다리 이삿짐 가격 계산 (층수 & 톤수)
 * @param floor 층수 (숫자)
 * @param tonnage 짐 톤수 (예: "1톤", "5톤", "10톤", "5톤짐")
 * @param isLoadAndUnload 상·하차 여부 (true면 2배)
 * @returns 가격 (만원 단위) 또는 null
 */
export function calculateLadderMovingPrice(floor: number, tonnage: string, isLoadAndUnload: boolean = false): number | null {
  // 1. 층수로 해당 행 찾기
  const row = ladderPriceTable.find(r => floor >= r.floorMin && floor <= r.floorMax)
  if (!row) return null
  
  // 2. 톤수 정규화 ("5톤짐" -> "5톤")
  const normalizedTonnage = normalizeTonnage(tonnage)
  
  // 3. 톤수로 가격 조회
  const price = row.moving[normalizedTonnage as keyof typeof row.moving]
  if (price === undefined) return null
  
  // 4. 상·하차 여부에 따라 2배 적용
  return isLoadAndUnload ? price * 2 : price
}

/**
 * 사다리 이삿짐 가격 계산 (높이 & 톤수)
 * @param height 높이 (m 단위)
 * @param tonnage 짐 톤수 (예: "1톤", "5톤", "10톤", "5톤짐")
 * @param isLoadAndUnload 상·하차 여부 (true면 2배)
 * @returns 가격 (만원 단위) 또는 null
 */
export function calculateLadderMovingPriceByHeight(height: number, tonnage: string, isLoadAndUnload: boolean = false): number | null {
  // 1. 높이로 해당 행 찾기
  const row = ladderPriceTable.find(r => r.height >= height) || ladderPriceTable[ladderPriceTable.length - 1]
  if (!row) return null
  
  // 2. 톤수 정규화 ("5톤짐" -> "5톤")
  const normalizedTonnage = normalizeTonnage(tonnage)
  
  // 3. 톤수로 가격 조회
  const price = row.moving[normalizedTonnage as keyof typeof row.moving]
  if (price === undefined) return null
  
  // 4. 상·하차 여부에 따라 2배 적용
  return isLoadAndUnload ? price * 2 : price
}

/**
 * 사다리 가격 행 조회
 * @param floor 층수
 * @returns 해당 층수의 전체 가격 정보 또는 null
 */
export function getLadderPriceRow(floor: number) {
  return ladderPriceTable.find(r => floor >= r.floorMin && floor <= r.floorMax) || null
}

// ==================== 스카이 가격 등급 (구단가/중단가/신단가) ====================

// 가격 등급 타입
export type PriceGrade = "구단가" | "중단가" | "신단가"

// 스카이 가격 등급 기준표 (단위: 원)
// 구단가: maxOld 이하, 중단가: maxOld 초과 ~ maxMid 이하, 신단가: maxMid 초과
export const skyPriceGradeTable = [
  { ton: "1톤", lengths: [16, 18, 20, 21], 
    basic: { maxOld: 249999, maxMid: 299999 }, 
    halfDay: { maxOld: 349999, maxMid: 399999 }, 
    hour5: { maxOld: 449999, maxMid: 499999 }, 
    fullDay: { maxOld: 549999, maxMid: 599999 } },
  { ton: "2.5톤", lengths: [22, 24, 25], 
    basic: { maxOld: 249999, maxMid: 299999 }, 
    halfDay: { maxOld: 349999, maxMid: 399999 }, 
    hour5: { maxOld: 449999, maxMid: 499999 }, 
    fullDay: { maxOld: 549999, maxMid: 599999 } },
  { ton: "3.5톤", lengths: [26, 28, 30, 32, 34], 
    basic: { maxOld: 249999, maxMid: 299999 }, 
    halfDay: { maxOld: 349999, maxMid: 399999 }, 
    hour5: { maxOld: 449999, maxMid: 499999 }, 
    fullDay: { maxOld: 549999, maxMid: 599999 } },
  { ton: "5톤", lengths: [38, 40, 45], 
    basic: { maxOld: 349999, maxMid: 449999 }, 
    halfDay: { maxOld: 449999, maxMid: 549999 }, 
    hour5: { maxOld: 549999, maxMid: 649999 }, 
    fullDay: { maxOld: 649999, maxMid: 699999 } },
  { ton: "5톤", lengths: [50, 54], 
    basic: { maxOld: 449999, maxMid: 549999 }, 
    halfDay: { maxOld: 649999, maxMid: 899999 }, 
    hour5: { maxOld: 899999, maxMid: 999999 }, 
    fullDay: { maxOld: 899999, maxMid: 999999 } },
  { ton: "18톤", lengths: [58, 60], 
    basic: { maxOld: 849999, maxMid: 999999 }, 
    halfDay: { maxOld: 849999, maxMid: 999999 }, 
    hour5: { maxOld: 1099999, maxMid: 1199999 }, 
    fullDay: { maxOld: 1099999, maxMid: 1199999 } },
  { ton: "18톤", lengths: [65, 70], 
    basic: { maxOld: 999999, maxMid: 1299999 }, 
    halfDay: { maxOld: 999999, maxMid: 1299999 }, 
    hour5: { maxOld: 1299999, maxMid: 1499999 }, 
    fullDay: { maxOld: 1299999, maxMid: 1499999 } },
  { ton: "19톤", lengths: [75], 
    basic: { maxOld: 1099999, maxMid: 1599999 }, 
    halfDay: { maxOld: 1099999, maxMid: 1599999 }, 
    hour5: { maxOld: 1599999, maxMid: 1799999 }, 
    fullDay: { maxOld: 1599999, maxMid: 1799999 } },
  { ton: "굴절3.5톤", lengths: [28], 
    basic: { maxOld: 599999, maxMid: 799999 }, 
    halfDay: { maxOld: 599999, maxMid: 799999 }, 
    hour5: { maxOld: 799999, maxMid: 899999 }, 
    fullDay: { maxOld: 799999, maxMid: 899999 } },
  { ton: "굴절5톤", lengths: [40, 45], 
    basic: { maxOld: 849999, maxMid: 1099999 }, 
    halfDay: { maxOld: 849999, maxMid: 1099999 }, 
    hour5: { maxOld: 1099999, maxMid: 1199999 }, 
    fullDay: { maxOld: 1099999, maxMid: 1199999 } },
  { ton: "굴절60M", lengths: [60], 
    basic: { maxOld: 2299999, maxMid: 2999999 }, 
    halfDay: { maxOld: 2299999, maxMid: 2999999 }, 
    hour5: { maxOld: 2299999, maxMid: 2999999 }, 
    fullDay: { maxOld: 2299999, maxMid: 2999999 } },
  { ton: "굴절70M", lengths: [70], 
    basic: { maxOld: 3299999, maxMid: 3499999 }, 
    halfDay: { maxOld: 3299999, maxMid: 3499999 }, 
    hour5: { maxOld: 3299999, maxMid: 3499999 }, 
    fullDay: { maxOld: 3299999, maxMid: 3499999 } },
]

/**
 * 스카이 가격 등급 판정 (구단가/중단가/신단가)
 * @param ton 톤수 (예: "5톤", "18톤")
 * @param length 길이 (예: 38, 50)
 * @param hours 작업 시간 (시간 단위)
 * @param price 발주 금액 (원 단위)
 * @returns { grade, gradeLabel, range } 또는 null
 */
export function determineSkyPriceGrade(
  ton: string,
  length: number,
  hours: number,
  price: number
): {
  grade: PriceGrade
  gradeLabel: string
  range: { min: number; max: number | null }
  color: string
} | null {
  // 1. 톤수와 길이로 해당 행 찾기
  const row = skyPriceGradeTable.find(r => r.ton === ton && r.lengths.includes(length))
  if (!row) return null
  
  // 2. 시간에 따른 등급 기준 선택
  let gradeRange: { maxOld: number; maxMid: number }
  if (hours <= 1) {
    gradeRange = row.basic
  } else if (hours <= 4) {
    gradeRange = row.halfDay
  } else if (hours <= 8) {
    // 5시간~8시간은 하루(fullDay) 기준 적용
    gradeRange = row.fullDay
  } else {
    // 8시간 초과도 하루 기준 적용
    gradeRange = row.fullDay
  }
  
  // 3. 가격 등급 판정
  if (price <= gradeRange.maxOld) {
    return {
      grade: "구단가",
      gradeLabel: "구단가 (최저가)",
      range: { min: 0, max: gradeRange.maxOld },
      color: "#FEF3C7" // amber-100
    }
  } else if (price <= gradeRange.maxMid) {
    return {
      grade: "중단가",
      gradeLabel: "중단가 (보통)",
      range: { min: gradeRange.maxOld + 1, max: gradeRange.maxMid },
      color: "#DBEAFE" // blue-100
    }
  } else {
    return {
      grade: "신단가",
      gradeLabel: "신단가 (높은가)",
      range: { min: gradeRange.maxMid + 1, max: null },
      color: "#D1FAE5" // green-100
    }
  }
}

/**
 * 스카이 가격 등급 기준 조회
 * @param ton 톤수
 * @param length 길이
 * @param hours 작업 시간
 * @returns 해당 조합의 등급 기준 { maxOld, maxMid } 또는 null
 */
export function getSkyPriceGradeThresholds(
  ton: string,
  length: number,
  hours: number
): { maxOld: number; maxMid: number } | null {
  const row = skyPriceGradeTable.find(r => r.ton === ton && r.lengths.includes(length))
  if (!row) return null
  
  if (hours <= 1) return row.basic
  if (hours <= 4) return row.halfDay
  return row.fullDay
}

/**
 * 가격을 포맷팅 (예: 550000 -> "55만원", 1200000 -> "120만원")
 * @param price 가격 (원 단위)
 * @returns 포맷팅된 문자열
 */
export function formatPriceToKorean(price: number): string {
  if (price >= 10000) {
    const man = Math.floor(price / 10000)
    return `${man}만원`
  }
  return `${price.toLocaleString()}원`
}

// 길이 문자열을 숫자로 파싱 (예: "38M" -> 38, "38~45M" -> 38, "(75M~75M)" -> 75)
export function parseLengthToNumber(lengthStr: string): number {
  const match = lengthStr.match(/(\d+)/)
  return match ? parseInt(match[1], 10) : 0
}

// 작업시간 문자열에서 일수 추출 (다일 여부 판단용)
// "5일" -> 5, "3일" -> 3, "하루" -> 1, "반나절" -> 0 (일 단위 아님)
export function extractDaysFromWorkDuration(duration: string): number {
  if (!duration) return 0
  const dayMatch = duration.match(/(\d+)\s*일/)
  if (dayMatch) {
    const days = parseInt(dayMatch[1], 10)
    return days >= 2 ? days : 0 // 2일 이상만 다일로 처리, "1일"은 하루
  }
  if (duration.includes("월대") || (duration.includes("월") && !duration.includes("반나절"))) return 22
  return 0
}

// 시간 문자열을 숫자로 파싱 (예: "5시간" -> 5, "반나절" -> 4, "하루" -> 8, "오전"/"오후" -> 4)
export function parseHoursFromDuration(duration: string): number {
  if (!duration) return 8
  
  // 일 단위 처리 (1일, 2일, 3일 등)
  const dayMatch = duration.match(/(\d+)\s*일/)
  if (dayMatch) return parseInt(dayMatch[1], 10) * 8
  
  // 월대 처리
  if (duration.includes("월대") || duration.includes("월")) return 8 * 22 // 한달 기준
  
  // 반나절 처리 (오전, 오후 포함)
  if (duration.includes("반나절") || duration.includes("반일") || 
      duration === "오전" || duration === "오후") return 4
  
  // 하루 처리
  if (duration.includes("하루") || duration.includes("8시간")) return 8
  
  // 시간 단위 처리
  const hourMatch = duration.match(/(\d+)\s*시간/)
  if (hourMatch) return parseInt(hourMatch[1], 10)
  
  return 8 // 기본값: 하루
}

// 톤수 문자열에서 톤수 추출 (예: "19톤 (75M~75M)" -> "19톤", "5톤, 3.5톤 (38M~45M)" -> "5톤")
export function parseTonnageFromVehicleType(vehicleType: string): string {
  // 괄호 앞의 톤수 부분에서 첫 번째 톤수 추출
  const tonnagePart = vehicleType.split("(")[0].trim()
  const firstTonnage = tonnagePart.split(",")[0].trim()
  return firstTonnage
}

// 차종 문자열에서 길이 추출 (예: "19톤 (75M~75M)" -> 75, "5톤 (38M~45M)" -> 38)
export function parseLengthFromVehicleType(vehicleType: string): number {
  const lengthMatch = vehicleType.match(/\(([^)]+)\)/)
  if (lengthMatch) {
    return parseLengthToNumber(lengthMatch[1])
  }
  return 0
}

/**
 * 발주 화면용 스카이 가격 계산 (통합 함수)
 * @param vehicleType 차종 문자열 (예: "19톤 (75M~75M)", "굴절 (3.5톤~3.5톤)")
 * @param workDuration 작업소요 문자열 (예: "5시간", "반나절", "하루")
 * @param arrivalTime 도착시간 문자열 (예: "12:00") - 옵션, 야간/심야 할증 적용 시 필요
 * @returns { basePrice, totalPrice, nightInfo } 가격 정보 (만원 단위)
 */
export function calculateSkyPriceForOrder(
  vehicleType: string,
  workDuration: string,
  arrivalTime?: string
): {
  basePrice: number
  totalPrice: number
  days?: number
  dailyRate?: number
  nightInfo?: {
  dayHours: number
  nightHours: number
  lateNightHours: number
  surchargeMultiplier: number
  }
} | null {
  // 1. 차종에서 톤수와 길이 추출
  let ton = parseTonnageFromVehicleType(vehicleType)
  let length = parseLengthFromVehicleType(vehicleType)
  
  // 굴절 장비 특별 처리: "굴절 (3.5톤~3.5톤)" -> ton: "굴절3.5톤", length: 28
  if (ton === "굴절" || vehicleType.includes("굴절")) {
    const subTypeMatch = vehicleType.match(/\(([^)]+)\)/)
    if (subTypeMatch) {
      const subType = subTypeMatch[1].split("~")[0].trim()
      if (subType.includes("3.5톤") || subType === "3.5톤") {
        ton = "굴절3.5톤"
        length = 28
      } else if (subType.includes("5톤") || subType === "5톤") {
        ton = "굴절5톤"
        length = 40
      } else if (subType.includes("60M") || subType === "60M") {
        ton = "굴절60M"
        length = 60
      } else if (subType.includes("70M") || subType === "70M") {
        ton = "굴절70M"
        length = 70
      }
    }
  }
  
  if (!ton || length === 0) return null
  
  // 2. 다일(multi-day) 여부 판단
  const days = extractDaysFromWorkDuration(workDuration)
  const isMultiDay = days >= 2
  
  // 3. 기본 가격 계산
  let basePrice: number
  let dailyRate: number = 0
  
  if (isMultiDay) {
    // 다일: fullDay(하루단가) * 일수
    const row = skyPriceTable.find(r => r.ton === ton && r.lengths.includes(length))
    if (!row) return null
    dailyRate = row.fullDay
    basePrice = dailyRate * days
  } else {
    // 단일: 기존 시간 기반 계산
    const hours = parseHoursFromDuration(workDuration)
    const calculated = calculateSkyPrice(ton, length, hours)
    if (calculated === null) return null
    basePrice = calculated
  }
  
  // 4. 야간/심야 할증 계산 (도착시간이 있는 경우)
  if (arrivalTime) {
    if (isMultiDay) {
      // 다일: 하루 8시간 기준 시간대별 할증을 계산 후 일수 곱
      const oneDayResult = calculateSkyPriceWithNightSurcharge(ton, length, arrivalTime, 8)
      if (oneDayResult) {
        const oneDaySurcharge = oneDayResult.totalSurcharge
        const totalSurcharge = oneDaySurcharge * days
        return {
          basePrice,
          totalPrice: basePrice + totalSurcharge,
          days,
          dailyRate,
          nightInfo: {
            dayHours: oneDayResult.breakdown.dayHours * days,
            nightHours: oneDayResult.breakdown.nightHours * days,
            lateNightHours: oneDayResult.breakdown.lateNightHours * days,
            surchargeMultiplier: (basePrice + totalSurcharge) / basePrice
          }
        }
      }
    } else {
      const hours = parseHoursFromDuration(workDuration)
      const result = calculateSkyPriceWithNightSurcharge(ton, length, arrivalTime, hours)
      if (result) {
        return {
          basePrice,
          totalPrice: result.totalPrice,
          nightInfo: {
            dayHours: result.breakdown.dayHours,
            nightHours: result.breakdown.nightHours,
            lateNightHours: result.breakdown.lateNightHours,
            surchargeMultiplier: result.totalPrice / basePrice
          }
        }
      }
    }
  }
  
  return {
    basePrice,
    totalPrice: basePrice,
    ...(isMultiDay ? { days, dailyRate } : {})
  }
}

/**
 * 발주 화면용 사다리 현장 가격 계산 (통합 함수)
 * - 1~3시간: 기본(hour1) + 추가(extraHour) × (시간-1)
 * - 4시간/오전/오후/반나절: 반나절 패키지 (hour4)
 * - 5~7시간: 기본(hour1) + 추가(extraHour) × (시간-1)
 * - 1일/하루: 하루 패키지 (hour8)
 * - 2일, 3일: 하루 패키지 × 일수
 * - 월대: 하루 패키지 × 22일
 * @param floor 층수 문자열 또는 숫자 (예: "15층", 15)
 * @param workDuration 작업소요 문자열 (예: "5시간", "반나절", "하루", "2일", "월대")
 * @returns 가격 (만원 단위) 또는 null
 */
export function calculateLadderOnsitePriceForOrder(
  floor: string | number,
  workDuration: string
): number | null {
  // 층수 파싱
  const floorNum = typeof floor === "number" ? floor : parseInt(floor.replace(/[^0-9]/g, ""), 10)
  if (isNaN(floorNum) || floorNum < 2) return null
  
  // 층수로 해당 행 찾기
  const row = ladderPriceTable.find(r => floorNum >= r.floorMin && floorNum <= r.floorMax)
  if (!row) return null
  
  // 반나절 패키지 여부 (4시간, 오전, 오후, 반나절)
  const isHalfDayPackage = workDuration === "4시간" || 
                           workDuration.includes("반나절") || 
                           workDuration === "오전" || 
                           workDuration === "오후"
  if (isHalfDayPackage) {
    return row.onsite.hour4
  }
  
  // 하루 패키지 (1일, 하루, 8시간)
  const isFullDayPackage = workDuration === "1일" || 
                           workDuration.includes("하루") || 
                           workDuration === "8시간"
  if (isFullDayPackage) {
    return row.onsite.hour8
  }
  
  // 다일 패키지 (2일, 3일 등)
  const dayMatch = workDuration.match(/^(\d+)일$/)
  if (dayMatch) {
    const days = parseInt(dayMatch[1], 10)
    return row.onsite.hour8 * days
  }
  
  // 월대 (22일 기준)
  if (workDuration.includes("월대") || workDuration.includes("월")) {
    return row.onsite.hour8 * 22
  }
  
  // 시간 단위: 반나절(4시간)/하루(8시간) 패키지 가격을 기준으로 계산
  const hourMatch = workDuration.match(/^(\d+)시간$/)
  if (hourMatch) {
    const hours = parseInt(hourMatch[1], 10)
    if (hours <= 1) {
      return row.onsite.hour1
    } else if (hours <= 3) {
      // 2~3시간: 기본 + 추가 × (시간-1)
      return row.onsite.hour1 + (row.onsite.extraHour * (hours - 1))
    } else if (hours === 4) {
      // 4시간: 반나절 패키지
      return row.onsite.hour4
    } else if (hours <= 7) {
      // 5~7시간: 반나절 + 추가 × (시간-4)
      return row.onsite.hour4 + (row.onsite.extraHour * (hours - 4))
    } else if (hours === 8) {
      // 8시간: 하루 패키지
      return row.onsite.hour8
    } else {
      // 9시간 이상: 하루 + 추가 × (시간-8)
      return row.onsite.hour8 + (row.onsite.extraHour * (hours - 8))
    }
  }
  
  // 기본값: 시간 파싱 후 계산
  const hours = parseHoursFromDuration(workDuration)
  if (hours <= 1) {
    return row.onsite.hour1
  } else if (hours <= 3) {
    return row.onsite.hour1 + (row.onsite.extraHour * (hours - 1))
  } else if (hours <= 4) {
    return row.onsite.hour4
  } else if (hours <= 7) {
    return row.onsite.hour4 + (row.onsite.extraHour * (hours - 4))
  } else if (hours <= 8) {
    return row.onsite.hour8
  }
  return row.onsite.hour8 + (row.onsite.extraHour * (hours - 8))
}

/**
 * 발주 화면용 사다리 가격 계산 (통합 함수 - 현장/이삿짐 모두)
 * @param floor 층수 (숫자 또는 문자열)
 * @param workType 작업 유형 ("moving" | "onSite")
 * @param duration 작업 시간 문자열
 * @param tonnage 짐 톤수 (이삿짐용)
 * @returns 가격 (만원 단위) 또는 null
 */
export function calculateLadderPriceForOrder(
  floor: number | string,
  workType: "moving" | "onSite",
  duration: string,
  tonnage?: string
): number | null {
  const floorNum = typeof floor === "number" ? floor : parseInt(floor.replace(/[^0-9]/g, ""), 10)
  if (isNaN(floorNum) || floorNum < 2) return null

  if (workType === "onSite") {
    return calculateLadderOnsitePriceForOrder(floorNum, duration)
  } else {
    // 이삿짐
    return calculateLadderMovingPrice(floorNum, tonnage || "1톤", false)
  }
}

// ==================== 야간/심야 작업 할증 계산 ====================

// 시간대 구분 타입
export type TimeSlotType = "주간" | "야간" | "심야"

/**
 * 시간대 구분 (주간/야간/심야)
 * - 주간: 06:00 ~ 19:00
 * - 야간: 19:00 ~ 22:00 (1.5배)
 * - 심야: 22:00 ~ 익일 06:00 (2.0배)
 * @param hour 시간 (0~23)
 * @returns 시간대 타입
 */
export function getTimeSlotType(hour: number): TimeSlotType {
  if (hour >= 6 && hour < 19) {
    return "주간"
  } else if (hour >= 19 && hour < 22) {
    return "야간"
  } else {
    // 22시 ~ 익일 6시
    return "심야"
  }
}

/**
 * 시간대별 할증 배율 반환
 * @param slotType 시간대 타입
 * @returns 할증 배율
 */
export function getSurchargeMultiplier(slotType: TimeSlotType): number {
  switch (slotType) {
    case "주간": return 1.0
    case "야간": return 1.5
    case "심야": return 2.0
  }
}

/**
 * 작업 시간 중 주간/야간/심야 시간 계산
 * @param arrivalTime 도착시간 (예: "08:00", "17:30", "20:00")
 * @param workHours 작업 소요시간 (시간 단위)
 * @returns { totalHours, dayHours, nightHours, lateNightHours } 시간대별 분리
 */
export function calculateWorkTimeSlots(arrivalTime: string, workHours: number): {
  totalHours: number
  dayHours: number      // 주간 (06~19시)
  nightHours: number    // 야간 (19~22시)
  lateNightHours: number // 심야 (22~익일06시)
} {
  // 도착시간 파싱
  const [hourStr, minuteStr] = arrivalTime.split(":")
  const startHour = parseInt(hourStr, 10)
  const startMinute = parseInt(minuteStr || "0", 10)
  
  // 시작 시간을 소수점으로 변환 (예: 17:30 -> 17.5)
  const startTime = startHour + startMinute / 60
  
  let dayHours = 0
  let nightHours = 0
  let lateNightHours = 0
  
  // 시간 단위로 순회하며 시간대별 분류
  for (let i = 0; i < workHours; i++) {
    const currentHour = Math.floor((startTime + i) % 24)
    const slotType = getTimeSlotType(currentHour)
    
    switch (slotType) {
      case "주간":
        dayHours++
        break
      case "야간":
        nightHours++
        break
      case "심야":
        lateNightHours++
        break
    }
  }
  
  return {
    totalHours: workHours,
    dayHours,
    nightHours,
    lateNightHours
  }
}

/**
 * 스카이 장비 가격 계산 (야간/심야 할증 포함)
 * - 야간(19~22시): 1.5배
 * - 심야(22~익일06시): 2.0배
 * @param ton 톤수 (예: "5톤", "18톤", "굴절3.5톤")
 * @param length 길이 (예: 38, 50, 60)
 * @param arrivalTime 도착시간 (예: "08:00", "17:30")
 * @param workHours 작업 소요시간 (시간 단위)
 * @returns 가격 상세 정보 또는 null
 */
export function calculateSkyPriceWithNightSurcharge(
  ton: string,
  length: number,
  arrivalTime: string,
  workHours: number
): {
  basePrice: number
  nightSurcharge: number
  lateNightSurcharge: number
  totalSurcharge: number
  totalPrice: number
  breakdown: {
    dayHours: number
    nightHours: number
    lateNightHours: number
    dayPrice: number
    nightPrice: number
    lateNightPrice: number
  }
} | null {
  // 1. 톤수와 길이로 해당 행 찾기
  const row = skyPriceTable.find(r => r.ton === ton && r.lengths.includes(length))
  if (!row) return null
  
  // 2. 시간대별 시간 계산
  const { dayHours, nightHours, lateNightHours } = calculateWorkTimeSlots(arrivalTime, workHours)
  
  // 3. 전체 작업시간 기준 기본 가격 산정 (만원 단위)
  const basePrice = calculateSkyPrice(ton, length, workHours)
  if (basePrice === null) return null
  
  // 4. 시간당 기본 단가 계산 (만원 단위)
  const hourlyRate = basePrice / workHours
  
  // 5. 시간대별 가격 계산 (만원 단위, 정수로 반올림)
  // 주간(06:00~19:00): 1.0배, 야간(19:00~22:00): 1.5배, 심야(22:00~06:00): 2.0배
  const dayPrice = Math.round(hourlyRate * dayHours)
  const nightPrice = Math.round(hourlyRate * nightHours * 1.5)
  const lateNightPrice = Math.round(hourlyRate * lateNightHours * 2.0)
  
  // 6. 할증액 계산 (만원 단위, 정수로 반올림)
  const nightSurcharge = Math.round(hourlyRate * nightHours * 0.5) // 0.5배 추가 (야간 19시~22시)
  const lateNightSurcharge = Math.round(hourlyRate * lateNightHours * 1.0) // 1.0배 추가 (심야 22시~06시)
  const totalSurcharge = nightSurcharge + lateNightSurcharge
  
  // 7. 총 가격 (만원 단위, 정수)
  const totalPrice = Math.round(basePrice + totalSurcharge)
  
  return {
    basePrice,
    nightSurcharge,
    lateNightSurcharge,
    totalSurcharge,
    totalPrice,
    breakdown: {
      dayHours,
      nightHours,
      lateNightHours,
      dayPrice,
      nightPrice,
      lateNightPrice
    }
  }
}

/**
 * 야간/심야 작업 여부 확인
 * @param arrivalTime 도착시간 (예: "08:00")
 * @param workHours 작업 소요시간
 * @returns { hasNight, hasLateNight } 야간/심야 포함 여부
 */
export function hasNightOrLateNightWork(arrivalTime: string, workHours: number): {
  hasNight: boolean
  hasLateNight: boolean
  hasAny: boolean
} {
  const { nightHours, lateNightHours } = calculateWorkTimeSlots(arrivalTime, workHours)
  return {
    hasNight: nightHours > 0,
    hasLateNight: lateNightHours > 0,
    hasAny: nightHours > 0 || lateNightHours > 0
  }
}

/**
 * 종합 할증 배율 계산
 * @param arrivalTime 도착시간
 * @param workHours 작업 소요시간
 * @returns 가중 평균 할증 배율 (1.0 ~ 2.0)
 */
export function getTotalSurchargeMultiplier(arrivalTime: string, workHours: number): number {
  const { dayHours, nightHours, lateNightHours } = calculateWorkTimeSlots(arrivalTime, workHours)
  
  if (workHours === 0) return 1.0
  
  // 가중 평균 계산: (주간*1.0 + 야간*1.5 + 심야*2.0) / 전체시간
  const weightedSum = (dayHours * 1.0) + (nightHours * 1.5) + (lateNightHours * 2.0)
  return Math.round((weightedSum / workHours) * 100) / 100
}

/**
 * 스카이 가격 등급 판정 (야간/심야 할증 적용 후)
 * @param ton 톤수
 * @param length 길이
 * @param hours 작업 시간
 * @param price 발주 금액 (원 단위)
 * @param arrivalTime 도착시간 (옵션, 할증 적용 시)
 * @returns 등급 정보 또는 null
 */
export function determineSkyPriceGradeWithSurcharge(
  ton: string,
  length: number,
  hours: number,
  price: number,
  arrivalTime?: string
): {
  grade: PriceGrade
  gradeLabel: string
  range: { min: number; max: number | null }
  color: string
  surchargeApplied: boolean
  adjustedThresholds?: { maxOld: number; maxMid: number }
} | null {
  // 기본 등급 기준 조회
  const row = skyPriceGradeTable.find(r => r.ton === ton && r.lengths.includes(length))
  if (!row) return null
  
  // 시간에 따른 등급 기준 선택
  let gradeRange: { maxOld: number; maxMid: number }
  if (hours <= 1) {
    gradeRange = row.basic
  } else if (hours <= 4) {
    gradeRange = row.halfDay
  } else {
    gradeRange = row.fullDay
  }
  
  // 할증 배율 계산 (도착시간이 있는 경우)
  let multiplier = 1.0
  let surchargeApplied = false
  
  if (arrivalTime) {
    multiplier = getTotalSurchargeMultiplier(arrivalTime, hours)
    surchargeApplied = multiplier > 1.0
  }
  
  // 할증 적용된 기준값
  const adjustedMaxOld = Math.round(gradeRange.maxOld * multiplier)
  const adjustedMaxMid = Math.round(gradeRange.maxMid * multiplier)
  
  // 가격 등급 판정
  if (price <= adjustedMaxOld) {
    return {
      grade: "구단가",
      gradeLabel: "구단가 (최저가)",
      range: { min: 0, max: adjustedMaxOld },
      color: "#FEF3C7",
      surchargeApplied,
      adjustedThresholds: surchargeApplied ? { maxOld: adjustedMaxOld, maxMid: adjustedMaxMid } : undefined
    }
  } else if (price <= adjustedMaxMid) {
    return {
      grade: "중단가",
      gradeLabel: "중단가 (보통)",
      range: { min: adjustedMaxOld + 1, max: adjustedMaxMid },
      color: "#DBEAFE",
      surchargeApplied,
      adjustedThresholds: surchargeApplied ? { maxOld: adjustedMaxOld, maxMid: adjustedMaxMid } : undefined
    }
  } else {
    return {
      grade: "신단가",
      gradeLabel: "신단가 (높은가)",
      range: { min: adjustedMaxMid + 1, max: null },
      color: "#D1FAE5",
      surchargeApplied,
      adjustedThresholds: surchargeApplied ? { maxOld: adjustedMaxOld, maxMid: adjustedMaxMid } : undefined
    }
  }
}
