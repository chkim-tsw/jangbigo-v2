/**
 * 고소작업차(스카이) 제원표 - 톤수별 작업 가능 붐 길이 매핑
 * 
 * 발주하기 > 장비기종 선택과 동일한 데이터 소스
 */

// 톤수별 붐 길이 데이터
export const skyTonnageData = [
  { ton: "1톤",   lengths: ["16M", "18M", "20M", "21M"] },
  { ton: "2.5톤", lengths: ["22M", "24M", "25M"] },
  { ton: "3.5톤", lengths: ["26M", "28M", "30M", "32M", "34M"] },
  { ton: "5톤",   lengths: ["38M", "40M", "45M", "50M", "54M"] },
  { ton: "18톤",  lengths: ["58M", "60M", "65M", "70M"] },
  { ton: "19톤",  lengths: ["75M"] },
] as const

// 굴절 전용 데이터
export const skyArticulatedData = {
  ton: "굴절",
  lengths: ["3.5톤", "5톤", "60M", "70M"],
} as const

// 직진 톤수 목록 (차량 등록용)
export const skyTonnageList = skyTonnageData.map(d => d.ton)

// 전체 톤수 목록 (굴절 포함)
export const skyTonnageListAll = [...skyTonnageList, "굴절"]

// 장비 유형 목록
export const skyTypeList = ["직진", "굴절"] as const

// 고소작업차 옵션 목록
export const skyOptionsList = ["윈찌", "인버터", "단축"] as const

// 전고 높이 옵션 (2.3m ~ 4.0m, 0.1m 단위)
export const skyMaxHeightOptions = Array.from({ length: 18 }, (_, i) =>
  `${(2.3 + i * 0.1).toFixed(1)}m`
)

/**
 * 특정 톤수에 해당하는 붐 길이 목록 반환
 */
export function getLengthsForTonnage(tonnage: string): string[] {
  if (tonnage === "굴절") {
    return [...skyArticulatedData.lengths]
  }
  const found = skyTonnageData.find(d => d.ton === tonnage)
  return found ? [...found.lengths] : []
}

/**
 * 전체 붐 길이 목록 (직진만, 중복 없이)
 */
export function getAllStraightLengths(): string[] {
  return skyTonnageData.flatMap(d => [...d.lengths])
}

/**
 * 특정 붐 길이가 속하는 톤수 반환
 */
export function getTonnageForLength(length: string): string | null {
  for (const d of skyTonnageData) {
    if ((d.lengths as readonly string[]).includes(length)) return d.ton
  }
  if (skyArticulatedData.lengths.includes(length as typeof skyArticulatedData.lengths[number])) {
    return "굴절"
  }
  return null
}
