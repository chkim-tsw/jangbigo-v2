CREATE TABLE "activity_logs" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"order_id" varchar(50) NOT NULL,
	"type" varchar(30) NOT NULL,
	"message" text NOT NULL,
	"details" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cash_transactions" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"user_id" varchar(50) NOT NULL,
	"date" timestamp with time zone DEFAULT now() NOT NULL,
	"type" varchar(30) NOT NULL,
	"amount" bigint NOT NULL,
	"balance" bigint NOT NULL,
	"status" varchar(20) DEFAULT 'completed' NOT NULL,
	"description" text,
	"related_order_id" varchar(50),
	"related_match_id" varchar(50),
	"day_index" integer,
	"total_days" integer,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fee_settings" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"key" varchar(50) NOT NULL,
	"value" numeric NOT NULL,
	"description" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fee_settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "group_announcements" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"group_id" varchar(50) NOT NULL,
	"author_id" varchar(50) NOT NULL,
	"author_name" varchar(50) NOT NULL,
	"title" varchar(200) NOT NULL,
	"content" text,
	"is_pinned" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "group_join_requests" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"group_id" varchar(50) NOT NULL,
	"applicant_id" varchar(50) NOT NULL,
	"applicant_name" varchar(50) NOT NULL,
	"applicant_phone" varchar(20) NOT NULL,
	"equipment" varchar(30) NOT NULL,
	"tonnage" varchar(20) NOT NULL,
	"vehicles" jsonb,
	"message" text,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"processed_by" varchar(50),
	"processed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "group_matching_rules" (
	"group_id" varchar(50) PRIMARY KEY NOT NULL,
	"matching_method" varchar(20) DEFAULT 'score',
	"matching_period" varchar(20) DEFAULT '1month',
	"custom_period_days" integer,
	"priority_recovery_days" integer DEFAULT 3,
	"last_month_priority" varchar(20) DEFAULT '없음',
	"this_month_priority" varchar(20) DEFAULT '5일',
	"matching_time_normal" integer DEFAULT 3,
	"matching_time_urgent" integer DEFAULT 1,
	"designated_dispatch" boolean DEFAULT true,
	"middle_price_allowed" boolean DEFAULT true,
	"old_price_allowed" boolean DEFAULT false,
	"multi_vehicle_limit" integer DEFAULT 3,
	"multi_vehicle_scoring" varchar(20) DEFAULT 'shared',
	"use_cash_point" boolean DEFAULT true,
	"event_alert" boolean DEFAULT true,
	"extension_fee" boolean DEFAULT true,
	"order_score_table" jsonb,
	"accept_deduction_table" jsonb,
	"fee_table" jsonb
);
--> statement-breakpoint
CREATE TABLE "group_members" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"group_id" varchar(50) NOT NULL,
	"member_id" varchar(50) NOT NULL,
	"nickname" varchar(50) NOT NULL,
	"name" varchar(50) NOT NULL,
	"role" varchar(20) DEFAULT 'member' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_location_sharing" boolean DEFAULT false,
	"attendance_status" varchar(30),
	"equipment" varchar(30) NOT NULL,
	"tonnage" varchar(20) NOT NULL,
	"garage" varchar(100),
	"phone" varchar(20),
	"account" varchar(100)
);
--> statement-breakpoint
CREATE TABLE "group_vehicles" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"group_member_id" varchar(50) NOT NULL,
	"tonnage" varchar(20) NOT NULL,
	"number" varchar(30) NOT NULL,
	"is_main" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "groups" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"name" varchar(50) NOT NULL,
	"logo_type" varchar(20) NOT NULL,
	"logo_value" varchar(500) NOT NULL,
	"is_public" boolean DEFAULT true NOT NULL,
	"equipment" varchar(20) NOT NULL,
	"is_recruiting" boolean DEFAULT true NOT NULL,
	"join_condition" text,
	"region" varchar(100),
	"description" text,
	"leader_id" varchar(50) NOT NULL,
	"leader_name" varchar(50) NOT NULL,
	"member_count" integer DEFAULT 1 NOT NULL,
	"join_fee" varchar(30),
	"monthly_fee" varchar(30),
	"ranking_criteria" varchar(20) DEFAULT 'cumulative',
	"use_attendance" boolean DEFAULT true,
	"use_location" boolean DEFAULT true,
	"attendance_time" varchar(10) DEFAULT '08:00',
	"bank_info" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "held_cash" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"user_id" varchar(50) NOT NULL,
	"order_id" varchar(50) NOT NULL,
	"match_id" varchar(50) NOT NULL,
	"amount" bigint NOT NULL,
	"per_day_amount" bigint NOT NULL,
	"total_days" integer NOT NULL,
	"completed_days" integer DEFAULT 0 NOT NULL,
	"status" varchar(30) DEFAULT 'held' NOT NULL,
	"hold_type" varchar(20) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ladder_price_table" (
	"id" varchar(20) PRIMARY KEY NOT NULL,
	"floor" varchar(20) NOT NULL,
	"floor_min" integer NOT NULL,
	"floor_max" integer NOT NULL,
	"height" integer NOT NULL,
	"onsite_hour1" integer NOT NULL,
	"onsite_hour4" integer NOT NULL,
	"onsite_hour8" integer NOT NULL,
	"onsite_extra_hour" integer NOT NULL,
	"moving_ton1" integer NOT NULL,
	"moving_ton5" integer NOT NULL,
	"moving_ton6" integer NOT NULL,
	"moving_ton7_5" integer NOT NULL,
	"moving_ton10" integer NOT NULL,
	"moving_ton12_5" integer NOT NULL,
	"moving_ton15" integer NOT NULL,
	"moving_ton17_5" integer NOT NULL,
	"moving_ton20" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member_bank_accounts" (
	"member_id" varchar(50) PRIMARY KEY NOT NULL,
	"bank_name" varchar(30) NOT NULL,
	"account_number" varchar(50) NOT NULL,
	"account_holder" varchar(50) NOT NULL,
	"verified_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "member_business_info" (
	"member_id" varchar(50) PRIMARY KEY NOT NULL,
	"registration_number" varchar(30) NOT NULL,
	"business_name" varchar(100) NOT NULL,
	"representative_name" varchar(50) NOT NULL,
	"address" text NOT NULL,
	"email" varchar(100),
	"business_type" varchar(50),
	"business_category" varchar(50),
	"verified_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "member_score_records" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"member_id" varchar(50) NOT NULL,
	"nickname" varchar(50) NOT NULL,
	"name" varchar(50) NOT NULL,
	"scope" varchar(50) NOT NULL,
	"month" varchar(10) NOT NULL,
	"joined_at" timestamp with time zone NOT NULL,
	"join_score" integer DEFAULT 20,
	"order_count" integer DEFAULT 0,
	"receive_count" integer DEFAULT 0,
	"order_score" integer DEFAULT 0,
	"receive_score" integer DEFAULT 0,
	"activity_score" integer DEFAULT 0,
	"adjustment_score" integer DEFAULT 0,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member_sns_accounts" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"member_id" varchar(50) NOT NULL,
	"provider" varchar(10) NOT NULL,
	"sns_id" varchar(100) NOT NULL,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"profile_name" varchar(100),
	"profile_email" varchar(100)
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"member_id" varchar(30) NOT NULL,
	"kakao_id" varchar(100),
	"naver_id" varchar(100),
	"name" varchar(50) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"email" varchar(100),
	"provider" varchar(10) NOT NULL,
	"profile_image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"role" varchar(20) DEFAULT 'user' NOT NULL,
	"is_premium_member" boolean DEFAULT false NOT NULL,
	"premium_start_date" timestamp with time zone,
	"premium_end_date" timestamp with time zone,
	"premium_plan" varchar(20),
	"appointed_by" varchar(50),
	"appointed_by_name" varchar(50),
	"appointed_at" timestamp with time zone,
	CONSTRAINT "members_member_id_unique" UNIQUE("member_id"),
	CONSTRAINT "members_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"recipient_id" varchar(50) NOT NULL,
	"type" varchar(40) NOT NULL,
	"title" varchar(200) NOT NULL,
	"message" text NOT NULL,
	"details" text,
	"order_id" varchar(50),
	"time" timestamp with time zone DEFAULT now() NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"priority" varchar(10) DEFAULT 'normal',
	"channels" jsonb,
	"actions" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"order_number" varchar(20),
	"orderer_id" varchar(50) NOT NULL,
	"orderer_name" varchar(50) NOT NULL,
	"contractor_id" varchar(50),
	"equipment_type" varchar(20) NOT NULL,
	"equipment_sub_type" varchar(20),
	"tonnage" varchar(30) NOT NULL,
	"length" varchar(30),
	"work_floors" varchar(30),
	"equipment_options" jsonb,
	"work_date" varchar(50) NOT NULL,
	"work_day" varchar(20),
	"arrival_time" varchar(10) NOT NULL,
	"work_duration" varchar(30) NOT NULL,
	"work_content" text,
	"location" text NOT NULL,
	"district" varchar(50),
	"price" integer NOT NULL,
	"price_tier" varchar(20) NOT NULL,
	"payment_type" varchar(20) NOT NULL,
	"fee" integer,
	"fee_amount" integer,
	"contact_phone" varchar(20),
	"orderer_phone" varchar(20),
	"site_phone" varchar(20),
	"notes" text,
	"dispatch_type" varchar(20) NOT NULL,
	"order_type" varchar(20) DEFAULT 'normal',
	"is_designated" boolean DEFAULT false,
	"designated_to" varchar(50),
	"designated_user" varchar(50),
	"group_id" varchar(50),
	"group_name" varchar(100),
	"is_group_order" boolean DEFAULT false,
	"matching_status" varchar(20) DEFAULT 'pending' NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"cancel_request_status" varchar(20) DEFAULT 'none' NOT NULL,
	"accept_deadline" integer,
	"registered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"posted_at" timestamp with time zone,
	CONSTRAINT "orders_order_number_unique" UNIQUE("order_number")
);
--> statement-breakpoint
CREATE TABLE "price_change_logs" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"type" varchar(10) NOT NULL,
	"entry_id" varchar(50) NOT NULL,
	"field" varchar(50) NOT NULL,
	"old_value" numeric NOT NULL,
	"new_value" numeric NOT NULL,
	"changed_by" varchar(50) NOT NULL,
	"changed_by_name" varchar(50) NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sky_price_table" (
	"id" varchar(20) PRIMARY KEY NOT NULL,
	"equipment" varchar(30) NOT NULL,
	"lengths" jsonb NOT NULL,
	"price_basic" integer NOT NULL,
	"price_half_day" integer NOT NULL,
	"price_hour5" integer NOT NULL,
	"price_full_day" integer NOT NULL,
	"price_extra_hour" integer NOT NULL,
	"price_monthly" integer NOT NULL,
	"grade_thresholds" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_confirmations" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"order_id" varchar(50) NOT NULL,
	"work_day_id" varchar(50) NOT NULL,
	"signature_image" text NOT NULL,
	"company_name" varchar(100) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"signed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_days" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"order_id" varchar(50) NOT NULL,
	"day_number" integer NOT NULL,
	"date" varchar(20) NOT NULL,
	"work_content" text,
	"work_record" text,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"work_time" varchar(20),
	"unit_price" integer,
	"night_extension" integer
);
--> statement-breakpoint
CREATE TABLE "work_photos" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"order_id" varchar(50) NOT NULL,
	"work_day_id" varchar(50) NOT NULL,
	"type" varchar(20) NOT NULL,
	"url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_transactions" ADD CONSTRAINT "cash_transactions_user_id_members_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_announcements" ADD CONSTRAINT "group_announcements_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_announcements" ADD CONSTRAINT "group_announcements_author_id_members_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_join_requests" ADD CONSTRAINT "group_join_requests_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_join_requests" ADD CONSTRAINT "group_join_requests_applicant_id_members_id_fk" FOREIGN KEY ("applicant_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_matching_rules" ADD CONSTRAINT "group_matching_rules_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_vehicles" ADD CONSTRAINT "group_vehicles_group_member_id_group_members_id_fk" FOREIGN KEY ("group_member_id") REFERENCES "public"."group_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_leader_id_members_id_fk" FOREIGN KEY ("leader_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "held_cash" ADD CONSTRAINT "held_cash_user_id_members_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_bank_accounts" ADD CONSTRAINT "member_bank_accounts_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_business_info" ADD CONSTRAINT "member_business_info_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_score_records" ADD CONSTRAINT "member_score_records_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_sns_accounts" ADD CONSTRAINT "member_sns_accounts_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_members_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_orderer_id_members_id_fk" FOREIGN KEY ("orderer_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_contractor_id_members_id_fk" FOREIGN KEY ("contractor_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_change_logs" ADD CONSTRAINT "price_change_logs_changed_by_members_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_confirmations" ADD CONSTRAINT "work_confirmations_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_confirmations" ADD CONSTRAINT "work_confirmations_work_day_id_work_days_id_fk" FOREIGN KEY ("work_day_id") REFERENCES "public"."work_days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_days" ADD CONSTRAINT "work_days_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_photos" ADD CONSTRAINT "work_photos_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_photos" ADD CONSTRAINT "work_photos_work_day_id_work_days_id_fk" FOREIGN KEY ("work_day_id") REFERENCES "public"."work_days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_logs_order_id_idx" ON "activity_logs" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "cash_tx_user_date_idx" ON "cash_transactions" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "cash_tx_type_idx" ON "cash_transactions" USING btree ("type");--> statement-breakpoint
CREATE INDEX "cash_tx_order_idx" ON "cash_transactions" USING btree ("related_order_id");--> statement-breakpoint
CREATE INDEX "announcements_group_idx" ON "group_announcements" USING btree ("group_id","is_pinned","created_at");--> statement-breakpoint
CREATE INDEX "join_requests_group_status_idx" ON "group_join_requests" USING btree ("group_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "group_members_unique_idx" ON "group_members" USING btree ("group_id","member_id");--> statement-breakpoint
CREATE INDEX "group_members_member_id_idx" ON "group_members" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "group_members_role_idx" ON "group_members" USING btree ("group_id","role");--> statement-breakpoint
CREATE INDEX "group_members_equipment_idx" ON "group_members" USING btree ("group_id","equipment","tonnage");--> statement-breakpoint
CREATE INDEX "group_vehicles_member_idx" ON "group_vehicles" USING btree ("group_member_id");--> statement-breakpoint
CREATE INDEX "groups_public_recruiting_idx" ON "groups" USING btree ("is_public","is_recruiting");--> statement-breakpoint
CREATE INDEX "groups_leader_id_idx" ON "groups" USING btree ("leader_id");--> statement-breakpoint
CREATE INDEX "held_cash_user_status_idx" ON "held_cash" USING btree ("user_id","status","hold_type");--> statement-breakpoint
CREATE INDEX "held_cash_order_idx" ON "held_cash" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "held_cash_hold_type_idx" ON "held_cash" USING btree ("hold_type");--> statement-breakpoint
CREATE UNIQUE INDEX "score_records_unique_idx" ON "member_score_records" USING btree ("member_id","scope","month");--> statement-breakpoint
CREATE INDEX "score_records_scope_month_idx" ON "member_score_records" USING btree ("scope","month");--> statement-breakpoint
CREATE UNIQUE INDEX "sns_provider_sns_id_idx" ON "member_sns_accounts" USING btree ("provider","sns_id");--> statement-breakpoint
CREATE INDEX "sns_member_id_idx" ON "member_sns_accounts" USING btree ("member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "members_kakao_id_idx" ON "members" USING btree ("kakao_id");--> statement-breakpoint
CREATE UNIQUE INDEX "members_naver_id_idx" ON "members" USING btree ("naver_id");--> statement-breakpoint
CREATE INDEX "members_role_idx" ON "members" USING btree ("role");--> statement-breakpoint
CREATE INDEX "notifications_recipient_read_idx" ON "notifications" USING btree ("recipient_id","is_read");--> statement-breakpoint
CREATE INDEX "notifications_order_id_idx" ON "notifications" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "orders_orderer_id_idx" ON "orders" USING btree ("orderer_id");--> statement-breakpoint
CREATE INDEX "orders_contractor_id_idx" ON "orders" USING btree ("contractor_id");--> statement-breakpoint
CREATE INDEX "orders_matching_status_idx" ON "orders" USING btree ("matching_status");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "orders_work_date_idx" ON "orders" USING btree ("work_date");--> statement-breakpoint
CREATE INDEX "orders_group_id_idx" ON "orders" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "price_logs_type_idx" ON "price_change_logs" USING btree ("type");--> statement-breakpoint
CREATE INDEX "price_logs_entry_idx" ON "price_change_logs" USING btree ("entry_id");--> statement-breakpoint
CREATE INDEX "work_confirmations_order_id_idx" ON "work_confirmations" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "work_confirmations_work_day_id_idx" ON "work_confirmations" USING btree ("work_day_id");--> statement-breakpoint
CREATE INDEX "work_days_order_id_idx" ON "work_days" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "work_photos_order_id_idx" ON "work_photos" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "work_photos_work_day_id_idx" ON "work_photos" USING btree ("work_day_id");