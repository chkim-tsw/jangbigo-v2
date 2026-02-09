import {
  pgTable,
  varchar,
  text,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core"

// ==================== members (회원) ====================
export const members = pgTable(
  "members",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    memberId: varchar("member_id", { length: 30 }).notNull().unique(),
    kakaoId: varchar("kakao_id", { length: 100 }),
    naverId: varchar("naver_id", { length: 100 }),
    name: varchar("name", { length: 50 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull().unique(),
    email: varchar("email", { length: 100 }),
    provider: varchar("provider", { length: 10 }).notNull(), // 'kakao' | 'naver'
    profileImage: text("profile_image"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }).notNull().defaultNow(),
    status: varchar("status", { length: 20 }).notNull().default("active"), // 'active' | 'suspended' | 'withdrawn'
    role: varchar("role", { length: 20 }).notNull().default("user"), // 'user' | 'subadmin' | 'admin'
    isPremiumMember: boolean("is_premium_member").notNull().default(false),
    premiumStartDate: timestamp("premium_start_date", { withTimezone: true }),
    premiumEndDate: timestamp("premium_end_date", { withTimezone: true }),
    premiumPlan: varchar("premium_plan", { length: 20 }), // 'monthly' | 'yearly' | 'admin'
    appointedBy: varchar("appointed_by", { length: 50 }),
    appointedByName: varchar("appointed_by_name", { length: 50 }),
    appointedAt: timestamp("appointed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("members_kakao_id_idx").on(table.kakaoId),
    uniqueIndex("members_naver_id_idx").on(table.naverId),
    index("members_role_idx").on(table.role),
  ]
)

// ==================== member_sns_accounts (SNS 연결 계정) ====================
export const memberSnsAccounts = pgTable(
  "member_sns_accounts",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    memberId: varchar("member_id", { length: 50 })
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 10 }).notNull(), // 'kakao' | 'naver'
    snsId: varchar("sns_id", { length: 100 }).notNull(),
    connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
    profileName: varchar("profile_name", { length: 100 }),
    profileEmail: varchar("profile_email", { length: 100 }),
  },
  (table) => [
    uniqueIndex("sns_provider_sns_id_idx").on(table.provider, table.snsId),
    index("sns_member_id_idx").on(table.memberId),
  ]
)

// ==================== member_business_info (사업자 정보) ====================
export const memberBusinessInfo = pgTable("member_business_info", {
  memberId: varchar("member_id", { length: 50 })
    .primaryKey()
    .references(() => members.id, { onDelete: "cascade" }),
  registrationNumber: varchar("registration_number", { length: 30 }).notNull(),
  businessName: varchar("business_name", { length: 100 }).notNull(),
  representativeName: varchar("representative_name", { length: 50 }).notNull(),
  address: text("address").notNull(),
  email: varchar("email", { length: 100 }),
  businessType: varchar("business_type", { length: 50 }),
  businessCategory: varchar("business_category", { length: 50 }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
})

// ==================== member_bank_accounts (계좌 정보) ====================
export const memberBankAccounts = pgTable("member_bank_accounts", {
  memberId: varchar("member_id", { length: 50 })
    .primaryKey()
    .references(() => members.id, { onDelete: "cascade" }),
  bankName: varchar("bank_name", { length: 30 }).notNull(),
  accountNumber: varchar("account_number", { length: 50 }).notNull(),
  accountHolder: varchar("account_holder", { length: 50 }).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
})
