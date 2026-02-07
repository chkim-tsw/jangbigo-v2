// 스카이 장비 기종 및 단가표 (단위: 만원, VAT별도)
// 야간작업은 1.5배 적용 (19시~익일06시)

export interface SkyPriceEntry {
  equipment: string // 장비/차종
  lengths: string[] // 길이(M) 옵션들
  prices: {
    basic: number // 기본(1시간 이하)
    halfDay: number // 반나절(1시간이상~4시간이하)
    fiveHours: number // 5시간
    fullDay: number // 하루(5시간이상~8시간이하)
    extraHour: number // 추가1시간
    monthly: number // 월대
  }
}

// 스카이 장비 단가표
export const SKY_PRICE_TABLE: SkyPriceEntry[] = [
  {
    equipment: "1톤",
    lengths: ["16M", "18M", "20M", "21M"],
    prices: { basic: 30, halfDay: 40, fiveHours: 50, fullDay: 60, extraHour: 10, monthly: 1200 }
  },
  {
    equipment: "2.5톤",
    lengths: ["22M", "24M", "25M"],
    prices: { basic: 30, halfDay: 40, fiveHours: 50, fullDay: 60, extraHour: 10, monthly: 1200 }
  },
  {
    equipment: "3.5톤",
    lengths: ["28M", "30M", "32M", "35M"],
    prices: { basic: 30, halfDay: 40, fiveHours: 50, fullDay: 60, extraHour: 10, monthly: 1200 }
  },
  {
    equipment: "5톤",
    lengths: ["38M", "40M", "45M"],
    prices: { basic: 40, halfDay: 50, fiveHours: 60, fullDay: 70, extraHour: 10, monthly: 1400 }
  },
  {
    equipment: "5톤",
    lengths: ["50M", "54M"],
    prices: { basic: 50, halfDay: 70, fiveHours: 0, fullDay: 100, extraHour: 15, monthly: 1700 }
  },
  {
    equipment: "18톤",
    lengths: ["58M", "60M"],
    prices: { basic: 90, halfDay: 90, fiveHours: 0, fullDay: 120, extraHour: 20, monthly: 2000 }
  },
  {
    equipment: "18톤",
    lengths: ["65M", "70M"],
    prices: { basic: 120, halfDay: 120, fiveHours: 0, fullDay: 150, extraHour: 25, monthly: 2200 }
  },
  {
    equipment: "19톤",
    lengths: ["75M"],
    prices: { basic: 130, halfDay: 130, fiveHours: 0, fullDay: 180, extraHour: 25, monthly: 2800 }
  },
  {
    equipment: "굴절3.5톤",
    lengths: ["28M"],
    prices: { basic: 70, halfDay: 70, fiveHours: 0, fullDay: 90, extraHour: 20, monthly: 1800 }
  },
  {
    equipment: "굴절5톤",
    lengths: ["40M"],
    prices: { basic: 100, halfDay: 100, fiveHours: 0, fullDay: 120, extraHour: 30, monthly: 2400 }
  },
  {
    equipment: "굴절60M",
    lengths: ["60M"],
    prices: { basic: 250, halfDay: 250, fiveHours: 0, fullDay: 250, extraHour: 40, monthly: 4000 }
  },
  {
    equipment: "굴절70M",
    lengths: ["70M"],
    prices: { basic: 350, halfDay: 350, fiveHours: 0, fullDay: 350, extraHour: 50, monthly: 5000 }
  }
]

// 구단가/중단가/신단가 가격 범위 비교표
export interface PriceTierRange {
  equipment: string
  lengths: string[]
  tiers: {
    basic: { old: [number, number], mid: [number, number], new: [number, number] }
    halfDay: { old: [number, number], mid: [number, number], new: [number, number] }
    fiveHours: { old: [number, number], mid: [number, number], new: [number, number] }
    fullDay: { old: [number, number], mid: [number, number], new: [number, number] }
  }
}

