import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import { skyPriceTable, ladderPriceTable, feeSettings } from "./schema"

const connectionString = process.env.DATABASE_URL!
const client = postgres(connectionString)
const db = drizzle(client)

// ==================== 스카이 단가표 시드 (12행) ====================
const skyPriceRows = [
  {
    id: "sky-001", equipment: "1톤", lengths: [16, 18, 20, 21],
    priceBasic: 30, priceHalfDay: 40, priceHour5: 50, priceFullDay: 60, priceExtraHour: 10, priceMonthly: 1200,
    gradeThresholds: {
      basic: { maxOld: 249999, maxMid: 299999 },
      halfDay: { maxOld: 349999, maxMid: 399999 },
      hour5: { maxOld: 449999, maxMid: 499999 },
      fullDay: { maxOld: 549999, maxMid: 599999 },
    },
  },
  {
    id: "sky-002", equipment: "2.5톤", lengths: [22, 24, 25],
    priceBasic: 30, priceHalfDay: 40, priceHour5: 50, priceFullDay: 60, priceExtraHour: 10, priceMonthly: 1200,
    gradeThresholds: {
      basic: { maxOld: 249999, maxMid: 299999 },
      halfDay: { maxOld: 349999, maxMid: 399999 },
      hour5: { maxOld: 449999, maxMid: 499999 },
      fullDay: { maxOld: 549999, maxMid: 599999 },
    },
  },
  {
    id: "sky-003", equipment: "3.5톤", lengths: [26, 28, 30, 32, 34],
    priceBasic: 30, priceHalfDay: 40, priceHour5: 50, priceFullDay: 60, priceExtraHour: 10, priceMonthly: 1200,
    gradeThresholds: {
      basic: { maxOld: 249999, maxMid: 299999 },
      halfDay: { maxOld: 349999, maxMid: 399999 },
      hour5: { maxOld: 449999, maxMid: 499999 },
      fullDay: { maxOld: 549999, maxMid: 599999 },
    },
  },
  {
    id: "sky-004", equipment: "5톤", lengths: [38, 40, 45],
    priceBasic: 40, priceHalfDay: 50, priceHour5: 60, priceFullDay: 70, priceExtraHour: 10, priceMonthly: 1400,
    gradeThresholds: {
      basic: { maxOld: 349999, maxMid: 399999 },
      halfDay: { maxOld: 449999, maxMid: 499999 },
      hour5: { maxOld: 549999, maxMid: 649999 },
      fullDay: { maxOld: 649999, maxMid: 699999 },
    },
  },
  {
    id: "sky-005", equipment: "5톤", lengths: [50, 54],
    priceBasic: 50, priceHalfDay: 70, priceHour5: 100, priceFullDay: 100, priceExtraHour: 15, priceMonthly: 1700,
    gradeThresholds: {
      basic: { maxOld: 449999, maxMid: 499999 },
      halfDay: { maxOld: 649999, maxMid: 699999 },
      hour5: { maxOld: 899999, maxMid: 999999 },
      fullDay: { maxOld: 899999, maxMid: 999999 },
    },
  },
  {
    id: "sky-006", equipment: "18톤", lengths: [58, 60],
    priceBasic: 90, priceHalfDay: 90, priceHour5: 120, priceFullDay: 120, priceExtraHour: 20, priceMonthly: 2000,
    gradeThresholds: {
      basic: { maxOld: 849999, maxMid: 899999 },
      halfDay: { maxOld: 849999, maxMid: 899999 },
      hour5: { maxOld: 1099999, maxMid: 1199999 },
      fullDay: { maxOld: 1099999, maxMid: 1199999 },
    },
  },
  {
    id: "sky-007", equipment: "18톤", lengths: [65, 70],
    priceBasic: 120, priceHalfDay: 120, priceHour5: 150, priceFullDay: 150, priceExtraHour: 25, priceMonthly: 2200,
    gradeThresholds: {
      basic: { maxOld: 999999, maxMid: 1199999 },
      halfDay: { maxOld: 999999, maxMid: 1199999 },
      hour5: { maxOld: 1299999, maxMid: 1499999 },
      fullDay: { maxOld: 1299999, maxMid: 1499999 },
    },
  },
  {
    id: "sky-008", equipment: "19톤", lengths: [75],
    priceBasic: 130, priceHalfDay: 130, priceHour5: 180, priceFullDay: 180, priceExtraHour: 25, priceMonthly: 2800,
    gradeThresholds: {
      basic: { maxOld: 1099999, maxMid: 1299999 },
      halfDay: { maxOld: 1099999, maxMid: 1299999 },
      hour5: { maxOld: 1599999, maxMid: 1799999 },
      fullDay: { maxOld: 1599999, maxMid: 1799999 },
    },
  },
  {
    id: "sky-009", equipment: "굴절3.5톤", lengths: [28],
    priceBasic: 70, priceHalfDay: 70, priceHour5: 90, priceFullDay: 90, priceExtraHour: 20, priceMonthly: 1800,
    gradeThresholds: {
      basic: { maxOld: 599999, maxMid: 699999 },
      halfDay: { maxOld: 599999, maxMid: 699999 },
      hour5: { maxOld: 799999, maxMid: 899999 },
      fullDay: { maxOld: 799999, maxMid: 899999 },
    },
  },
  {
    id: "sky-010", equipment: "굴절5톤", lengths: [40, 45],
    priceBasic: 100, priceHalfDay: 100, priceHour5: 120, priceFullDay: 120, priceExtraHour: 30, priceMonthly: 2400,
    gradeThresholds: {
      basic: { maxOld: 849999, maxMid: 999999 },
      halfDay: { maxOld: 849999, maxMid: 999999 },
      hour5: { maxOld: 1099999, maxMid: 1199999 },
      fullDay: { maxOld: 1099999, maxMid: 1199999 },
    },
  },
  {
    id: "sky-011", equipment: "굴절60M", lengths: [60],
    priceBasic: 250, priceHalfDay: 250, priceHour5: 250, priceFullDay: 250, priceExtraHour: 40, priceMonthly: 4000,
    gradeThresholds: {
      basic: { maxOld: 2299999, maxMid: 2499999 },
      halfDay: { maxOld: 2299999, maxMid: 2499999 },
      hour5: { maxOld: 2299999, maxMid: 2499999 },
      fullDay: { maxOld: 2299999, maxMid: 2499999 },
    },
  },
  {
    id: "sky-012", equipment: "굴절70M", lengths: [70],
    priceBasic: 350, priceHalfDay: 350, priceHour5: 350, priceFullDay: 350, priceExtraHour: 50, priceMonthly: 5000,
    gradeThresholds: {
      basic: { maxOld: 3299999, maxMid: 3499999 },
      halfDay: { maxOld: 3299999, maxMid: 3499999 },
      hour5: { maxOld: 3299999, maxMid: 3499999 },
      fullDay: { maxOld: 3299999, maxMid: 3499999 },
    },
  },
]

