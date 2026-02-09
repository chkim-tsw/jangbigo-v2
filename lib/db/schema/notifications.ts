import {
  pgTable,
  varchar,
  text,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  integer,
  numeric,
  date,
} from "drizzle-orm/pg-core"
import { members } from "./members"
import { groups } from "./groups"

// ==================== notifications (알림) ====================
export const notifications = pgTable(
  "notifications",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    recipientId: varchar("recipient_id", { length: 50 })
      .notNull()
      .references(() => members.id),
    type: varchar("type", { length: 40 }).notNull(), // 13종 알림 유형
    title: varchar("title", { length: 200 }).notNull(),
    message: text("message").notNull(),
    details: text("details"),
    orderId: varchar("order_id", { length: 50 }),
    time: timestamp("time", { withTimezone: true }).notNull().defaultNow(),
    isRead: boolean("is_read").notNull().default(false),
    priority: varchar("priority", { length: 10 }).default("normal"), // 'low' | 'normal' | 'high' | 'urgent'
    channels: jsonb("channels").$type<string[]>(), // ['in_app', 'push', 'sms', 'email']
    actions: jsonb("actions"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (table) => [
    index("notifications_recipient_read_idx").on(table.recipientId, table.isRead),
    index("notifications_order_id_idx").on(table.orderId),
  ]
)

// ==================== group_announcements (모임방 공지사항) ====================
export const groupAnnouncements = pgTable(
  "group_announcements",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    groupId: varchar("group_id", { length: 50 })
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    authorId: varchar("author_id", { length: 50 })
      .notNull()
      .references(() => members.id),
    authorName: varchar("author_name", { length: 50 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    content: text("content"),
    isPinned: boolean("is_pinned").default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("announcements_group_idx").on(table.groupId, table.isPinned, table.createdAt),
  ]
)

// ==================== group_join_requests (모임방 가입 신청) ====================
export const groupJoinRequests = pgTable(
  "group_join_requests",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    groupId: varchar("group_id", { length: 50 })
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    applicantId: varchar("applicant_id", { length: 50 })
      .notNull()
      .references(() => members.id),
    applicantName: varchar("applicant_name", { length: 50 }).notNull(),
    applicantPhone: varchar("applicant_phone", { length: 20 }).notNull(),
    equipment: varchar("equipment", { length: 30 }).notNull(),
    tonnage: varchar("tonnage", { length: 20 }).notNull(),
    vehicles: jsonb("vehicles").$type<Array<{
      vehicleId?: string
      plateNumber: string
      equipmentType: string
      equipmentLabel: string
      tonnage: string
    }>>(),
    message: text("message"),
    status: varchar("status", { length: 20 }).notNull().default("pending"), // 'pending' | 'approved' | 'rejected'
    processedBy: varchar("processed_by", { length: 50 }),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("join_requests_group_status_idx").on(table.groupId, table.status),
  ]
)

// ==================== member_score_records (회원 점수 기록) ====================
export const memberScoreRecords = pgTable(
  "member_score_records",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    memberId: varchar("member_id", { length: 50 })
      .notNull()
      .references(() => members.id),
    nickname: varchar("nickname", { length: 50 }).notNull(),
    name: varchar("name", { length: 50 }).notNull(),
    scope: varchar("scope", { length: 50 }).notNull(), // 'global' | groupId
    month: varchar("month", { length: 10 }).notNull(), // '2026-01'
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull(),
    joinScore: integer("join_score").default(20),
    orderCount: integer("order_count").default(0),
    receiveCount: integer("receive_count").default(0),
    orderScore: integer("order_score").default(0),
    receiveScore: integer("receive_score").default(0),
    activityScore: integer("activity_score").default(0),
    adjustmentScore: integer("adjustment_score").default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("score_records_unique_idx").on(table.memberId, table.scope, table.month),
    index("score_records_scope_month_idx").on(table.scope, table.month),
  ]
)