// 구단가/중단가/신단가 범위표 (단위: 만원)
// old: 구단가 범위, mid: 중단가 범위, new: 신단가 범위
// [min, max] - 해당 범위에 들면 그 단가 등급
export const PRICE_TIER_TABLE: PriceTierRange[] = [
  {
    equipment: "1톤",
    lengths: ["16M", "18M", "20M", "21M"],
    tiers: {
      basic: { old: [0, 25], mid: [25, 30], new: [30.0001, 999999] },
      halfDay: { old: [0, 35], mid: [35, 40], new: [40.0001, 999999] },
      fiveHours: { old: [0, 45], mid: [45, 50], new: [50.0001, 999999] },
      fullDay: { old: [0, 55], mid: [55, 60], new: [60.0001, 999999] }
    }
  },
  {
    equipment: "2.5톤",
    lengths: ["22M", "24M", "25M"],
    tiers: {
      basic: { old: [0, 25], mid: [25, 30], new: [30.0001, 999999] },
      halfDay: { old: [0, 35], mid: [35, 40], new: [40.0001, 999999] },
      fiveHours: { old: [0, 45], mid: [45, 50], new: [50.0001, 999999] },
      fullDay: { old: [0, 55], mid: [55, 60], new: [60.0001, 999999] }
    }
  },
  {
    equipment: "3.5톤",
    lengths: ["28M", "30M", "32M", "35M"],
    tiers: {
      basic: { old: [0, 25], mid: [25, 30], new: [30.0001, 999999] },
      halfDay: { old: [0, 35], mid: [35, 40], new: [40.0001, 999999] },
      fiveHours: { old: [0, 45], mid: [45, 50], new: [50.0001, 999999] },
      fullDay: { old: [0, 55], mid: [55, 60], new: [60.0001, 999999] }
    }
  },
  {
    equipment: "5톤",
    lengths: ["38M", "40M", "45M"],
    tiers: {
      basic: { old: [0, 35], mid: [35, 45], new: [45.0001, 999999] },
      halfDay: { old: [0, 45], mid: [45, 55], new: [55.0001, 999999] },
      fiveHours: { old: [0, 55], mid: [55, 65], new: [65.0001, 999999] },
      fullDay: { old: [0, 65], mid: [65, 70], new: [70.0001, 999999] }
    }
  },
  {
    equipment: "5톤",
    lengths: ["50M", "54M"],
    tiers: {
      basic: { old: [0, 45], mid: [45, 55], new: [55.0001, 999999] },
      halfDay: { old: [0, 65], mid: [65, 90], new: [90.0001, 999999] },
      fiveHours: { old: [0, 90], mid: [90, 100], new: [100.0001, 999999] },
      fullDay: { old: [0, 90], mid: [90, 100], new: [100.0001, 999999] }
    }
  },
  {
    equipment: "18톤",
    lengths: ["58M", "60M"],
    tiers: {
      basic: { old: [0, 85], mid: [85, 100], new: [100.0001, 999999] },
      halfDay: { old: [0, 85], mid: [85, 100], new: [100.0001, 999999] },
      fiveHours: { old: [0, 110], mid: [110, 120], new: [120.0001, 999999] },
      fullDay: { old: [0, 110], mid: [110, 120], new: [120.0001, 999999] }
    }
  },
  {
    equipment: "18톤",
    lengths: ["65M", "70M"],
    tiers: {
      basic: { old: [0, 100], mid: [100, 130], new: [130.0001, 999999] },
      halfDay: { old: [0, 100], mid: [100, 130], new: [130.0001, 999999] },
      fiveHours: { old: [0, 130], mid: [130, 150], new: [150.0001, 999999] },
      fullDay: { old: [0, 130], mid: [130, 150], new: [150.0001, 999999] }
    }
  },
  {
    equipment: "19톤",
    lengths: ["75M"],
    tiers: {
      basic: { old: [0, 110], mid: [110, 160], new: [160.0001, 999999] },
      halfDay: { old: [0, 110], mid: [110, 160], new: [160.0001, 999999] },
      fiveHours: { old: [0, 160], mid: [160, 180], new: [180.0001, 999999] },
      fullDay: { old: [0, 160], mid: [160, 180], new: [180.0001, 999999] }
    }
  },
  {
    equipment: "굴절3.5톤",
    lengths: ["28M"],
    tiers: {
      basic: { old: [0, 60], mid: [60, 80], new: [80.0001, 999999] },
      halfDay: { old: [0, 60], mid: [60, 80], new: [80.0001, 999999] },
      fiveHours: { old: [0, 80], mid: [80, 90], new: [90.0001, 999999] },
      fullDay: { old: [0, 80], mid: [80, 90], new: [90.0001, 999999] }
    }
  },
  {
    equipment: "굴절5톤",
    lengths: ["40M", "45M"],
    tiers: {
      basic: { old: [0, 85], mid: [85, 110], new: [110.0001, 999999] },
      halfDay: { old: [0, 85], mid: [85, 110], new: [110.0001, 999999] },
      fiveHours: { old: [0, 110], mid: [110, 120], new: [120.0001, 999999] },
      fullDay: { old: [0, 110], mid: [110, 120], new: [120.0001, 999999] }
    }
  },
  {
    equipment: "굴절60M",
    lengths: ["60M"],
    tiers: {
      basic: { old: [0, 229.9999], mid: [230, 249.9999], new: [250, 999999] },
      halfDay: { old: [0, 299.9999], mid: [300, 349.9999], new: [350, 999999] },
      fiveHours: { old: [0, 329.9999], mid: [330, 349.9999], new: [350, 999999] },
      fullDay: { old: [0, 229.9999], mid: [230, 249.9999], new: [250, 999999] }
    }
  },
  {
    equipment: "굴절70M",
    lengths: ["70M"],
    tiers: {
      basic: { old: [0, 329.9999], mid: [330, 349.9999], new: [350, 999999] },
      halfDay: { old: [0, 399.9999], mid: [400, 499.9999], new: [500, 999999] },
      fiveHours: { old: [0, 499.9999], mid: [500, 599.9999], new: [600, 999999] },
      fullDay: { old: [0, 329.9999], mid: [330, 349.9999], new: [350, 999999] }
    }
  }
]

