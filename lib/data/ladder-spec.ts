/**
 * 사다리차 제원표 - 층수별 작업 가능 톤수 매핑
 * 
 * 제원표 기준:
 * - 1톤:   2층~9층   (5m~26m)
 * - 1.4톤: 2층~10층  (5m~28m)
 * - 2.5톤: 3층~13층  (8m~36m)
 * - 3.5톤: 4층~16층  (11m~44m)
 * - 4.5톤: 5층~18층  (14m~48m)
 * - 5톤:   10층~25층 (28m~65m)
 */

// 사다리차 톤수별 작업 가능 층수 범위
export const ladderTonnageSpec: Record<string, { minFloor: number; maxFloor: number }> = {
  "1톤":   { minFloor: 2,  maxFloor: 9 },
  "1.4톤": { minFloor: 2,  maxFloor: 10 },
  "2.5톤": { minFloor: 3,  maxFloor: 13 },
  "3.5톤": { minFloor: 4,  maxFloor: 16 },
  "4.5톤": { minFloor: 5,  maxFloor: 18 },
  "5톤":   { minFloor: 10, maxFloor: 25 },
}

// 모든 사다리차 톤수 목록 (정렬순서)
export const ladderTonnageList = ["1톤", "1.4톤", "2.5톤", "3.5톤", "4.5톤", "5톤"]

// 층수 데이터 (2층~25층, 높이 포함)
export const ladderFloorData = [
  { floor: 2,  label: "2층",  height: "5m" },
  { floor: 3,  label: "3층",  height: "8m" },
  { floor: 4,  label: "4층",  height: "11m" },
  { floor: 5,  label: "5층",  height: "14m" },
  { floor: 6,  label: "6층",  height: "17m" },
  { floor: 7,  label: "7층",  height: "20m" },
  { floor: 8,  label: "8층",  height: "23m" },
  { floor: 9,  label: "9층",  height: "26m" },
  { floor: 10, label: "10층", height: "28m" },
  { floor: 11, label: "11층", height: "30m" },
  { floor: 12, label: "12층", height: "33m" },
  { floor: 13, label: "13층", height: "36m" },
  { floor: 14, label: "14층", height: "38m" },
  { floor: 15, label: "15층", height: "41m" },
  { floor: 16, label: "16층", height: "44m" },
  { floor: 17, label: "17층", height: "46m" },
  { floor: 18, label: "18층", height: "48m" },
  { floor: 19, label: "19층", height: "51m" },
  { floor: 20, label: "20층", height: "54m" },
  { floor: 21, label: "21층", height: "56m" },
  { floor: 22, label: "22층", height: "58m" },
  { floor: 23, label: "23층", height: "61m" },
  { floor: 24, label: "24층", height: "64m" },
  { floor: 25, label: "25층", height: "65m" },
]

/**
 * 특정 층수에서 작업 가능한 톤수 목록 반환
 */
export function getAvailableTonnagesForFloor(floorNumber: number): string[] {
  return ladderTonnageList.filter(tonnage => {
    const spec = ladderTonnageSpec[tonnage]
    if (!spec) return false
    return floorNumber >= spec.minFloor && floorNumber <= spec.maxFloor
  })
}

/**
 * 특정 층수에서 특정 톤수가 작업 가능한지 확인
 */
export function isTonnageAvailableForFloor(floorNumber: number, tonnage: string): boolean {
  const spec = ladderTonnageSpec[tonnage]
  if (!spec) return false
  return floorNumber >= spec.minFloor && floorNumber <= spec.maxFloor
}

/**
 * 특정 톤수의 작업 가능 층수 범위 텍스트 반환
 */
export function getTonnageFloorRange(tonnage: string): string {
  const spec = ladderTonnageSpec[tonnage]
  if (!spec) return ""
  return `${spec.minFloor}층~${spec.maxFloor}층`
}
