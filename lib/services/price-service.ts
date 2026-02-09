import { eq, and, gte, lte } from "drizzle-orm"
import { db } from "@/lib/db"
import { skyPriceTable, ladderPriceTable, feeSettings } from "@/lib/db/schema"

// ==================== 타입 ====================

export type PriceGrade = "old" | "mid" | "new"
export type PriceCategory = "basic" | "halfDay" | "hour5" | "fullDay" | "extended"
export type TimeSlotType = "주간" | "야간" | "심야"

interface NightSurchargeResult {
  basePrice: number       // 만원
  nightSurcharge: number  // 만원
  lateNightSurcharge: number // 만원
  totalSurcharge: number  // 만원
  totalPrice: number      // 만원
  breakdown: {
    dayHours: number
    nightHours: number
    lateNightHours: number
    dayPrice: number
    nightPrice: number
    lateNightPrice: number
  }
}

interface SkyPriceForOrderResult {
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
}

// ==================== 시간대 유틸리티 ====================

/** 시간대 구분: 주간 06~19, 야간 19~22, 심야 22~06 */
export function getTimeSlotType(hour: number): TimeSlotType {
  if (hour >= 6 && hour < 19) return "주간"
  if (hour >= 19 && hour < 22) return "야간"
  return "심야"
}

/** 도착시간 + 작업시간 → 시간대별 분배 */
export function calculateWorkTimeSlots(arrivalTime: string, workHours: number) {
  const [hourStr, minuteStr] = arrivalTime.split(":")
  const startHour = parseInt(hourStr, 10)
  const startMinute = parseInt(minuteStr || "0", 10)
  const startTime = startHour + startMinute / 60

  let dayHours = 0
  let nightHours = 0
  let lateNightHours = 0

  for (let i = 0; i < workHours; i++) {
    const currentHour = Math.floor((startTime + i) % 24)
    const slot = getTimeSlotType(currentHour)
    if (slot === "주간") dayHours++
    else if (slot === "야간") nightHours++
    else lateNightHours++
  }

  return { totalHours: workHours, dayHours, nightHours, lateNightHours }
}

/** 작업시간 문자열 → 시간(숫자) */
export function parseHoursFromDuration(duration: string): number {
  if (!duration) return 8
  const dayMatch = duration.match(/(\d+)\s*일/)
  if (dayMatch) return parseInt(dayMatch[1], 10) * 8
  if (duration.includes("월대") || duration.includes("월")) return 8 * 22
  if (duration.includes("반나절") || duration.includes("반일") || duration === "오전" || duration === "오후") return 4
  if (duration.includes("하루") || duration.includes("8시간")) return 8
  const hourMatch = duration.match(/(\d+)\s*시간/)
  if (hourMatch) return parseInt(hourMatch[1], 10)
  return 8
}

/** 작업시간 문자열 → 다일 일수 (2일 이상이면 반환, 아니면 0) */
export function extractDaysFromWorkDuration(duration: string): number {
  if (!duration) return 0
  const dayMatch = duration.match(/(\d+)\s*일/)
  if (dayMatch) {
    const days = parseInt(dayMatch[1], 10)
    return days >= 2 ? days : 0
  }
  if (duration.includes("월대") || (duration.includes("월") && !duration.includes("반나절"))) return 22
  return 0
}

/** 시간 기반 가격 카테고리 결정 */
function getPriceCategory(hours: number): PriceCategory {
  if (hours <= 1) return "basic"
  if (hours <= 4) return "halfDay"
  if (hours === 5) return "hour5"
  if (hours <= 8) return "fullDay"
  return "extended"
}

// ==================== DB 조회 ====================

/** 스카이 단가행 조회 (equipment + lengths 매칭) */
async function findSkyRow(equipment: string, length: number) {
  const rows = await db.select().from(skyPriceTable).where(eq(skyPriceTable.equipment, equipment))
  return rows.find((r) => (r.lengths as number[]).includes(length)) ?? null
}

/** 사다리 단가행 조회 (층수 범위) */
async function findLadderRow(floor: number) {
  const rows = await db
    .select()
    .from(ladderPriceTable)
    .where(and(lte(ladderPriceTable.floorMin, floor), gte(ladderPriceTable.floorMax, floor)))
  return rows[0] ?? null
}

/** fee_settings에서 키로 값 조회 */
async function getFeeSetting(key: string): Promise<number> {
  const rows = await db.select().from(feeSettings).where(eq(feeSettings.key, key))
  return rows[0] ? Number(rows[0].value) : 0
}

// ==================== 스카이 가격 계산 ====================