// 작업 시간 타입
export type WorkDurationType = "basic" | "halfDay" | "fiveHours" | "fullDay"

// 작업 시간 문자열을 타입으로 변환
export function getWorkDurationType(duration: string): WorkDurationType {
  if (!duration) return "halfDay"
  
  // 1시간(기본)
  if (duration.includes("1시간") || duration === "기본") {
    return "basic"
  }
  // 반나절(4시간), 2시간, 3시간 -> halfDay
  if (duration.includes("반나절") || duration.includes("4시간") || 
      duration.includes("2시간") || duration.includes("3시간")) {
    return "halfDay"
  }
  // 5시간
  if (duration === "5시간" || duration.includes("5시간")) {
    return "fiveHours"
  }
  // 하루, 6시간, 7시간, 8시간, 1일 -> fullDay
  if (duration.includes("하루") || duration.includes("8시간") || 
      duration.includes("6시간") || duration.includes("7시간") ||
      duration === "1일") {
    return "fullDay"
  }
  // 월대
  if (duration.includes("월대") || duration.includes("월")) {
    return "fullDay"
  }
  
  return "halfDay" // 기본값
}

// 일수 기반 작업 시간에서 일수 추출 (예: "3일" -> 3)
export function extractDaysFromDuration(duration: string): number {
  if (!duration) return 1
  const match = duration.match(/(\d+)일/)
  if (match) return parseInt(match[1], 10)
  if (duration.includes("월대")) return 30 // 월대는 30일로 계산
  return 1
}

