import {
  pgTable,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  numeric,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core"
import { members } from "./members"

// ==================== groups (모임방) ====================
export const groups = pgTable(
  "groups",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    name: varchar("name", { length: 50 }).notNull(),
    logoType: varchar("logo_type", { length: 20 }).notNull(), // 'default' | 'text' | 'upload'
    logoValue: varchar("logo_value", { length: 500 }).notNull(),
    isPublic: boolean("is_public").notNull().default(true),
    equipment: varchar("equipment", { length: 20 }).notNull(), // 'sky' | 'ladder' | 'both'
    isRecruiting: boolean("is_recruiting").notNull().default(true),
    joinCondition: text("join_condition"),
    region: varchar("region", { length: 100 }),
    description: text("description"),
    leaderId: varchar("leader_id", { length: 50 })
      .notNull()
      .references(() => members.id),
    leaderName: varchar("leader_name", { length: 50 }).notNull(),
    memberCount: integer("member_count").notNull().default(1),
    joinFee: varchar("join_fee", { length: 30 }),
    monthlyFee: varchar("monthly_fee", { length: 30 }),
    rankingCriteria: varchar("ranking_criteria", { length: 20 }).default("cumulative"), // 'cumulative' | 'recent90'
    useAttendance: boolean("use_attendance").default(true),
    useLocation: boolean("use_location").default(true),
    attendanceTime: varchar("attendance_time", { length: 10 }).default("08:00"),
    // 회비계좌 정보 (JSON)
    bankInfo: jsonb("bank_info").$type<{
      bankName: string
      accountNumber: string
      accountHolder: string
      feeNotice?: string
      feeAlertDay?: number
    }>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("groups_public_recruiting_idx").on(table.isPublic, table.isRecruiting),
    index("groups_leader_id_idx").on(table.leaderId),
  ]
)

// ==================== group_members (모임방 회원) ====================
export const groupMembers = pgTable(
  "group_members",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    groupId: varchar("group_id", { length: 50 })
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    memberId: varchar("member_id", { length: 50 })
      .notNull()
      .references(() => members.id),
    nickname: varchar("nickname", { length: 50 }).notNull(),
    name: varchar("name", { length: 50 }).notNull(),
    role: varchar("role", { length: 20 }).notNull().default("member"), // 'leader' | 'manager' | 'member'
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    isLocationSharing: boolean("is_location_sharing").default(false),
    attendanceStatus: varchar("attendance_status", { length: 30 }), // 'full_day' | 'morning' | 'afternoon' | etc.
    equipment: varchar("equipment", { length: 30 }).notNull(), // '스카이' | '사다리' | '스카이&사다리'
    tonnage: varchar("tonnage", { length: 20 }).notNull(),
    garage: varchar("garage", { length: 100 }),
    phone: varchar("phone", { length: 20 }),
    account: varchar("account", { length: 100 }),
  },
  (table) => [
    uniqueIndex("group_members_unique_idx").on(table.groupId, table.memberId),
    index("group_members_member_id_idx").on(table.memberId),
    index("group_members_role_idx").on(table.groupId, table.role),
    index("group_members_equipment_idx").on(table.groupId, table.equipment, table.tonnage),
  ]
)

// ==================== group_vehicles (모임방 회원 차량) ====================
export const groupVehicles = pgTable(
  "group_vehicles",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    groupMemberId: varchar("group_member_id", { length: 50 })
      .notNull()
      .references(() => groupMembers.id, { onDelete: "cascade" }),
    tonnage: varchar("tonnage", { length: 20 }).notNull(),
    number: varchar("number", { length: 30 }).notNull(),
    isMain: boolean("is_main").notNull().default(false),
  },
  (table) => [
    index("group_vehicles_member_idx").on(table.groupMemberId),
  ]
)

// ==================== group_matching_rules (모임방 매칭 규칙) ====================
export const groupMatchingRules = pgTable("group_matching_rules", {
  groupId: varchar("group_id", { length: 50 })
    .primaryKey()
    .references(() => groups.id, { onDelete: "cascade" }),
  matchingMethod: varchar("matching_method", { length: 20 }).default("score"), // 'score' | 'random' | 'designated'
  matchingPeriod: varchar("matching_period", { length: 20 }).default("1month"), // '1month' | '3month' | 'custom'
  customPeriodDays: integer("custom_period_days"),
  priorityRecoveryDays: integer("priority_recovery_days").default(3),
  lastMonthPriority: varchar("last_month_priority", { length: 20 }).default("없음"),
  thisMonthPriority: varchar("this_month_priority", { length: 20 }).default("5일"),
  matchingTimeNormal: integer("matching_time_normal").default(3),
  matchingTimeUrgent: integer("matching_time_urgent").default(1),
  designatedDispatch: boolean("designated_dispatch").default(true),
  middlePriceAllowed: boolean("middle_price_allowed").default(true),
  oldPriceAllowed: boolean("old_price_allowed").default(false),
  multiVehicleLimit: integer("multi_vehicle_limit").default(3),
  multiVehicleScoring: varchar("multi_vehicle_scoring", { length: 20 }).default("shared"), // 'shared' | 'separate'
  useCashPoint: boolean("use_cash_point").default(true),
  eventAlert: boolean("event_alert").default(true),
  extensionFee: boolean("extension_fee").default(true),
  orderScoreTable: jsonb("order_score_table"),
  acceptDeductionTable: jsonb("accept_deduction_table"),
  feeTable: jsonb("fee_table"),
})