// ==================== 사다리 단가표 시드 (17행) ====================
const ladderPriceRows = [
  { id: "ldr-001", floor: "2~5층", floorMin: 2, floorMax: 5, height: 13,
    onsiteHour1: 12, onsiteHour4: 35, onsiteHour8: 55, onsiteExtraHour: 8,
    movingTon1: 12, movingTon5: 15, movingTon6: 18, movingTon7_5: 21, movingTon10: 24, movingTon12_5: 27, movingTon15: 30, movingTon17_5: 33, movingTon20: 36 },
  { id: "ldr-002", floor: "6~7층", floorMin: 6, floorMax: 7, height: 18,
    onsiteHour1: 13, onsiteHour4: 35, onsiteHour8: 55, onsiteExtraHour: 8,
    movingTon1: 13, movingTon5: 16, movingTon6: 19, movingTon7_5: 22, movingTon10: 25, movingTon12_5: 28, movingTon15: 31, movingTon17_5: 34, movingTon20: 37 },
  { id: "ldr-003", floor: "8~9층", floorMin: 8, floorMax: 9, height: 23,
    onsiteHour1: 14, onsiteHour4: 40, onsiteHour8: 60, onsiteExtraHour: 9,
    movingTon1: 14, movingTon5: 17, movingTon6: 20, movingTon7_5: 23, movingTon10: 26, movingTon12_5: 29, movingTon15: 32, movingTon17_5: 35, movingTon20: 38 },
  { id: "ldr-004", floor: "10~11층", floorMin: 10, floorMax: 11, height: 28,
    onsiteHour1: 15, onsiteHour4: 45, onsiteHour8: 65, onsiteExtraHour: 10,
    movingTon1: 15, movingTon5: 18, movingTon6: 21, movingTon7_5: 24, movingTon10: 27, movingTon12_5: 30, movingTon15: 33, movingTon17_5: 36, movingTon20: 39 },
  { id: "ldr-005", floor: "12~13층", floorMin: 12, floorMax: 13, height: 33,
    onsiteHour1: 16, onsiteHour4: 45, onsiteHour8: 65, onsiteExtraHour: 10,
    movingTon1: 16, movingTon5: 19, movingTon6: 22, movingTon7_5: 25, movingTon10: 28, movingTon12_5: 31, movingTon15: 34, movingTon17_5: 37, movingTon20: 40 },
  { id: "ldr-006", floor: "14층", floorMin: 14, floorMax: 14, height: 35,
    onsiteHour1: 17, onsiteHour4: 45, onsiteHour8: 65, onsiteExtraHour: 10,
    movingTon1: 17, movingTon5: 20, movingTon6: 23, movingTon7_5: 26, movingTon10: 29, movingTon12_5: 32, movingTon15: 35, movingTon17_5: 38, movingTon20: 41 },
  { id: "ldr-007", floor: "15층", floorMin: 15, floorMax: 15, height: 38,
    onsiteHour1: 18, onsiteHour4: 50, onsiteHour8: 70, onsiteExtraHour: 11,
    movingTon1: 18, movingTon5: 21, movingTon6: 24, movingTon7_5: 27, movingTon10: 30, movingTon12_5: 33, movingTon15: 36, movingTon17_5: 39, movingTon20: 42 },
  { id: "ldr-008", floor: "16층", floorMin: 16, floorMax: 16, height: 40,
    onsiteHour1: 19, onsiteHour4: 50, onsiteHour8: 70, onsiteExtraHour: 11,
    movingTon1: 19, movingTon5: 22, movingTon6: 25, movingTon7_5: 28, movingTon10: 31, movingTon12_5: 34, movingTon15: 37, movingTon17_5: 40, movingTon20: 43 },
  { id: "ldr-009", floor: "17층", floorMin: 17, floorMax: 17, height: 43,
    onsiteHour1: 20, onsiteHour4: 50, onsiteHour8: 70, onsiteExtraHour: 11,
    movingTon1: 20, movingTon5: 23, movingTon6: 26, movingTon7_5: 29, movingTon10: 32, movingTon12_5: 35, movingTon15: 38, movingTon17_5: 41, movingTon20: 44 },
  { id: "ldr-010", floor: "18층", floorMin: 18, floorMax: 18, height: 45,
    onsiteHour1: 22, onsiteHour4: 60, onsiteHour8: 80, onsiteExtraHour: 12,
    movingTon1: 22, movingTon5: 25, movingTon6: 28, movingTon7_5: 31, movingTon10: 34, movingTon12_5: 37, movingTon15: 40, movingTon17_5: 43, movingTon20: 46 },
  { id: "ldr-011", floor: "19층", floorMin: 19, floorMax: 19, height: 48,
    onsiteHour1: 24, onsiteHour4: 60, onsiteHour8: 80, onsiteExtraHour: 12,
    movingTon1: 23, movingTon5: 26, movingTon6: 29, movingTon7_5: 32, movingTon10: 35, movingTon12_5: 39, movingTon15: 42, movingTon17_5: 45, movingTon20: 48 },
  { id: "ldr-012", floor: "20층", floorMin: 20, floorMax: 20, height: 50,
    onsiteHour1: 26, onsiteHour4: 60, onsiteHour8: 80, onsiteExtraHour: 12,
    movingTon1: 25, movingTon5: 28, movingTon6: 31, movingTon7_5: 34, movingTon10: 37, movingTon12_5: 41, movingTon15: 44, movingTon17_5: 47, movingTon20: 50 },
  { id: "ldr-013", floor: "21층", floorMin: 21, floorMax: 21, height: 53,
    onsiteHour1: 29, onsiteHour4: 65, onsiteHour8: 90, onsiteExtraHour: 13,
    movingTon1: 28, movingTon5: 31, movingTon6: 34, movingTon7_5: 37, movingTon10: 40, movingTon12_5: 47, movingTon15: 50, movingTon17_5: 53, movingTon20: 56 },
  { id: "ldr-014", floor: "22층", floorMin: 22, floorMax: 22, height: 55,
    onsiteHour1: 32, onsiteHour4: 65, onsiteHour8: 90, onsiteExtraHour: 13,
    movingTon1: 31, movingTon5: 34, movingTon6: 37, movingTon7_5: 40, movingTon10: 43, movingTon12_5: 50, movingTon15: 53, movingTon17_5: 56, movingTon20: 59 },
  { id: "ldr-015", floor: "23층", floorMin: 23, floorMax: 23, height: 58,
    onsiteHour1: 35, onsiteHour4: 65, onsiteHour8: 90, onsiteExtraHour: 13,
    movingTon1: 34, movingTon5: 37, movingTon6: 40, movingTon7_5: 43, movingTon10: 46, movingTon12_5: 53, movingTon15: 56, movingTon17_5: 59, movingTon20: 62 },
  { id: "ldr-016", floor: "24층", floorMin: 24, floorMax: 24, height: 61,
    onsiteHour1: 40, onsiteHour4: 75, onsiteHour8: 100, onsiteExtraHour: 15,
    movingTon1: 38, movingTon5: 40, movingTon6: 43, movingTon7_5: 46, movingTon10: 49, movingTon12_5: 56, movingTon15: 59, movingTon17_5: 62, movingTon20: 65 },
  { id: "ldr-017", floor: "25층", floorMin: 25, floorMax: 25, height: 65,
    onsiteHour1: 45, onsiteHour4: 80, onsiteHour8: 110, onsiteExtraHour: 16,
    movingTon1: 41, movingTon5: 43, movingTon6: 46, movingTon7_5: 49, movingTon10: 52, movingTon12_5: 59, movingTon15: 62, movingTon17_5: 65, movingTon20: 68 },
]