// 톤수 문자열 정규화 (예: "3.5톤" -> "3.5톤", "3톤" -> "3.5톤")
function normalizeEquipment(tonnage: string): string {
  if (!tonnage) return ""
  
  // 굴절 처리
  if (tonnage.includes("굴절")) {
    if (tonnage.includes("3.5") || tonnage.includes("3톤") || tonnage.includes("28")) return "굴절3.5톤"
    if (tonnage.includes("5톤") || tonnage.includes("40") || tonnage.includes("45")) return "굴절5톤"
    if (tonnage.includes("60")) return "굴절60M"
    if (tonnage.includes("70")) return "굴절70M"
    return "굴절3.5톤" // 기본 굴절
  }
  
  // 일반 스카이 - 더 구체적인 패턴부터 체크 (3.5톤이 5톤보다 먼저 와야 함)
  if (tonnage.includes("19톤") || tonnage.includes("19")) return "19톤"
  if (tonnage.includes("18톤") || tonnage.includes("18")) return "18톤"
  if (tonnage.includes("3.5톤") || tonnage.includes("3.5")) return "3.5톤"
  if (tonnage.includes("2.5톤") || tonnage.includes("2.5")) return "2.5톤"
  if (tonnage.includes("5톤") || tonnage === "5") return "5톤"
  if (tonnage.includes("1톤") || tonnage === "1") return "1톤"
  
  return tonnage
}

// 길이 문자열에서 숫자 추출 (예: "25M~32M" -> 25)
function extractLength(lengthStr: string): number {
  if (!lengthStr) return 0
  const match = lengthStr.match(/(\d+)/)
  return match ? parseInt(match[1], 10) : 0
}

// 장비 종류와 길이로 가격 테이블 찾기
export function findPriceEntry(tonnage: string, length: string): SkyPriceEntry | null {
  const normalizedEquip = normalizeEquipment(tonnage)
  const lengthNum = extractLength(length)
  
  // 길이에 맞는 엔트리 찾기
  for (const entry of SKY_PRICE_TABLE) {
    if (entry.equipment !== normalizedEquip) continue
    
    // 길이 범위 체크
    for (const l of entry.lengths) {
      const entryLength = extractLength(l)
      if (Math.abs(entryLength - lengthNum) <= 5 || entry.lengths.some(el => el.includes(`${lengthNum}M`))) {
        return entry
      }
    }
  }
  
  // 정확한 길이를 못 찾으면 장비 종류만으로 첫 번째 매칭
  return SKY_PRICE_TABLE.find(e => e.equipment === normalizedEquip) || null
}

// 장비 종류, 길이, 작업 시간으로 기본 가격 계산
export function calculateBasePrice(tonnage: string, length: string, duration: string): number {
  const entry = findPriceEntry(tonnage, length)
  if (!entry) return 0
  
  // 월대인 경우
  if (duration.includes("월대") || (duration.includes("월") && !duration.includes("반나절"))) {
    return entry.prices.monthly
  }
  
  // 일수 기반인 경우 (예: "2일", "3일", "3일 반나절 오전")
  const days = extractDaysFromDuration(duration)
  if (days > 1) {
    // 하루 단가 × 일수
    return entry.prices.fullDay * days
  }
  
  // 단일 작업시간 (반나절, 하루, 5시간 등)
  const durationType = getWorkDurationType(duration)
  return entry.prices[durationType] || entry.prices.halfDay
}

// 가격 범위 테이블 찾기
export function findPriceTierEntry(tonnage: string, length: string): PriceTierRange | null {
  const normalizedEquip = normalizeEquipment(tonnage)
  let lengthNum = extractLength(length)
  
  // length가 없으면 tonnage에서 길이 추출 시도 (예: "18톤 (65M~70M)" -> 65)
  if (lengthNum === 0 && tonnage) {
    const match = tonnage.match(/(\d+)M/i)
    if (match) {
      lengthNum = parseInt(match[1], 10)
    }
  }
  
  // 1단계: 정확한 길이 매칭 (lengths 배열에 해당 길이가 포함된 경우)
  if (lengthNum > 0) {
    for (const entry of PRICE_TIER_TABLE) {
      if (entry.equipment !== normalizedEquip) continue
      
      // 정확히 일치하는 길이가 있는지 확인
      if (entry.lengths.some(el => el.includes(`${lengthNum}M`))) {
        return entry
      }
    }
  }
  
  // 2단계: 범위 내 매칭 (가장 가까운 엔트리 찾기)
  if (lengthNum > 0) {
    let bestEntry: PriceTierRange | null = null
    let bestDiff = Infinity
    
    for (const entry of PRICE_TIER_TABLE) {
      if (entry.equipment !== normalizedEquip) continue
      
      for (const l of entry.lengths) {
        const entryLength = extractLength(l)
        const diff = Math.abs(entryLength - lengthNum)
        if (diff < bestDiff) {
          bestDiff = diff
          bestEntry = entry
        }
      }
    }
    
    if (bestEntry && bestDiff <= 10) {
      return bestEntry
    }
  }
  
  // 3단계: 길이 정보가 없으면 장비별 마지막 엔트리 반환 (보통 가장 큰 사이즈)
  const matchingEntries = PRICE_TIER_TABLE.filter(e => e.equipment === normalizedEquip)
  return matchingEntries.length > 0 ? matchingEntries[matchingEntries.length - 1] : null
}

