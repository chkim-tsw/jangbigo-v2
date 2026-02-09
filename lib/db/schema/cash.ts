import {
  pgTable,
  varchar,
  text,
  bigint,
  integer,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core"
import { members } from "./members"

// ==================== cash_transactions (캐시 거래 내역) ====================
export const cashTransactions = pgTable(
  "cash_transactions",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    userId: varchar("user_id", { length: 50 })
      .notNull()
      .references(() => members.id),
    date: timestamp("date", { withTimezone: true }).notNull().defaultNow(),
    type: varchar("type", { length: 30 }).notNull(), // 'charge' | 'withdraw' | 'matching_hold' | 'matching_use' | 'matching_release' | 'matching_refund' | 'partial_refund' | 'fee_received'
    amount: bigint("amount", { mode: "number" }).notNull(), // 양수: 입금, 음수: 출금
    balance: bigint("balance", { mode: "number" }).notNull(), // 거래 후 잔액
    status: varchar("status", { length: 20 }).notNull().default("completed"), // 'pending' | 'completed' | 'cancelled' | 'held'
    description: text("description"),
    relatedOrderId: varchar("related_order_id", { length: 50 }),
    relatedMatchId: varchar("related_match_id", { length: 50 }),
    dayIndex: integer("day_index"),
    totalDays: integer("total_days"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("cash_tx_user_date_idx").on(table.userId, table.date),
    index("cash_tx_type_idx").on(table.type),
    index("cash_tx_order_idx").on(table.relatedOrderId),
  ]
)

// ==================== held_cash (홀드 내역) ====================
export const heldCash = pgTable(
  "held_cash",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    userId: varchar("user_id", { length: 50 })
      .notNull()
      .references(() => members.id),
    orderId: varchar("order_id", { length: 50 }).notNull(),
    matchId: varchar("match_id", { length: 50 }).notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    perDayAmount: bigint("per_day_amount", { mode: "number" }).notNull(),
    totalDays: integer("total_days").notNull(),
    completedDays: integer("completed_days").notNull().default(0),
    status: varchar("status", { length: 30 }).notNull().default("held"), // 'held' | 'partially_released' | 'fully_released' | 'refunded'
    holdType: varchar("hold_type", { length: 20 }).notNull(), // 'contractor' | 'orderer'
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("held_cash_user_status_idx").on(table.userId, table.status, table.holdType),
    index("held_cash_order_idx").on(table.orderId),
    index("held_cash_hold_type_idx").on(table.holdType),
  ]
)