/** 스카이 기본 가격 계산 (시간 기반, 만원 단위) */
export async function calculateSkyPrice(
  equipment: string,
  length: number,
  hours: number
): Promise<number | null> {
  const row = await findSkyRow(equipment, length)
  if (!row) return null

  if (hours <= 1) return row.priceBasic
  if (hours <= 4) return row.priceHalfDay
  if (hours === 5) return row.priceHour5
  if (hours <= 8) return row.priceFullDay
  // 8시간 초과
  return row.priceFullDay + (hours - 8) * row.priceExtraHour
}

/** 스카이 가격 (야간/심야 할증 포함) */
export async function calculateSkyPriceWithNightSurcharge(
  equipment: string,
  length: number,
  arrivalTime: string,
  workHours: number
): Promise<NightSurchargeResult | null> {
  const row = await findSkyRow(equipment, length)
  if (!row) return null

  const { dayHours, nightHours, lateNightHours } = calculateWorkTimeSlots(arrivalTime, workHours)
  const basePrice = await calculateSkyPrice(equipment, length, workHours)
  if (basePrice === null) return null

  const hourlyRate = basePrice / workHours

  const dayPrice = Math.round(hourlyRate * dayHours)
  // 야간(19~22시): 0.5배 추가, 심야(22~06시): 1.0배 추가
  const nightPrice = Math.round(hourlyRate * nightHours * 1.5)
  const lateNightPrice = Math.round(hourlyRate * lateNightHours * 2.0)

  const nightSurcharge = Math.round(hourlyRate * nightHours * 0.5)
  const lateNightSurcharge = Math.round(hourlyRate * lateNightHours * 1.0)
  const totalSurcharge = nightSurcharge + lateNightSurcharge
  const totalPrice = Math.round(basePrice + totalSurcharge)

  return {
    basePrice,
    nightSurcharge,
    lateNightSurcharge,
    totalSurcharge,
    totalPrice,
    breakdown: { dayHours, nightHours, lateNightHours, dayPrice, nightPrice, lateNightPrice },
  }
}

/** 발주 화면용 스카이 가격 통합 계산 */
export async function calculateSkyPriceForOrder(
  equipment: string,
  length: number,
  workDuration: string,
  arrivalTime?: string
): Promise<SkyPriceForOrderResult | null> {
  const days = extractDaysFromWorkDuration(workDuration)
  const isMultiDay = days >= 2

  let basePrice: number
  let dailyRate = 0

  if (isMultiDay) {
    // 다일: fullDay * 일수
    const row = await findSkyRow(equipment, length)
    if (!row) return null
    dailyRate = row.priceFullDay
    basePrice = dailyRate * days
  } else {
    const hours = parseHoursFromDuration(workDuration)
    const calc = await calculateSkyPrice(equipment, length, hours)
    if (calc === null) return null
    basePrice = calc
  }

  // 야간 할증
  if (arrivalTime) {
    if (isMultiDay) {
      const oneDay = await calculateSkyPriceWithNightSurcharge(equipment, length, arrivalTime, 8)
      if (oneDay) {
        const totalSurcharge = oneDay.totalSurcharge * days
        return {
          basePrice,
          totalPrice: basePrice + totalSurcharge,
          days,
          dailyRate,
          nightInfo: {
            dayHours: oneDay.breakdown.dayHours * days,
            nightHours: oneDay.breakdown.nightHours * days,
            lateNightHours: oneDay.breakdown.lateNightHours * days,
            surchargeMultiplier: (basePrice + totalSurcharge) / basePrice,
          },
        }
      }
    } else {
      const hours = parseHoursFromDuration(workDuration)
      const result = await calculateSkyPriceWithNightSurcharge(equipment, length, arrivalTime, hours)
      if (result) {
        return {
          basePrice,
          totalPrice: result.totalPrice,
          nightInfo: {
            dayHours: result.breakdown.dayHours,
            nightHours: result.breakdown.nightHours,
            lateNightHours: result.breakdown.lateNightHours,
            surchargeMultiplier: result.totalPrice / basePrice,
          },
        }
      }
    }
  }

  return {
    basePrice,
    totalPrice: basePrice,
    ...(isMultiDay ? { days, dailyRate } : {}),
  }
}

// ==================== 스카이 가격 등급 판정 ====================