// 가격과 장비 정보로 단가 등급 결정 (구단가/중단가/신단가)
export type PriceTier = "old" | "mid" | "new"

export function determinePriceTier(
  price: number, 
  tonnage: string, 
  length: string, 
  duration: string
): PriceTier {
  const entry = findPriceTierEntry(tonnage, length)
  if (!entry) {
    return "mid" // 기본값
  }
  
  const durationType = getWorkDurationType(duration)
  const tierRanges = entry.tiers[durationType]
  
  if (!tierRanges) return "mid"
  
  // 가격이 어느 범위에 속하는지 확인
  // 경계값은 중단가에 포함 (예: 40만원은 중단가)
  if (price <= tierRanges.old[1]) {
    return "old" // 구단가 (~35만원 이하)
  } else if (price <= tierRanges.mid[1]) {
    return "mid" // 중단가 (35만~40만원)
  } else {
    return "new" // 신단가 (40만원 초과)
  }
}

// 단가 등급에 따른 수수료 반환
export function getFeeByPriceTier(tier: PriceTier): number {
  switch (tier) {
    case "new": return 20000 // 신단가: 2만원
    case "mid": return 10000 // 중단가: 1만원
    case "old": return 0     // 구단가: 0원
    default: return 10000
  }
}

// 단가 등급 한글 라벨
export function getPriceTierLabel(tier: PriceTier): string {
  switch (tier) {
    case "new": return "신단가"
    case "mid": return "중단가"
    case "old": return "구단가"
    default: return "중단가"
  }
}

// ==========================================
// 사다리차 단가표 (단위: 만원, VAT별도)
// ==========================================

export interface LadderPriceEntry {
  floor: string        // 층수 (예: "2~5층")
  height: string       // 높이(m)
  onSite: {           // 현장
    basic: number      // 1시간(기본)
    halfDay: number    // 4시간(반나절)
    fullDay: number    // 8시간(하루)
    extraHour: number  // 추가1시간
  }
  moving: {           // 이삿짐 (톤수별)
    ton1: number
    ton5: number
    ton6: number
    ton7_5: number
    ton10: number
    ton12_5: number
    ton15: number
    ton17_5: number
    ton20: number
  }
}

