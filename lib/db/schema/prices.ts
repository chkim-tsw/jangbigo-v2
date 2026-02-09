import {
  pgTable,
  varchar,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core"
import { members } from "./members"

// ==================== sky_price_table (스카이 단가표) ====================
export const skyPriceTable = pgTable("sky_price_table", {
  id: varchar("id", { length: 20 }).primaryKey(),
  equipment: varchar("equipment", { length: 30 }).notNull(), // '1톤', '5톤', '18톤', '굴절3.5톤' 등
  lengths: jsonb("lengths").$type<number[]>().notNull(), // [16, 18, 20, 21] M 단위
  priceBasic: integer("price_basic").notNull(), // 기본(1시간 이하) 만원
  priceHalfDay: integer("price_half_day").notNull(), // 반나절(1~4시간) 만원
  priceHour5: integer("price_hour5").notNull(), // 5시간 만원
  priceFullDay: integer("price_full_day").notNull(), // 하루(5~8시간) 만원
  priceExtraHour: integer("price_extra_hour").notNull(), // 추가1시간 만원
  priceMonthly: integer("price_monthly").notNull(), // 월대 만원
  // 가격 등급 기준 (원 단위)
  gradeThresholds: jsonb("grade_thresholds").$type<{
    basic: { maxOld: number; maxMid: number }
    halfDay: { maxOld: number; maxMid: number }
    hour5: { maxOld: number; maxMid: number }
    fullDay: { maxOld: number; maxMid: number }
  }>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

// ==================== ladder_price_table (사다리 단가표) ====================
export const ladderPriceTable = pgTable("ladder_price_table", {
  id: varchar("id", { length: 20 }).primaryKey(),
  floor: varchar("floor", { length: 20 }).notNull(), // '2~5층', '14층' 등
  floorMin: integer("floor_min").notNull(),
  floorMax: integer("floor_max").notNull(),
  height: integer("height").notNull(), // M 단위
  // 현장 단가 (만원)
  onsiteHour1: integer("onsite_hour1").notNull(),
  onsiteHour4: integer("onsite_hour4").notNull(),
  onsiteHour8: integer("onsite_hour8").notNull(),
  onsiteExtraHour: integer("onsite_extra_hour").notNull(),
  // 이삿짐 톤수별 단가 (만원)
  movingTon1: integer("moving_ton1").notNull(),
  movingTon5: integer("moving_ton5").notNull(),
  movingTon6: integer("moving_ton6").notNull(),
  movingTon7_5: integer("moving_ton7_5").notNull(),
  movingTon10: integer("moving_ton10").notNull(),
  movingTon12_5: integer("moving_ton12_5").notNull(),
  movingTon15: integer("moving_ton15").notNull(),
  movingTon17_5: integer("moving_ton17_5").notNull(),
  movingTon20: integer("moving_ton20").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

// ==================== price_change_logs (단가 변경 로그) ====================
export const priceChangeLogs = pgTable(
  "price_change_logs",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    type: varchar("type", { length: 10 }).notNull(), // 'sky' | 'ladder' | 'fee'
    entryId: varchar("entry_id", { length: 50 }).notNull(),
    field: varchar("field", { length: 50 }).notNull(),
    oldValue: numeric("old_value").notNull(),
    newValue: numeric("new_value").notNull(),
    changedBy: varchar("changed_by", { length: 50 })
      .notNull()
      .references(() => members.id),
    changedByName: varchar("changed_by_name", { length: 50 }).notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("price_logs_type_idx").on(table.type),
    index("price_logs_entry_idx").on(table.entryId),
  ]
)

// ==================== fee_settings (수수료 설정) ====================
export const feeSettings = pgTable("fee_settings", {
  id: varchar("id", { length: 50 }).primaryKey(),
  key: varchar("key", { length: 50 }).notNull().unique(), // 'SKY_NEW', 'SKY_MID', 'SKY_OLD', 'LADDER_ONSITE', 'LADDER_MOVING', 'BASE_RATE', etc.
  value: numeric("value").notNull(),
  description: text("description"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})