// ==================== 수수료 설정 시드 (10행) ====================
const feeSettingRows = [
  { id: "fee-001", key: "BASE_RATE", value: "0.1", description: "기본 수수료율 (10%)" },
  { id: "fee-002", key: "SKY_NEW", value: "20000", description: "스카이 신단가 추가 수수료 (원)" },
  { id: "fee-003", key: "SKY_MID", value: "10000", description: "스카이 중단가 추가 수수료 (원)" },
  { id: "fee-004", key: "SKY_OLD", value: "0", description: "스카이 구단가 추가 수수료 (원)" },
  { id: "fee-005", key: "LADDER_ONSITE", value: "5000", description: "사다리 현장 추가 수수료 (원)" },
  { id: "fee-006", key: "LADDER_MOVING", value: "3000", description: "사다리 이삿짐 추가 수수료 (원)" },
  { id: "fee-007", key: "REFUND_RATE_24H", value: "1.0", description: "24시간 이전 취소 환불률 (100%)" },
  { id: "fee-008", key: "REFUND_RATE_12H", value: "0.5", description: "12시간 이전 취소 환불률 (50%)" },
  { id: "fee-009", key: "REFUND_RATE_UNDER_12H", value: "0.0", description: "12시간 이내 취소 환불률 (0%)" },
  { id: "fee-010", key: "MIN_HOLD_AMOUNT", value: "10000", description: "최소 홀드 금액 (원)" },
]

async function seed() {
  console.log("Seeding sky_price_table (12 rows)...")
  await db.insert(skyPriceTable).values(skyPriceRows).onConflictDoNothing()

  console.log("Seeding ladder_price_table (17 rows)...")
  await db.insert(ladderPriceTable).values(ladderPriceRows).onConflictDoNothing()

  console.log("Seeding fee_settings (10 rows)...")
  await db.insert(feeSettings).values(feeSettingRows).onConflictDoNothing()

  console.log("Seed completed!")
  process.exit(0)
}

seed().catch((err) => {
  console.error("Seed failed:", err)
  process.exit(1)
})