// 사다리차 단가표
export const LADDER_PRICE_TABLE: LadderPriceEntry[] = [
  { floor: "2~5층", height: "13M", 
    onSite: { basic: 12, halfDay: 35, fullDay: 55, extraHour: 8 },
    moving: { ton1: 12, ton5: 15, ton6: 18, ton7_5: 21, ton10: 24, ton12_5: 27, ton15: 30, ton17_5: 33, ton20: 63 }
  },
  { floor: "6~7층", height: "18M",
    onSite: { basic: 13, halfDay: 35, fullDay: 55, extraHour: 8 },
    moving: { ton1: 13, ton5: 16, ton6: 19, ton7_5: 22, ton10: 25, ton12_5: 28, ton15: 31, ton17_5: 34, ton20: 37 }
  },
  { floor: "8~9층", height: "23M",
    onSite: { basic: 14, halfDay: 40, fullDay: 60, extraHour: 9 },
    moving: { ton1: 14, ton5: 17, ton6: 20, ton7_5: 23, ton10: 26, ton12_5: 29, ton15: 32, ton17_5: 35, ton20: 38 }
  },
  { floor: "10~11층", height: "28M",
    onSite: { basic: 15, halfDay: 45, fullDay: 65, extraHour: 10 },
    moving: { ton1: 15, ton5: 18, ton6: 21, ton7_5: 24, ton10: 27, ton12_5: 30, ton15: 33, ton17_5: 36, ton20: 39 }
  },
  { floor: "12~13층", height: "33M",
    onSite: { basic: 16, halfDay: 45, fullDay: 65, extraHour: 10 },
    moving: { ton1: 16, ton5: 19, ton6: 22, ton7_5: 25, ton10: 28, ton12_5: 31, ton15: 34, ton17_5: 37, ton20: 40 }
  },
  { floor: "14층", height: "35M",
    onSite: { basic: 17, halfDay: 45, fullDay: 65, extraHour: 10 },
    moving: { ton1: 17, ton5: 20, ton6: 23, ton7_5: 26, ton10: 29, ton12_5: 32, ton15: 35, ton17_5: 38, ton20: 41 }
  },
  { floor: "15층", height: "38M",
    onSite: { basic: 18, halfDay: 50, fullDay: 70, extraHour: 11 },
    moving: { ton1: 18, ton5: 21, ton6: 24, ton7_5: 27, ton10: 30, ton12_5: 33, ton15: 36, ton17_5: 39, ton20: 42 }
  },
  { floor: "16층", height: "40M",
    onSite: { basic: 19, halfDay: 50, fullDay: 70, extraHour: 11 },
    moving: { ton1: 19, ton5: 22, ton6: 25, ton7_5: 28, ton10: 31, ton12_5: 34, ton15: 37, ton17_5: 40, ton20: 43 }
  },
  { floor: "17층", height: "43M",
    onSite: { basic: 20, halfDay: 50, fullDay: 70, extraHour: 11 },
    moving: { ton1: 20, ton5: 23, ton6: 26, ton7_5: 29, ton10: 32, ton12_5: 35, ton15: 38, ton17_5: 41, ton20: 44 }
  },
  { floor: "18층", height: "45M",
    onSite: { basic: 22, halfDay: 60, fullDay: 80, extraHour: 12 },
    moving: { ton1: 22, ton5: 25, ton6: 28, ton7_5: 31, ton10: 34, ton12_5: 37, ton15: 40, ton17_5: 43, ton20: 46 }
  },
  { floor: "19층", height: "48M",
    onSite: { basic: 24, halfDay: 60, fullDay: 80, extraHour: 12 },
    moving: { ton1: 23, ton5: 26, ton6: 29, ton7_5: 32, ton10: 35, ton12_5: 39, ton15: 42, ton17_5: 45, ton20: 48 }
  },
  { floor: "20층", height: "50M",
    onSite: { basic: 26, halfDay: 60, fullDay: 80, extraHour: 12 },
    moving: { ton1: 25, ton5: 28, ton6: 31, ton7_5: 34, ton10: 37, ton12_5: 41, ton15: 44, ton17_5: 47, ton20: 50 }
  },
  { floor: "21층", height: "53M",
    onSite: { basic: 29, halfDay: 65, fullDay: 90, extraHour: 13 },
    moving: { ton1: 28, ton5: 31, ton6: 34, ton7_5: 37, ton10: 40, ton12_5: 47, ton15: 50, ton17_5: 53, ton20: 56 }
  },
  { floor: "22층", height: "55M",
    onSite: { basic: 32, halfDay: 65, fullDay: 90, extraHour: 13 },
    moving: { ton1: 31, ton5: 34, ton6: 37, ton7_5: 40, ton10: 43, ton12_5: 50, ton15: 53, ton17_5: 56, ton20: 59 }
  },
  { floor: "23층", height: "58M",
    onSite: { basic: 35, halfDay: 65, fullDay: 90, extraHour: 13 },
    moving: { ton1: 34, ton5: 37, ton6: 40, ton7_5: 43, ton10: 46, ton12_5: 53, ton15: 56, ton17_5: 59, ton20: 62 }
  },
  { floor: "24층", height: "61M",
    onSite: { basic: 40, halfDay: 75, fullDay: 100, extraHour: 15 },
    moving: { ton1: 38, ton5: 40, ton6: 43, ton7_5: 46, ton10: 49, ton12_5: 56, ton15: 59, ton17_5: 62, ton20: 65 }
  },
  { floor: "25층", height: "65M",
    onSite: { basic: 45, halfDay: 80, fullDay: 110, extraHour: 16 },
    moving: { ton1: 41, ton5: 43, ton6: 46, ton7_5: 49, ton10: 52, ton12_5: 59, ton15: 62, ton17_5: 65, ton20: 68 }
  }
]

