import {
  pgTable,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core"
import { members } from "./members"

// ==================== orders (발주/수주 통합) ====================
export const orders = pgTable(
  "orders",
  {
    id: varchar("id", { length: 50 }).primaryKey(), // orderId
    orderNumber: varchar("order_number", { length: 20 }).unique(),
    ordererId: varchar("orderer_id", { length: 50 })
      .notNull()
      .references(() => members.id),
    ordererName: varchar("orderer_name", { length: 50 }).notNull(),
    contractorId: varchar("contractor_id", { length: 50 }).references(() => members.id),

    // 장비 정보
    equipmentType: varchar("equipment_type", { length: 20 }).notNull(), // 'sky' | 'ladder'
    equipmentSubType: varchar("equipment_sub_type", { length: 20 }), // 'moving' | 'site'
    tonnage: varchar("tonnage", { length: 30 }).notNull(),
    length: varchar("length", { length: 30 }),
    workFloors: varchar("work_floors", { length: 30 }),
    equipmentOptions: jsonb("equipment_options").$type<string[]>(),

    // 작업 정보
    workDate: varchar("work_date", { length: 50 }).notNull(),
    workDay: varchar("work_day", { length: 20 }),
    arrivalTime: varchar("arrival_time", { length: 10 }).notNull(),
    workDuration: varchar("work_duration", { length: 30 }).notNull(),
    workContent: text("work_content"),
    location: text("location").notNull(),
    district: varchar("district", { length: 50 }),

    // 금액
    price: integer("price").notNull(), // 만원 단위
    priceTier: varchar("price_tier", { length: 20 }).notNull(), // 'premium' | 'standard' | 'economy'
    paymentType: varchar("payment_type", { length: 20 }).notNull(),
    fee: integer("fee"), // 수수료 (원 단위)
    feeAmount: integer("fee_amount"), // 발주 시 설정한 수수료

    // 연락처
    contactPhone: varchar("contact_phone", { length: 20 }),
    ordererPhone: varchar("orderer_phone", { length: 20 }),
    sitePhone: varchar("site_phone", { length: 20 }),
    notes: text("notes"),

    // 발주 유형/상태
    dispatchType: varchar("dispatch_type", { length: 20 }).notNull(), // 'advance' | 'urgent' | 'same_day'
    orderType: varchar("order_type", { length: 20 }).default("normal"), // 'normal' | 'urgent' | 'designated'
    isDesignated: boolean("is_designated").default(false),
    designatedTo: varchar("designated_to", { length: 50 }),
    designatedUser: varchar("designated_user", { length: 50 }),

    // 모임방 발주
    groupId: varchar("group_id", { length: 50 }),
    groupName: varchar("group_name", { length: 100 }),
    isGroupOrder: boolean("is_group_order").default(false),

    // 상태
    matchingStatus: varchar("matching_status", { length: 20 }).notNull().default("pending"), // 'pending' | 'matched' | 'completed' | 'working' | 'expired'
    status: varchar("status", { length: 20 }).notNull().default("pending"), // 'pending' | 'matched' | 'working' | 'completed' | 'cancelled' | 'partial_cancelled'
    cancelRequestStatus: varchar("cancel_request_status", { length: 20 }).notNull().default("none"), // 'none' | 'requested' | 'approved' | 'rejected'
    acceptDeadline: integer("accept_deadline"), // 수주 마감 시간 (분)

    // 날짜
    registeredAt: timestamp("registered_at", { withTimezone: true }).notNull().defaultNow(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    postedAt: timestamp("posted_at", { withTimezone: true }),
  },
  (table) => [
    index("orders_orderer_id_idx").on(table.ordererId),
    index("orders_contractor_id_idx").on(table.contractorId),
    index("orders_matching_status_idx").on(table.matchingStatus),
    index("orders_status_idx").on(table.status),
    index("orders_work_date_idx").on(table.workDate),
    index("orders_group_id_idx").on(table.groupId),
  ]
)

// ==================== work_days (작업일) ====================
export const workDays = pgTable(
  "work_days",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    orderId: varchar("order_id", { length: 50 })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    dayNumber: integer("day_number").notNull(),
    date: varchar("date", { length: 20 }).notNull(),
    workContent: text("work_content"),
    workRecord: text("work_record"),
    status: varchar("status", { length: 20 }).notNull().default("pending"), // 'pending' | 'completed'
    workTime: varchar("work_time", { length: 20 }),
    unitPrice: integer("unit_price"), // 만원 단위
    nightExtension: integer("night_extension"), // 야간 연장 (만원)
  },
  (table) => [
    index("work_days_order_id_idx").on(table.orderId),
  ]
)

// ==================== work_confirmations (전자작업확인서) ====================
export const workConfirmations = pgTable(
  "work_confirmations",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    orderId: varchar("order_id", { length: 50 })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    workDayId: varchar("work_day_id", { length: 50 })
      .notNull()
      .references(() => workDays.id, { onDelete: "cascade" }),
    signatureImage: text("signature_image").notNull(), // base64 or URL
    companyName: varchar("company_name", { length: 100 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    signedAt: timestamp("signed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("work_confirmations_order_id_idx").on(table.orderId),
    index("work_confirmations_work_day_id_idx").on(table.workDayId),
  ]
)

// ==================== activity_logs (활동 로그) ====================
export const activityLogs = pgTable(
  "activity_logs",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    orderId: varchar("order_id", { length: 50 })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 30 }).notNull(),
    message: text("message").notNull(),
    details: text("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("activity_logs_order_id_idx").on(table.orderId),
  ]
)

// ==================== work_photos (작업 사진) ====================
export const workPhotos = pgTable(
  "work_photos",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    orderId: varchar("order_id", { length: 50 })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    workDayId: varchar("work_day_id", { length: 50 })
      .notNull()
      .references(() => workDays.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 20 }).notNull(), // 'arrival' | 'work'
    url: text("url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("work_photos_order_id_idx").on(table.orderId),
    index("work_photos_work_day_id_idx").on(table.workDayId),
  ]
)