/** 스카이 가격 등급 판정 (구단가/중단가/신단가) */
export async function determineSkyPriceGrade(
  equipment: string,
  length: number,
  hours: number,
  priceInWon: number,
  arrivalTime?: string
): Promise<{ grade: PriceGrade; label: string; fee: number } | null> {
  const row = await findSkyRow(equipment, length)
  if (!row || !row.gradeThresholds) return null

  const thresholds = row.gradeThresholds as {
    basic: { maxOld: number; maxMid: number }
    halfDay: { maxOld: number; maxMid: number }
    hour5: { maxOld: number; maxMid: number }
    fullDay: { maxOld: number; maxMid: number }
  }

  let range: { maxOld: number; maxMid: number }
  if (hours <= 1) range = thresholds.basic
  else if (hours <= 4) range = thresholds.halfDay
  else range = thresholds.fullDay

  // 할증 배율 적용
  let multiplier = 1.0
  if (arrivalTime) {
    const { dayHours, nightHours, lateNightHours } = calculateWorkTimeSlots(arrivalTime, hours)
    if (hours > 0) {
      multiplier = ((dayHours * 1.0) + (nightHours * 1.5) + (lateNightHours * 2.0)) / hours
    }
  }

  const adjustedMaxOld = Math.round(range.maxOld * multiplier)
  const adjustedMaxMid = Math.round(range.maxMid * multiplier)

  // fee_settings에서 등급별 수수료 조회
  const [skyNew, skyMid, skyOld] = await Promise.all([
    getFeeSetting("SKY_NEW"),
    getFeeSetting("SKY_MID"),
    getFeeSetting("SKY_OLD"),
  ])

  if (priceInWon <= adjustedMaxOld) {
    return { grade: "old", label: "구단가", fee: skyOld }
  }
  if (priceInWon <= adjustedMaxMid) {
    return { grade: "mid", label: "중단가", fee: skyMid }
  }
  return { grade: "new", label: "신단가", fee: skyNew }
}

// ==================== 사다리 가격 계산 ====================

/** 사다리 현장 가격 계산 (층수 + 시간, 만원 단위) */
export async function calculateLadderOnsitePrice(
  floor: number,
  hours: number
): Promise<number | null> {
  const row = await findLadderRow(floor)
  if (!row) return null

  if (hours <= 1) return row.onsiteHour1
  if (hours <= 3) return row.onsiteHour1 + (hours - 1) * row.onsiteExtraHour
  if (hours <= 4) return row.onsiteHour4
  if (hours <= 7) return row.onsiteHour4 + (hours - 4) * row.onsiteExtraHour
  if (hours <= 8) return row.onsiteHour8
  return row.onsiteHour8 + (hours - 8) * row.onsiteExtraHour
}

/** 사다리 현장 발주 화면용 (문자열 workDuration 처리) */
export async function calculateLadderOnsitePriceForOrder(
  floor: number,
  workDuration: string
): Promise<number | null> {
  const row = await findLadderRow(floor)
  if (!row) return null

  // 반나절 패키지
  if (workDuration === "4시간" || workDuration.includes("반나절") || workDuration === "오전" || workDuration === "오후") {
    return row.onsiteHour4
  }
  // 하루 패키지
  if (workDuration === "1일" || workDuration.includes("하루") || workDuration === "8시간") {
    return row.onsiteHour8
  }
  // 다일 (2일, 3일 등)
  const dayMatch = workDuration.match(/^(\d+)일$/)
  if (dayMatch) {
    return row.onsiteHour8 * parseInt(dayMatch[1], 10)
  }
  // 월대
  if (workDuration.includes("월대") || workDuration.includes("월")) {
    return row.onsiteHour8 * 22
  }
  // 시간 단위
  const hours = parseHoursFromDuration(workDuration)
  return calculateLadderOnsitePrice(floor, hours)
}

/** 사다리 이삿짐 가격 계산 (층수 + 톤수, 만원 단위) */
export async function calculateLadderMovingPrice(
  floor: number,
  tonnage: string,
  isLoadAndUnload: boolean = false
): Promise<number | null> {
  const row = await findLadderRow(floor)
  if (!row) return null

  const normalized = tonnage.replace(/짐$/, "")

  // 톤수 → 컬럼 매핑
  const tonMap: Record<string, keyof typeof row> = {
    "1톤": "movingTon1",
    "5톤": "movingTon5",
    "6톤": "movingTon6",
    "7.5톤": "movingTon7_5",
    "10톤": "movingTon10",
    "12.5톤": "movingTon12_5",
    "15톤": "movingTon15",
    "17.5톤": "movingTon17_5",
    "20톤": "movingTon20",
  }

  const col = tonMap[normalized]
  if (!col) return null

  const price = row[col] as number
  return isLoadAndUnload ? price * 2 : price
}