// 사다리 작업 유형
export type LadderWorkType = "moving" | "onSite"

// 사다리 유형별 수수료 (관리자 설정 가능)
export const LADDER_TYPE_FEES = {
  moving: 3000,    // 이삿짐: 3천원
  onSite: 5000     // 현장: 5천원
}

// 스카이 단가별 수수료 (관리자 설정 가능)
export const SKY_TIER_FEES = {
  new: 20000,      // 신단가: 2만원
  mid: 10000,      // 중단가: 1만원
  old: 0           // 구단가: 0원
}

// 사다리 층수로 엔트리 찾기
export function findLadderPriceEntry(floor: string | number): LadderPriceEntry | null {
  let floorNum: number
  
  if (typeof floor === "string") {
    // "5층", "10~11층" 등에서 숫자 추출
    const match = floor.match(/(\d+)/)
    floorNum = match ? parseInt(match[1], 10) : 0
  } else {
    floorNum = floor
  }
  
  // 층수에 맞는 엔트리 찾기
  for (const entry of LADDER_PRICE_TABLE) {
    const floorMatch = entry.floor.match(/(\d+)(?:~(\d+))?/)
    if (floorMatch) {
      const minFloor = parseInt(floorMatch[1], 10)
      const maxFloor = floorMatch[2] ? parseInt(floorMatch[2], 10) : minFloor
      if (floorNum >= minFloor && floorNum <= maxFloor) {
        return entry
      }
    }
  }
  
  // 못 찾으면 가장 가까운 것 반환
  if (floorNum <= 5) return LADDER_PRICE_TABLE[0]
  if (floorNum >= 25) return LADDER_PRICE_TABLE[LADDER_PRICE_TABLE.length - 1]
  
  return null
}

// 사다리 기본 가격 계산
export function calculateLadderBasePrice(
  floor: string | number,
  workType: LadderWorkType,
  duration: string,
  tonnage?: string  // 이삿짐인 경우 톤수
): number {
  const entry = findLadderPriceEntry(floor)
  if (!entry) return 0
  
  if (workType === "onSite") {
    // 현장 작업
    if (duration.includes("1시간") || duration === "기본") {
      return entry.onSite.basic
    }
    if (duration.includes("반나절") || duration.includes("4시간")) {
      return entry.onSite.halfDay
    }
    if (duration.includes("하루") || duration.includes("8시간")) {
      return entry.onSite.fullDay
    }
    return entry.onSite.halfDay // 기본값
  } else {
    // 이삿짐 - 톤수에 따라 가격 결정
    if (!tonnage) return entry.moving.ton1
    
    if (tonnage.includes("20톤") || tonnage === "20") return entry.moving.ton20
    if (tonnage.includes("17.5톤") || tonnage === "17.5") return entry.moving.ton17_5
    if (tonnage.includes("15톤") || tonnage === "15") return entry.moving.ton15
    if (tonnage.includes("12.5톤") || tonnage === "12.5") return entry.moving.ton12_5
    if (tonnage.includes("10톤") || tonnage === "10") return entry.moving.ton10
    if (tonnage.includes("7.5톤") || tonnage === "7.5") return entry.moving.ton7_5
    if (tonnage.includes("6톤") || tonnage === "6") return entry.moving.ton6
    if (tonnage.includes("5톤") || tonnage === "5") return entry.moving.ton5
    if (tonnage.includes("1톤") || tonnage === "1") return entry.moving.ton1
    
    return entry.moving.ton1
  }
}

// ==========================================
// 전체 수수료 계산 함수
// ==========================================

// 발주 유형
export type OrderType = "general" | "designated" | "group"  // 전체발주, 지정발주, 모임방

/**
 * 스카이 수수료 계산
 * 전체발주/지정발주: 총작업금액 10% + 단가별수수료
 * 모임방: 방장 설정 금액 또는 기본 룰
 */
export function calculateSkyFee(
  totalPrice: number,          // 총작업금액 (만원 단위)
  priceTier: PriceTier,        // 단가 등급
  orderType: OrderType,        // 발주 유형
  groupFee?: number            // 모임방 방장 설정 수수료 (원)
): number {
  // 모임방이고 방장이 설정한 수수료가 있으면 그것을 사용
  if (orderType === "group" && groupFee !== undefined && groupFee >= 0) {
    return groupFee
  }
  
  // 전체발주/지정발주 또는 모임방 기본 룰
  const percentageFee = Math.floor(totalPrice * 10000 * 0.1) // 10%
  const tierFee = SKY_TIER_FEES[priceTier]
  
  return percentageFee + tierFee
}

/**
 * 사다리 수수료 계산
 * 전체발주/지정발주: 총작업금액 10% + 유형별수수료
 * 모임방: 방장 설정 금액 또는 기본 룰
 */
export function calculateLadderFee(
  totalPrice: number,          // 총작업금액 (만원 단위)
  workType: LadderWorkType,    // 이삿짐/현장
  orderType: OrderType,        // 발주 유형
  groupFee?: number            // 모임방 방장 설정 수수료 (원)
): number {
  // 모임방이고 방장이 설정한 수수료가 있으면 그것을 사용
  if (orderType === "group" && groupFee !== undefined && groupFee >= 0) {
    return groupFee
  }
  
  // 전체발주/지정발주 또는 모임방 기본 룰
  const percentageFee = Math.floor(totalPrice * 10000 * 0.1) // 10%
  const typeFee = LADDER_TYPE_FEES[workType]
  
  return percentageFee + typeFee
}

/**
 * 수수료 요약 정보 반환 (UI 표시용)
 */
export function getSkyFeeBreakdown(
  totalPrice: number,
  priceTier: PriceTier,
  orderType: OrderType,
  groupFee?: number
): { percentageFee: number; tierFee: number; totalFee: number; tierLabel: string } {
  if (orderType === "group" && groupFee !== undefined && groupFee >= 0) {
    return {
      percentageFee: 0,
      tierFee: groupFee,
      totalFee: groupFee,
      tierLabel: "모임방"
    }
  }
  
  const percentageFee = Math.floor(totalPrice * 10000 * 0.1)
  const tierFee = SKY_TIER_FEES[priceTier]
  
  return {
    percentageFee,
    tierFee,
    totalFee: percentageFee + tierFee,
    tierLabel: getPriceTierLabel(priceTier)
  }
}

export function getLadderFeeBreakdown(
  totalPrice: number,
  workType: LadderWorkType,
  orderType: OrderType,
  groupFee?: number
): { percentageFee: number; typeFee: number; totalFee: number; typeLabel: string } {
  if (orderType === "group" && groupFee !== undefined && groupFee >= 0) {
    return {
      percentageFee: 0,
      typeFee: groupFee,
      totalFee: groupFee,
      typeLabel: "모임방"
    }
  }
  
  const percentageFee = Math.floor(totalPrice * 10000 * 0.1)
  const typeFee = LADDER_TYPE_FEES[workType]
  
  return {
    percentageFee,
    typeFee,
    totalFee: percentageFee + typeFee,
    typeLabel: workType === "moving" ? "이삿짐" : "현장"
  }
}
