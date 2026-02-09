# 장비고 (JangbiGo) 백엔드 전환 개발 가이드

> 현재 Zustand + localStorage 기반 프론트엔드 앱을 실제 DB + API 백엔드로 분리하기 위한 전체 설계 문서

---

## 목차

1. [전체 아키텍처](#1-전체-아키텍처)
2. [데이터베이스 테이블 설계](#2-데이터베이스-테이블-설계)
3. [가격표 시스템](#3-가격표-시스템)
4. [수수료 시스템](#4-수수료-시스템)
5. [발주 프로세스](#5-발주-프로세스)
6. [수주 프로세스](#6-수주-프로세스)
7. [내작업 - 작업확인서](#7-내작업---작업확인서)
8. [모임방 시스템](#8-모임방-시스템)
9. [캐시/포인트 시스템](#9-캐시포인트-시스템)
10. [API 엔드포인트 설계](#10-api-엔드포인트-설계)
11. [마이그레이션 전략](#11-마이그레이션-전략)

---

## 1. 전체 아키텍처

### 현재 구조 (프론트엔드 Only)

```
[프론트엔드 - Next.js]
  ├── lib/order-store.ts      → Zustand (localStorage persist)
  ├── lib/group-store.ts      → Zustand (localStorage persist)
  ├── lib/member-store.ts     → Zustand (localStorage persist)
  ├── lib/cash-store.ts       → Zustand (localStorage persist)
  ├── lib/price-store.ts      → Zustand (localStorage persist)
  ├── lib/price-calculator.ts → 순수 함수 (가격 계산)
  ├── lib/price-tables.ts     → 상수 데이터 (단가표)
  └── lib/policies/matching-policy.ts → 수수료/환불 정책
```

### 목표 구조 (프론트+백엔드 분리)

```
[프론트엔드 - Next.js]
  ├── lib/api/            → API 클라이언트 (fetch wrapper)
  ├── lib/types/           → 공유 타입 (프론트/백엔드 공통)
  ├── hooks/              → React Query / SWR hooks
  └── components/         → UI 컴포넌트

[백엔드 - Next.js API Routes 또는 별도 서버]
  ├── api/orders/         → 발주/수주 API
  ├── api/groups/         → 모임방 API
  ├── api/members/        → 회원 API
  ├── api/prices/         → 가격표 API
  ├── api/cash/           → 캐시 API
  ├── services/           → 비즈니스 로직
  │   ├── price-service.ts    → 가격 계산 (현재 price-calculator.ts)
  │   ├── fee-service.ts      → 수수료 계산 (현재 matching-policy.ts)
  │   ├── order-service.ts    → 발주/수주 로직
  │   └── matching-service.ts → 매칭 로직
  └── db/                 → DB 접근 계층 (Drizzle/Prisma)

[데이터베이스 - PostgreSQL]
  └── 아래 테이블 설계 참고
```

### 공유되는 파일 (프론트/백엔드 모두 사용)

| 현재 파일 | 위치 변경 | 용도 |
|---|---|---|
| `lib/types/order.ts` | `shared/types/order.ts` | 발주/수주 타입 정의 |
| `lib/price-tables.ts` | 서버 → DB 테이블 | 단가표 데이터 |
| `lib/price-calculator.ts` | 서버 `services/price-service.ts` | 가격 계산 함수 |
| `lib/policies/matching-policy.ts` | 서버 `services/fee-service.ts` | 수수료/환불 정책 |

---

## 2. 데이터베이스 테이블 설계

### 2.1 회원 (members)

> 현재 소스: `lib/member-store.ts` → `Member` 인터페이스

```sql
CREATE TABLE members (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id       VARCHAR(30) UNIQUE NOT NULL,  -- 장비고 고유 ID (알파벳2+날짜+시분초+숫자6)
  kakao_id        VARCHAR(100) UNIQUE,
  naver_id        VARCHAR(100),
  name            VARCHAR(50) NOT NULL,
  phone           VARCHAR(20) NOT NULL,
  email           VARCHAR(100),
  provider        VARCHAR(10) NOT NULL DEFAULT 'kakao',  -- 'kakao' | 'naver'
  profile_image   TEXT,
  
  -- 정회원
  is_premium      BOOLEAN DEFAULT FALSE,
  premium_start   TIMESTAMPTZ,
  premium_end     TIMESTAMPTZ,
  premium_plan    VARCHAR(10),  -- 'monthly' | 'yearly' | 'admin'
  
  -- 상태
  status          VARCHAR(20) DEFAULT 'active',  -- 'active' | 'suspended' | 'withdrawn'
  role            VARCHAR(20) DEFAULT 'user',    -- 'user' | 'subadmin' | 'admin'
  appointed_by    UUID REFERENCES members(id),
  appointed_at    TIMESTAMPTZ,
  
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  last_login_at   TIMESTAMPTZ DEFAULT NOW()
);

-- SNS 계정 연결
CREATE TABLE member_sns_accounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id       UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  provider        VARCHAR(10) NOT NULL,  -- 'kakao' | 'naver'
  sns_id          VARCHAR(100) NOT NULL,
  connected_at    TIMESTAMPTZ DEFAULT NOW(),
  profile_name    VARCHAR(100),
  profile_email   VARCHAR(100),
  UNIQUE(provider, sns_id)
);

-- 사업자 정보
CREATE TABLE member_business_info (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id            UUID UNIQUE NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  registration_number  VARCHAR(20) NOT NULL,
  business_name        VARCHAR(100) NOT NULL,
  representative_name  VARCHAR(50) NOT NULL,
  address              TEXT,
  email                VARCHAR(100),
  business_type        VARCHAR(50),
  business_category    VARCHAR(50),
  verified_at          TIMESTAMPTZ DEFAULT NOW()
);

-- 계좌 정보
CREATE TABLE member_bank_accounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id       UUID UNIQUE NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  bank_name       VARCHAR(50) NOT NULL,
  account_number  VARCHAR(50) NOT NULL,
  account_holder  VARCHAR(50) NOT NULL,
  verified_at     TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.2 가격표 (price_tables)

> 현재 소스: `lib/price-tables.ts` → `SKY_PRICE_TABLE`, `LADDER_PRICE_TABLE`, `PRICE_TIER_TABLE`
> 현재 소스: `lib/price-calculator.ts` → `skyPriceTable`, `ladderPriceTable`, `skyPriceGradeTable`

```sql
-- 스카이 단가표
CREATE TABLE sky_price_table (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment       VARCHAR(20) NOT NULL,    -- '1톤', '2.5톤', '3.5톤', '5톤', '18톤', '19톤', '굴절3.5톤', '굴절5톤', '굴절60M', '굴절70M'
  lengths         INTEGER[] NOT NULL,       -- [16, 18, 20, 21]
  basic           INTEGER NOT NULL,          -- 기본(1시간이하) 만원단위
  half_day        INTEGER NOT NULL,          -- 반나절(1~4시간) 만원단위
  hour5           INTEGER NOT NULL,          -- 5시간 만원단위
  full_day        INTEGER NOT NULL,          -- 하루(5~8시간) 만원단위
  extra_hour      INTEGER NOT NULL,          -- 추가1시간 만원단위
  monthly         INTEGER NOT NULL,          -- 월대 만원단위
  
  -- 가격 등급 기준 (원 단위) - 구단가/중단가/신단가 경계값
  grade_basic_max_old    INTEGER NOT NULL,   -- 기본 구단가 상한 (원)
  grade_basic_max_mid    INTEGER NOT NULL,   -- 기본 중단가 상한 (원)
  grade_halfday_max_old  INTEGER NOT NULL,
  grade_halfday_max_mid  INTEGER NOT NULL,
  grade_hour5_max_old    INTEGER NOT NULL,
  grade_hour5_max_mid    INTEGER NOT NULL,
  grade_fullday_max_old  INTEGER NOT NULL,
  grade_fullday_max_mid  INTEGER NOT NULL,
  
  sort_order      INTEGER DEFAULT 0,
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_by      UUID REFERENCES members(id)
);

-- 사다리 단가표
CREATE TABLE ladder_price_table (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_label     VARCHAR(20) NOT NULL,     -- '2~5층', '14층', '25층'
  floor_min       INTEGER NOT NULL,
  floor_max       INTEGER NOT NULL,
  height          INTEGER NOT NULL,          -- 높이(M)
  
  -- 현장 가격 (만원)
  onsite_hour1    INTEGER NOT NULL,
  onsite_hour4    INTEGER NOT NULL,
  onsite_hour8    INTEGER NOT NULL,
  onsite_extra    INTEGER NOT NULL,
  
  -- 이삿짐 가격 (톤수별, 만원)
  moving_1t       INTEGER NOT NULL,
  moving_5t       INTEGER NOT NULL,
  moving_6t       INTEGER NOT NULL,
  moving_7_5t     INTEGER NOT NULL,
  moving_10t      INTEGER NOT NULL,
  moving_12_5t    INTEGER NOT NULL,
  moving_15t      INTEGER NOT NULL,
  moving_17_5t    INTEGER NOT NULL,
  moving_20t      INTEGER NOT NULL,
  
  sort_order      INTEGER DEFAULT 0,
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_by      UUID REFERENCES members(id)
);

-- 가격표 수정 로그
CREATE TABLE price_change_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_type      VARCHAR(10) NOT NULL,    -- 'sky' | 'ladder' | 'fee'
  entry_id        UUID NOT NULL,
  field_name      VARCHAR(50) NOT NULL,
  old_value       INTEGER NOT NULL,
  new_value       INTEGER NOT NULL,
  changed_by      UUID NOT NULL REFERENCES members(id),
  changed_by_name VARCHAR(50) NOT NULL,
  changed_at      TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.3 수수료 설정 (fee_settings)

> 현재 소스: `lib/policies/matching-policy.ts` → `FeePolicy`

```sql
-- 전체(전역) 수수료 설정
CREATE TABLE fee_settings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key     VARCHAR(50) UNIQUE NOT NULL,
  setting_value   INTEGER NOT NULL,          -- 금액(원) 또는 비율(만분율)
  description     TEXT,
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_by      UUID REFERENCES members(id)
);

-- 초기 데이터:
-- ('base_rate', 1000, '기본 수수료율 10% (만분율 1000 = 10%)')
-- ('sky_tier_new', 20000, '스카이 신단가 추가 수수료')
-- ('sky_tier_mid', 10000, '스카이 중단가 추가 수수료')
-- ('sky_tier_old', 0, '스카이 구단가 추가 수수료')
-- ('sky_type_onsite', 5000, '스카이 현장 추가')
-- ('sky_type_loading', 3000, '스카이 상차 추가')
-- ('sky_type_unloading', 3000, '스카이 하차 추가')
-- ('sky_type_loadunload', 6000, '스카이 상하차 추가')
-- ('ladder_type_moving', 3000, '사다리 이삿짐 추가')
-- ('ladder_type_onsite', 5000, '사다리 현장 추가')
```

### 2.4 발주 (orders)

> 현재 소스: `lib/types/order.ts` → `BaseOrder`, `RegisteredOrder`
> 현재 소스: `components/home/job-card.tsx` → `Job` 타입 (확장 필드 포함)

```sql
CREATE TABLE orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number    VARCHAR(30) UNIQUE NOT NULL,
  
  -- 발주자 정보
  orderer_id      UUID NOT NULL REFERENCES members(id),
  orderer_name    VARCHAR(50) NOT NULL,
  
  -- 장비 정보
  equipment_type  VARCHAR(10) NOT NULL,     -- 'sky' | 'ladder'
  equipment_sub_type VARCHAR(10),            -- 'moving' | 'site' (사다리용)
  tonnage         VARCHAR(20) NOT NULL,
  length          VARCHAR(10),
  equipment_options TEXT[],                  -- JSONB 대신 배열
  
  -- 작업 정보
  work_date       DATE NOT NULL,
  work_day        VARCHAR(10),              -- 요일
  relative_days   VARCHAR(20),              -- 'D+0', 'D+1' 등
  arrival_time    VARCHAR(10) NOT NULL,     -- '07:00', '12:00'
  work_duration   VARCHAR(20) NOT NULL,     -- '하루', '5시간', '3일', '월대'
  work_floors     VARCHAR(20),              -- '15층' (사다리용)
  work_content    TEXT,
  
  -- 위치 정보
  location        TEXT NOT NULL,
  district        VARCHAR(50),
  
  -- 가격/결제 정보
  price           INTEGER NOT NULL,          -- 만원 단위
  price_tier      VARCHAR(10) NOT NULL,      -- 'standard' | 'premium' | 'economy'
  payment_type    VARCHAR(10) NOT NULL,      -- '작수' | '현수' | '직수' | '싸인' | '카드'
  fee_amount      INTEGER NOT NULL DEFAULT 0, -- 수수료 (원)
  
  -- 연락처
  contact_phone   VARCHAR(20),
  site_phone      VARCHAR(20),
  
  -- 기타
  notes           TEXT,
  dispatch_type   VARCHAR(10),              -- 'advance' | 'urgent' | 'same_day'
  
  -- 상태
  matching_status VARCHAR(20) NOT NULL DEFAULT 'pending',  -- 'pending' | 'matched' | 'completed' | 'cancelled' | 'expired'
  
  -- 발주 타입
  order_type      VARCHAR(15) NOT NULL DEFAULT 'normal',   -- 'normal' | 'designated' | 'group'
  is_designated   BOOLEAN DEFAULT FALSE,
  designated_to   VARCHAR(50),              -- 지정 수주자 이름
  designated_user_id UUID REFERENCES members(id),
  
  -- 모임방 발주 관련
  source_group_id       UUID REFERENCES groups(id),
  source_group_name     VARCHAR(100),
  source_group_fee_snapshot JSONB,           -- 발주 시점 모임방 feeTable 스냅샷
  current_group_id      UUID REFERENCES groups(id),
  group_fee_amount      INTEGER DEFAULT 0,
  
  -- 전체발주 전환
  expand_to_public_checked BOOLEAN DEFAULT FALSE,
  expanded_to_public    BOOLEAN DEFAULT FALSE,
  public_fallback_fee   INTEGER DEFAULT 0,
  
  -- 연합모임방 전파
  alliance_group_ids    UUID[],
  alliance_phase        INTEGER DEFAULT 0,
  group_matching_deadline TIMESTAMPTZ,
  
  -- 수주자 정보 (매칭 후)
  contractor_id   UUID REFERENCES members(id),
  contractor_name VARCHAR(50),
  matched_at      TIMESTAMPTZ,
  
  -- 타임스탬프
  registered_at   TIMESTAMPTZ DEFAULT NOW(),
  completed_at    TIMESTAMPTZ,
  cancelled_at    TIMESTAMPTZ,
  
  -- 인덱스용
  posted_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_orders_orderer ON orders(orderer_id);
CREATE INDEX idx_orders_contractor ON orders(contractor_id);
CREATE INDEX idx_orders_status ON orders(matching_status);
CREATE INDEX idx_orders_work_date ON orders(work_date);
CREATE INDEX idx_orders_group ON orders(source_group_id);
CREATE INDEX idx_orders_type ON orders(order_type);
```

### 2.5 수주/내작업 (my_orders)

> 현재 소스: `lib/types/order.ts` → `MyOrder`

```sql
-- 수주 기록 (수주자 관점)
CREATE TABLE my_orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        UUID NOT NULL REFERENCES orders(id),
  contractor_id   UUID NOT NULL REFERENCES members(id),
  
  -- 상태
  status          VARCHAR(20) NOT NULL DEFAULT 'pending',
    -- 'pending' | 'matched' | 'working' | 'completed' | 'cancelled' | 'partial_cancelled' | 'expired'
  cancel_request_status VARCHAR(15) DEFAULT 'none',
    -- 'none' | 'requested' | 'approved' | 'rejected'
  
  -- 수수료
  fee             INTEGER NOT NULL DEFAULT 0,   -- 수수료 (원)
  fee_received    INTEGER DEFAULT 0,
  
  -- 타임스탬프
  accepted_at     TIMESTAMPTZ DEFAULT NOW(),
  completed_at    TIMESTAMPTZ,
  
  UNIQUE(order_id, contractor_id)
);

CREATE INDEX idx_my_orders_contractor ON my_orders(contractor_id);
CREATE INDEX idx_my_orders_status ON my_orders(status);
```

### 2.6 작업일 (work_days)

> 현재 소스: `lib/types/order.ts` → `WorkDay`

```sql
CREATE TABLE work_days (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  my_order_id     UUID REFERENCES my_orders(id),
  
  day_number      INTEGER NOT NULL,          -- 1, 2, 3...
  work_date       DATE NOT NULL,
  work_content    TEXT,
  work_record     TEXT,
  status          VARCHAR(15) DEFAULT 'pending',  -- 'pending' | 'completed'
  work_time       VARCHAR(20),              -- 작업시간
  unit_price      INTEGER,                  -- 일 단가 (만원)
  night_extension INTEGER DEFAULT 0,        -- 야간 할증 (만원)
  
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_work_days_order ON work_days(order_id);
```

### 2.7 전자작업확인서 (work_confirmations)

> 현재 소스: `lib/types/order.ts` → `WorkConfirmation`

```sql
CREATE TABLE work_confirmations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_day_id     UUID UNIQUE NOT NULL REFERENCES work_days(id) ON DELETE CASCADE,
  order_id        UUID NOT NULL REFERENCES orders(id),
  
  -- 서명
  signature_image TEXT NOT NULL,             -- Base64 또는 스토리지 URL
  
  -- 결제자 정보
  payer_company   VARCHAR(100) NOT NULL,
  payer_phone     VARCHAR(20) NOT NULL,
  
  signed_at       TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.8 활동 로그 (activity_logs)

> 현재 소스: `lib/types/order.ts` → `ActivityLog`

```sql
CREATE TABLE activity_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  my_order_id     UUID REFERENCES my_orders(id),
  
  log_type        VARCHAR(20) NOT NULL,
    -- 'arrival' | 'work_complete' | 'work_edit' | 'work_add' | 'work_delete' | 'cancel_request' | 'matching_accepted'
  message         TEXT NOT NULL,
  day_number      INTEGER,
  details         TEXT,
  
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_activity_logs_order ON activity_logs(order_id);
```

### 2.9 알림 (notifications)

> 현재 소스: `lib/types/order.ts` → `Notification`

```sql
CREATE TABLE notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES members(id),
  
  notification_type VARCHAR(30) NOT NULL,
    -- 'cancel_request' | 'cancel_rejected' | 'cancel_approved' | 'direct_cancel'
    -- 'already_matched' | 'orderer_cancel_request' | 'auto_reorder'
    -- 'work_confirmation_request' | 'work_confirmation_signed' | 'designated_order'
  title           VARCHAR(200) NOT NULL,
  message         TEXT NOT NULL,
  order_id        UUID REFERENCES orders(id),
  is_read         BOOLEAN DEFAULT FALSE,
  
  -- 작업확인서 관련 메타데이터
  metadata        JSONB,
  
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);
```

### 2.10 모임방 (groups)

> 현재 소스: `lib/group-store.ts` → `Group`

```sql
CREATE TABLE groups (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(100) UNIQUE NOT NULL,
  logo_type       VARCHAR(10) NOT NULL DEFAULT 'default',  -- 'default' | 'text' | 'upload'
  logo_value      VARCHAR(500) NOT NULL,
  is_public       BOOLEAN DEFAULT TRUE,
  equipment       VARCHAR(10) NOT NULL,     -- 'sky' | 'ladder' | 'both'
  is_recruiting   BOOLEAN DEFAULT TRUE,
  join_condition  TEXT,
  region          VARCHAR(50),
  description     TEXT,
  
  leader_id       UUID NOT NULL REFERENCES members(id),
  leader_name     VARCHAR(50) NOT NULL,
  member_count    INTEGER DEFAULT 1,
  
  join_fee        VARCHAR(50),
  monthly_fee     VARCHAR(50),
  
  ranking_criteria VARCHAR(15) DEFAULT 'cumulative',  -- 'cumulative' | 'recent90'
  use_attendance  BOOLEAN DEFAULT TRUE,
  use_location    BOOLEAN DEFAULT TRUE,
  attendance_time VARCHAR(10) DEFAULT '08:00',
  
  -- 연합모임방
  alliance_group_ids UUID[],
  parent_alliance_id UUID REFERENCES groups(id),
  
  -- 계좌 정보
  bank_name       VARCHAR(50),
  account_number  VARCHAR(50),
  account_holder  VARCHAR(50),
  fee_notice      TEXT,
  fee_alert_day   INTEGER,
  
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.11 모임방 회원 (group_members)

> 현재 소스: `lib/group-store.ts` → `GroupMember`

```sql
CREATE TABLE group_members (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id        UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  member_id       UUID NOT NULL REFERENCES members(id),
  nickname        VARCHAR(50) NOT NULL,
  name            VARCHAR(50) NOT NULL,
  role            VARCHAR(10) NOT NULL DEFAULT 'member',  -- 'leader' | 'manager' | 'member'
  
  equipment       VARCHAR(20),              -- '스카이' | '사다리' | '스카이&사다리'
  tonnage         VARCHAR(20),
  garage          VARCHAR(100),
  phone           VARCHAR(20),
  account         VARCHAR(100),
  
  is_location_sharing BOOLEAN DEFAULT FALSE,
  attendance_status   VARCHAR(20),          -- AttendanceStatus
  
  joined_at       TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(group_id, member_id)
);

CREATE INDEX idx_group_members_group ON group_members(group_id);
CREATE INDEX idx_group_members_member ON group_members(member_id);
```

### 2.12 모임방 차량 (group_vehicles)

> 현재 소스: `lib/group-store.ts` → `GroupVehicle`

```sql
CREATE TABLE group_vehicles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_member_id UUID NOT NULL REFERENCES group_members(id) ON DELETE CASCADE,
  member_id       UUID NOT NULL REFERENCES members(id),
  
  equipment_type  VARCHAR(10) NOT NULL,     -- 'sky' | 'ladder'
  tonnage         VARCHAR(20) NOT NULL,
  vehicle_number  VARCHAR(20) NOT NULL,
  is_main         BOOLEAN DEFAULT FALSE,
  
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.13 모임방 매칭 규칙 (group_matching_rules)

> 현재 소스: `lib/group-store.ts` → `GroupMatchingRule`

```sql
CREATE TABLE group_matching_rules (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id        UUID UNIQUE NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  
  matching_method       VARCHAR(15) DEFAULT 'score',     -- 'score' | 'random' | 'designated'
  matching_period       VARCHAR(15) DEFAULT '1month',    -- '1month' | '3month' | 'custom'
  custom_period_days    INTEGER,
  priority_recovery_days INTEGER DEFAULT 7,
  last_month_priority   VARCHAR(50),
  this_month_priority   VARCHAR(50),
  matching_time_normal  INTEGER DEFAULT 30,              -- 분
  matching_time_urgent  INTEGER DEFAULT 10,              -- 분
  designated_dispatch   BOOLEAN DEFAULT FALSE,
  middle_price_allowed  BOOLEAN DEFAULT TRUE,
  old_price_allowed     BOOLEAN DEFAULT TRUE,
  multi_vehicle_limit   INTEGER DEFAULT 3,
  multi_vehicle_scoring VARCHAR(10) DEFAULT 'shared',    -- 'shared' | 'separate'
  use_cash_point        BOOLEAN DEFAULT TRUE,
  event_alert           BOOLEAN DEFAULT TRUE,
  extension_fee         BOOLEAN DEFAULT FALSE,
  
  -- 점수/차감 테이블 (복잡한 중첩 구조이므로 JSONB)
  order_score_table       JSONB DEFAULT '{}',
  accept_deduction_table  JSONB DEFAULT '{}',
  
  -- 수수료 테이블 (모임방별 수수료 설정)
  -- 키 형식: "sky_1시간(기본)_신단가_pct", "sky_1시간(기본)_신단가_amt"
  fee_table               JSONB DEFAULT '{}',
  
  -- 전체발주 전환
  allow_public_fallback       BOOLEAN DEFAULT TRUE,
  public_fallback_time_minutes INTEGER DEFAULT 30,
  
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.14 모임방 공지사항 (group_announcements)

```sql
CREATE TABLE group_announcements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id        UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  author_id       UUID NOT NULL REFERENCES members(id),
  author_name     VARCHAR(50) NOT NULL,
  title           VARCHAR(200) NOT NULL,
  content         TEXT NOT NULL,
  is_pinned       BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ
);
```

### 2.15 모임방 가입 신청 (group_join_requests)

```sql
CREATE TABLE group_join_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id        UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  applicant_id    UUID NOT NULL REFERENCES members(id),
  applicant_name  VARCHAR(50) NOT NULL,
  applicant_phone VARCHAR(20),
  equipment       VARCHAR(20),
  tonnage         VARCHAR(20),
  vehicles        JSONB DEFAULT '[]',       -- JoinRequestVehicle[]
  message         TEXT,
  status          VARCHAR(10) DEFAULT 'pending',  -- 'pending' | 'approved' | 'rejected'
  processed_by    UUID REFERENCES members(id),
  processed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.16 회원 점수 기록 (member_score_records)

> 현재 소스: `lib/member-store.ts` → `MemberScoreRecord`

```sql
CREATE TABLE member_score_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id       UUID NOT NULL REFERENCES members(id),
  vehicle_id      UUID REFERENCES group_vehicles(id),
  vehicle_number  VARCHAR(20),
  vehicle_equipment_type VARCHAR(10),
  vehicle_tonnage VARCHAR(20),
  nickname        VARCHAR(50),
  name            VARCHAR(50),
  
  scope           VARCHAR(100) NOT NULL,    -- 'global' | group_id
  month           VARCHAR(7) NOT NULL,      -- '2026-01'
  
  joined_at       TIMESTAMPTZ,
  join_score      INTEGER DEFAULT 20,
  order_count     INTEGER DEFAULT 0,
  receive_count   INTEGER DEFAULT 0,
  order_score     INTEGER DEFAULT 0,
  receive_score   INTEGER DEFAULT 0,
  activity_score  INTEGER DEFAULT 0,
  adjustment_score INTEGER DEFAULT 0,
  
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(member_id, vehicle_id, scope, month)
);

CREATE INDEX idx_score_records_scope_month ON member_score_records(scope, month);
```

### 2.17 캐시 거래 내역 (cash_transactions)

> 현재 소스: `lib/cash-store.ts` → `CashTransaction`

```sql
CREATE TABLE cash_transactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES members(id),
  transaction_type VARCHAR(20) NOT NULL,
    -- 'charge' | 'withdraw' | 'matching_hold' | 'matching_use' | 'matching_release'
    -- 'matching_refund' | 'partial_refund' | 'fee_received'
  amount          INTEGER NOT NULL,          -- 양수: 입금, 음수: 출금
  balance         INTEGER NOT NULL,          -- 거래 후 잔액
  status          VARCHAR(15) NOT NULL DEFAULT 'completed',
    -- 'pending' | 'completed' | 'cancelled' | 'held'
  description     TEXT NOT NULL,
  related_order_id UUID REFERENCES orders(id),
  day_index       INTEGER,                   -- 다일 작업 시 일차
  total_days      INTEGER,
  metadata        JSONB,
  
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cash_transactions_user ON cash_transactions(user_id);
CREATE INDEX idx_cash_transactions_order ON cash_transactions(related_order_id);

-- 홀드된 캐시
CREATE TABLE held_cash (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES members(id),
  order_id        UUID NOT NULL REFERENCES orders(id),
  amount          INTEGER NOT NULL,
  per_day_amount  INTEGER NOT NULL,
  total_days      INTEGER DEFAULT 1,
  released_days   INTEGER DEFAULT 0,
  status          VARCHAR(10) DEFAULT 'held',  -- 'held' | 'released' | 'refunded'
  held_at         TIMESTAMPTZ DEFAULT NOW(),
  released_at     TIMESTAMPTZ
);
```

### 2.18 작업 사진 (work_photos)

```sql
CREATE TABLE work_photos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  work_day_id     UUID REFERENCES work_days(id),
  photo_type      VARCHAR(10) NOT NULL,     -- 'arrival' | 'work'
  photo_url       TEXT NOT NULL,             -- 스토리지 URL
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 3. 가격표 시스템

### 3.1 현재 구현 (프론트엔드)

가격 계산은 3개 파일에 분산되어 있으며, 모두 **순수 함수**로 구현되어 서버 이식이 용이합니다.

| 파일 | 역할 | 서버 이전 |
|---|---|---|
| `lib/price-tables.ts` | 단가표 상수 + 기본 계산 함수 | DB 테이블로 이전 |
| `lib/price-calculator.ts` | 통합 가격 계산 (야간할증 포함) | `services/price-service.ts` |
| `lib/price-store.ts` | Zustand 스토어 (단가표 CRUD) | API + DB |
| `lib/services/price-service.ts` | PriceService 클래스 (통합 인터페이스) | 그대로 서버 이전 |

### 3.2 스카이 가격 계산 함수

```typescript
// 현재: lib/price-calculator.ts

// 기본 가격 계산 (시간 기반)
calculateSkyPrice(ton, length, hours) → 만원

// 발주 화면용 통합 계산 (다일/야간할증 포함)
calculateSkyPriceForOrder(vehicleType, workDuration, arrivalTime?) → {
  basePrice,     // 기본가 (만원)
  totalPrice,    // 야간할증 포함 총액 (만원)
  days?,         // 다일 시 일수
  dailyRate?,    // 다일 시 하루단가
  nightInfo?     // 시간대별 분배
}

// 다일 계산 로직:
// days >= 2: basePrice = fullDay * days (하루단가 x 일수)
// days < 2:  시간 기반 계산 (basic/halfDay/hour5/fullDay + extraHour)

// 야간/심야 할증:
// 야간 (19:00~22:00): 시간당 단가 x 0.5 추가
// 심야 (22:00~06:00): 시간당 단가 x 1.0 추가
calculateSkyPriceWithNightSurcharge(ton, length, arrivalTime, hours) → {
  totalPrice,     // 할증 포함 총가 (만원)
  totalSurcharge, // 할증액 (만원)
  breakdown       // { dayHours, nightHours, lateNightHours }
}
```

### 3.3 사다리 가격 계산 함수

```typescript
// 현장 가격 (층수 + 시간)
calculateLadderOnsitePrice(floor, hours, isPackage?) → 만원

// 이삿짐 가격 (층수 + 톤수)
calculateLadderMovingPrice(floor, tonnage, isLoadAndUnload?) → 만원

// 발주 화면용 통합
calculateLadderOnsitePriceForOrder(floor, workDuration) → 만원
calculateLadderPriceForOrder(floor, workDuration, workType, tonnage?) → 만원
```

### 3.4 단가 등급 판정 (구단가/중단가/신단가)

```typescript
// 현재: lib/price-calculator.ts

// 사용자 제시 금액을 기준으로 등급 판정
determineSkyPriceGrade(ton, length, hours, priceInWon) → "구단가" | "중단가" | "신단가"

// 판정 기준 (skyPriceGradeTable):
// priceInWon <= maxOld → "구단가"
// priceInWon <= maxMid → "중단가"
// priceInWon > maxMid  → "신단가"

// 예: 3.5톤, 30M, 하루(8시간), 55만원
// fullDay maxOld = 549,999원, maxMid = 599,999원
// 550,000원 → "중단가"
```

### 3.5 백엔드 전환 시 변경점

```
[기존] 프론트에서 skyPriceTable 상수 → calculateSkyPrice() 호출
[변경] 프론트에서 API 호출 → 서버에서 DB 조회 → 계산 → 결과 반환

API: POST /api/prices/calculate
Body: { equipmentType, ton, length, hours, arrivalTime?, workDuration? }
Response: { basePrice, totalPrice, nightInfo?, priceTier }
```

**중요: 가격 계산 함수는 순수 함수이므로 그대로 서버에 복사 가능. DB에서 단가표를 조회한 후 동일한 계산 로직 적용.**

---

## 4. 수수료 시스템

### 4.1 전체발주 수수료 (공통)

> 현재 소스: `lib/policies/matching-policy.ts` → `FeePolicy`, `calculateFee()`

```
전체발주 수수료 = 기본수수료(10%) + 등급별추가 + 유형별추가

스카이:
  기본: 금액 × 10%
  + 신단가: +20,000원 | 중단가: +10,000원 | 구단가: +0원
  + 현장: +5,000원 | 상차: +3,000원 | 하차: +3,000원 | 상하차: +6,000원

사다리:
  기본: 금액 × 10%
  + 이삿짐: +3,000원 | 현장: +5,000원
```

### 4.2 모임방 수수료 (모임방별 개별 설정)

> 현재 소스: `lib/policies/matching-policy.ts` → `calculateGroupFee()`
> 설정 UI: `components/community/group-matching-rules.tsx`

```typescript
// feeTable 키 형식 (group_matching_rules.fee_table JSONB):
// 스카이: "sky_{작업시간}_{단가등급}_pct", "sky_{작업시간}_{단가등급}_amt"
// 사다리: "ladder_{작업시간}_{유형}_pct", "ladder_{작업시간}_{유형}_amt"

// 작업시간 종류:
// 스카이: "1시간(기본)" | "4시간(반나절)" | "8시간(하루)" | "월대"
// 사다리: "기본~하루" | "월대"

// 단가등급/유형:
// 스카이: "신단가" | "중단가" | "구단가"
// 사다리: "현장" | "사다리" (이삿짐)

// 예: sky_8시간(하루)_신단가_pct = "5"  → 5%
//     sky_8시간(하루)_신단가_amt = "10000" → 10,000원 고정
//     최종 수수료 = (금액 × 5%) + 10,000원

// 수수료 0인 케이스:
// feeTable에 해당 키가 없거나, pct=0 + amt=0 → 수수료 0원
```

### 4.3 수수료 변환 유틸

```typescript
// 작업소요 → feeTable 키 변환
workDurationToFeeTableKey("5시간", "스카이") → "1시간(기본)"  // 시간 단위는 기본
workDurationToFeeTableKey("하루", "스카이")  → "8시간(하루)"
workDurationToFeeTableKey("5일", "스카이")   → "8시간(하루)"  // 다일도 하루 기준
workDurationToFeeTableKey("월대", "스카이")  → "월대"

// 단가등급 변환
priceTierToFeeTableKey("premium")  → "신단가"
priceTierToFeeTableKey("standard") → "중단가"
priceTierToFeeTableKey("economy")  → "구단가"
```

### 4.4 연합모임방 수수료 규칙

```
핵심 규칙: 연합모임방으로 전파될 때, 최초 발주한 모임방의 수수료 규칙(feeTable)을 그대로 유지

예시:
1. A모임방에서 발주 → A모임방 feeTable 적용
2. A모임방 매칭 실패 → B연합모임방으로 전파
3. B모임방에서도 A모임방 feeTable 적용 (B모임방 자체 feeTable 무시)
4. 전체발주 전환 시 → 전역 FeePolicy 적용 (모임방 feeTable 무관)

구현: orders.source_group_fee_snapshot에 최초 모임방 feeTable 스냅샷 저장
```

### 4.5 환불 정책

> 현재 소스: `lib/policies/matching-policy.ts` → `RefundPolicy`, `calculateRefund()`

```
직접취소 (수주자 일방):  수주자 환불 0%, 발주자 100% 환불
발주자요청취소:          수주자 100% 환불
합의취소:               수주자 100% 환불, 재발주 진행
부분취소 (다일):         완료일 사용처리, 미완료일 100% 환불
작업일정삭제 (추가분):   패널티 없이 100% 환불 (1일차 삭제 불가)
```

---

## 5. 발주 프로세스

### 5.1 발주 흐름 (전체)

```
1. 발주대상 선택
   ├── "전체" → 전체발주
   └── "모임방" → 모임방 선택 → 모임방발주

2. 장비기종 선택
   ├── 스카이: 톤수 → 길이(M) 선택
   └── 사다리: 현장/이삿짐 선택

3. 도착일/시간 선택
   └── 달력에서 날짜 + 시간 선택

4. 작업소요 선택
   └── 1시간~월대 (스카이), 기본~하루/월대 (사다리)

5. 금액 입력/확인
   ├── 자동 계산된 기준가 제시
   ├── 사용자가 금액 수정 가능
   ├── 단가 등급 자동 판정 (구/중/신)
   └── 야간/심야 할증 자동 계산 (도착시간 기반)

6. 수수료 확인/결제 모달
   ├── 전체발주: FeePolicy 기반 수수료 표시
   ├── 모임방발주: calculateGroupFee() 결과 표시
   │   └── "매칭 실패 시 전체발주 전환" 체크박스
   │       └── 체크 시: 전체발주 예상 수수료 미리보기
   ├── 결제방식 선택 (싸인/직수/현수/카드)
   └── 결제일자 선택 (카드 시)

7. 발주 등록
   └── registerOrder() → orderId 반환
```

### 5.2 발주 등록 시 데이터 구조

```typescript
// 현재: lib/order-store.ts → registerOrder()

orderData = {
  // 기본 정보
  orderNumber, ordererName, ordererId,
  equipmentType, tonnage, length,
  workDate, arrivalTime, workDuration,
  location, price, priceTier, paymentType,
  feeAmount, contactPhone, notes,
  
  // 발주 타입
  orderType: "normal" | "designated" | "group",
  isDesignated, designatedTo, designatedUser,
  
  // 모임방 발주 확장
  groupId, groupName, isGroupOrder,
  sourceGroupId, sourceGroupName,
  sourceGroupFeeTable,       // feeTable 스냅샷
  currentGroupId,
  groupFeeAmount,
  expandToPublicChecked,     // 전체발주 전환 체크 여부
  publicFallbackFee,         // 전체발주 수수료 미리보기
  allianceGroupIds,          // 연합모임방 ID 목록
  alliancePhase: 0,
}
```

### 5.3 모임방 발주 → 전체발주 전환 흐름

```
모임방 발주 등록 (groupMatchingDeadline 설정)
    │
    ▼
모임방 회원에게 노출 (sourceGroupFeeTable 기반 수수료)
    │
    ├── 매칭 성공 → 완료
    │
    ├── 시간 초과 + 연합모임방 있음
    │   └── forwardToAllianceGroup()
    │       → 다음 연합으로 전파 (sourceGroupFeeTable 유지)
    │       → 연합에서도 실패
    │           └── expandToPublicChecked?
    │               ├── true  → expandToPublicOrder() → 전체발주 (FeePolicy 적용)
    │               └── false → 만료
    │
    └── 시간 초과 + 연합 없음
        └── expandToPublicChecked?
            ├── true  → expandToPublicOrder() → 전체발주
            └── false → 만료

// 타임아웃 체크: checkGroupMatchingTimeout()
// → 주기적으로 호출하여 마감 시간 지난 발주 자동 처리
```

---

## 6. 수주 프로세스

### 6.1 수주 흐름

```
1. 홈 탭에서 발주 목록 조회
   ├── 전체발주: 모든 사용자에게 노출
   ├── 지정발주: 지정된 사용자에게만 알림
   └── 모임방발주: 해당 모임방 회원에게만 노출

2. 발주 상세 확인
   └── 장비, 위치, 금액, 수수료, 결제방식 등

3. 수주하기 (approveMatching)
   ├── 캐시 잔액 확인 (수수료만큼 필요)
   ├── 캐시 차감 (홀드)
   ├── matchingStatus → "completed"
   ├── myOrders에 추가
   └── 작업일(workDays) 자동 생성

4. 이미 매칭된 발주 수주 시도
   └── "이미 매칭이 완료 되었습니다" 알림
```

### 6.2 수주 데이터 생성

```typescript
// 현재: lib/order-store.ts → approveMatching()

// 1. 포인트 확인 & 차감
const fee = order.feeAmount
if (availableCash < fee) return { error: "캐시가 부족합니다" }
cashStore.holdCash(orderId, matchId, fee, ...)

// 2. registeredOrders 상태 업데이트
registeredOrders: order.matchingStatus = "completed"

// 3. myOrders에 새 항목 추가
const myOrder: MyOrder = {
  ...order,
  status: "matched",
  cancelRequestStatus: "none",
  fee,
  feeReceived: 0,
  ordererPhone: order.contactPhone,
  siteAddress: order.location,
  acceptedAt: new Date().toISOString(),
  workDays: [{ id, dayNumber: 1, date, workContent, status: "pending" }],
  activityLogs: [{ type: "matching_accepted", message: "수주 완료" }],
}
```

### 6.3 수주 취소 프로세스

```
취소 유형 1: 직접 취소 (수주자)
  → directCancel(orderId)
  → 수수료 100% 몰수 (환불 없음)
  → myOrders에서 제거
  → registeredOrders: matchingStatus → "pending" (재매칭 가능)

취소 유형 2: 발주자에게 취소 요청 (수주자)
  → requestCancelToOrderer(orderId)
  → cancelRequestStatus → "requested"
  → 발주자에게 알림
  → 발주자 응답:
      ├── "approve" → 수주자 100% 환불, 발주 재매칭
      ├── "reject" → 취소 거절, 작업 유지
      └── "auto_reorder" → 수주자 환불 + 자동 재발주

취소 유형 3: 발주자 직접 취소
  → ordererResponse(orderId, "approve")
  → 수주자 100% 환불
  → registeredOrders에서 삭제 또는 재발주
```

---

## 7. 내작업 - 작업확인서

### 7.1 내작업 화면 구조

```
내작업 탭
  ├── 진행중 작업 목록 (status: "matched" | "working")
  └── 각 작업 상세:
      ├── 작업 기본 정보
      ├── 작업일 목록 (workDays[])
      │   ├── 1일차 (원본 - 삭제 불가, 수정만 가능)
      │   ├── 2일차 (추가분 - 수정/삭제 가능)
      │   └── N일차
      ├── 작업일 추가 버튼
      │   └── 추가 시: 수수료 자동 계산 (calculateScheduleAddFee)
      ├── 현장도착 사진 업로드
      ├── 작업완료 사진 업로드
      └── 전자작업확인서 (작업일별)
```

### 7.2 작업일 관리

```typescript
// 현재: lib/order-store.ts → updateWorkDays()

// 작업일 추가
workDays.push({
  id: `wd-${Date.now()}`,
  dayNumber: workDays.length + 1,
  date: selectedDate,
  workContent: content,
  workRecord: "",
  status: "pending",
  workTime: selectedWorkTime,
  unitPrice: calculatedUnitPrice,
  nightExtension: 0,
})

// 작업일 추가 시 수수료 계산
calculateScheduleAddFee(unitPrice, nightExtension, { type, subType })
= (unitPrice + nightExtension) * 10000 * 0.1 + 유형별추가수수료

// 작업일 삭제 규칙 (RefundPolicy.SCHEDULE_DELETE):
// - 1일차(원본): 삭제 불가 (canDeleteWorkDay(1) → false)
// - 2일차 이상: 패널티 없이 전액 환불
```

### 7.3 전자작업확인서 저장

```typescript
// 현재: lib/order-store.ts → updateWorkDayConfirmation()

// 작업확인서 데이터 구조
WorkConfirmation = {
  signatureImage: string,     // 서명 이미지 (Base64/URL)
  payerInfo: {
    companyName: string,      // 결제자 상호명
    phone: string,            // 결제자 전화번호
  },
  signedAt: string,           // 서명 일시
}

// 저장 프로세스:
// 1. 수주자가 작업 완료 후 작업확인서 작성
// 2. 결제자 정보 입력 (상호, 전화번호)
// 3. 전자서명 (캔버스에서 서명)
// 4. updateWorkDayConfirmation(orderId, workDayId, confirmation)
// 5. 발주자에게 "작업확인서 서명 요청" 알림 전송
// 6. 발주자 확인/서명 → work_confirmation_signed 알림

// 알림 데이터:
notification = {
  type: "work_confirmation_request",
  workConfirmationData: {
    workDayId,
    dayIndex,
    totalPrice,
    payerInfo,
    workDayDate,
    workTime,
    unitPrice,
    nightExtension,
    signatureImage,
  }
}
```

### 7.4 사진 저장

```typescript
// 현재: lib/order-store.ts → savePhotos()

savePhotos(orderId, workDayId, type, photos)
// type: 'arrival' | 'work'
// photos: string[] (Base64 이미지 배열)

// 백엔드 전환 시:
// 1. 프론트에서 이미지를 Vercel Blob / S3에 업로드
// 2. URL을 work_photos 테이블에 저장
// 3. order_id + work_day_id + photo_type으로 조회
```

---

## 8. 모임방 시스템

### 8.1 모임방 CRUD

```typescript
// 현재: lib/group-store.ts

createGroup(data) → Group          // 모임방 개설
updateGroup(groupId, data)         // 모임방 수정
deleteGroup(groupId)               // 모임방 삭제
getGroupById(groupId) → Group      // 모임방 조회

// 회원 관리
submitJoinRequest(data)            // 가입 신청
approveJoinRequest(requestId)      // 가입 승인
rejectJoinRequest(requestId)       // 가입 거절
removeMember(groupId, memberId)    // 회원 제거
updateMemberRole(groupId, memberId, role)  // 역할 변경 (leader/manager/member)

// 매칭 규칙
updateMatchingRule(groupId, data)   // 매칭 규칙 수정
getMatchingRule(groupId)            // 매칭 규칙 조회

// 점수 관리
addScoreAdjustment(data)           // 관리자 점수 조정

// 점호
updateAttendance(groupId, memberId, status)

// 위치
updateMemberLocation(groupId, memberId, ...)
setMemberLocationSharing(groupId, memberId, isSharing)
```

### 8.2 모임방 수수료 설정 UI

```
모임방 관리 → 매칭규칙 → 수수료 탭

[스카이]
               | 1시간(기본) | 4시간(반나절) | 8시간(하루) | 월대
  신단가        |   5% + 0원 |   5% + 0원   |  5% + 0원  | 3% + 0원
  중단가        |   3% + 0원 |   3% + 0원   |  3% + 0원  | 2% + 0원
  구단가        |   0% + 0원 |   0% + 0원   |  0% + 0원  | 0% + 0원

[사다리]
               | 기본~하루   | 월대
  현장          |   5% + 0원 |  3% + 0원
  사다리(이삿짐)|   3% + 0원 |  2% + 0원

// 저장 형태 (JSONB):
{
  "sky_1시간(기본)_신단가_pct": "5",
  "sky_1시간(기본)_신단가_amt": "0",
  "sky_4시간(반나절)_신단가_pct": "5",
  ...
  "ladder_기본~하루_현장_pct": "5",
  "ladder_기본~하루_현장_amt": "0",
  ...
}
```

### 8.3 연합모임방

```sql
-- 연합 설정
UPDATE groups SET alliance_group_ids = ARRAY['group-B-id', 'group-C-id']
WHERE id = 'group-A-id';

-- 연합 조회 (A모임방의 연합 목록)
SELECT g.* FROM groups g
WHERE g.id = ANY(
  SELECT unnest(alliance_group_ids) FROM groups WHERE id = 'group-A-id'
);
```

---

## 9. 캐시/포인트 시스템

### 9.1 캐시 흐름

```
충전: 입금확인요청 → 관리자 승인 → balance 증가
수주: 수수료 홀드 (balance 감소, held_cash 추가)
작업완료: 홀드 해제 → 플랫폼 수수료 확정
취소: 홀드 환불 → balance 복원
출금: balance 감소 → 실제 이체
```

### 9.2 핵심 함수

```typescript
// 현재: lib/cash-store.ts

holdCash(orderId, matchId, amount, perDay, totalDays)  // 수주 시 홀드
releaseCash(orderId, type)                              // 작업완료 시 해제
refundCash(orderId)                                     // 취소 시 환불
partialRelease(orderId, dayIndex)                       // 일차별 부분 해제
getAvailableCash() → number                             // 사용 가능 잔액 (잔액 - 홀드)
```

---

## 10. API 엔드포인트 설계

### 10.1 인증

```
POST   /api/auth/kakao         카카오 로그인
POST   /api/auth/naver         네이버 로그인
POST   /api/auth/logout        로그아웃
GET    /api/auth/me             현재 사용자 정보
```

### 10.2 회원

```
GET    /api/members/:id         회원 상세
PATCH  /api/members/:id         회원 정보 수정
GET    /api/members/:id/score   점수 기록
```

### 10.3 가격표

```
GET    /api/prices/sky          스카이 단가표
GET    /api/prices/ladder       사다리 단가표
POST   /api/prices/calculate    가격 계산 (sky/ladder)
POST   /api/prices/grade        단가 등급 판정
POST   /api/prices/fee          수수료 계산

PATCH  /api/prices/sky/:id      스카이 단가 수정 (관리자)
PATCH  /api/prices/ladder/:id   사다리 단가 수정 (관리자)
```

### 10.4 발주

```
POST   /api/orders              발주 등록
GET    /api/orders              발주 목록 (필터/정렬/페이지네이션)
GET    /api/orders/:id          발주 상세
PATCH  /api/orders/:id          발주 수정
DELETE /api/orders/:id          발주 취소

POST   /api/orders/:id/match    수주하기 (매칭 승인)
POST   /api/orders/:id/cancel   취소 요청
POST   /api/orders/:id/respond  취소 응답 (발주자)

POST   /api/orders/:id/expand-public  전체발주 전환
POST   /api/orders/:id/forward-alliance  연합모임방 전파
```

### 10.5 내작업

```
GET    /api/my-orders           내 작업 목록
GET    /api/my-orders/:id       작업 상세
PATCH  /api/my-orders/:id/work-days  작업일 수정
POST   /api/my-orders/:id/work-days  작업일 추가
DELETE /api/my-orders/:id/work-days/:dayId  작업일 삭제

POST   /api/my-orders/:id/confirmation  작업확인서 저장
POST   /api/my-orders/:id/photos        사진 업로드
POST   /api/my-orders/:id/complete      작업 완료
```

### 10.6 모임방

```
POST   /api/groups              모임방 개설
GET    /api/groups              모임방 목록 (내 모임방 + 공개)
GET    /api/groups/:id          모임방 상세
PATCH  /api/groups/:id          모임방 수정
DELETE /api/groups/:id          모임방 삭제

GET    /api/groups/:id/members  회원 목록
POST   /api/groups/:id/join     가입 신청
POST   /api/groups/:id/join-requests/:rid/approve  가입 승인
POST   /api/groups/:id/join-requests/:rid/reject   가입 거절
PATCH  /api/groups/:id/members/:mid/role  역할 변경
DELETE /api/groups/:id/members/:mid       회원 제거

GET    /api/groups/:id/matching-rules     매칭 규칙 조회
PATCH  /api/groups/:id/matching-rules     매칭 규칙 수정
POST   /api/groups/:id/fee/calculate      모임방 수수료 계산

GET    /api/groups/:id/announcements      공지사항
POST   /api/groups/:id/announcements      공지 작성
PATCH  /api/groups/:id/attendance/:mid     점호 업데이트
```

### 10.7 캐시

```
GET    /api/cash/balance         잔액 조회
GET    /api/cash/transactions    거래 내역
POST   /api/cash/deposit-request 입금확인 요청
POST   /api/cash/withdraw        출금 요청

-- 관리자
POST   /api/admin/cash/approve-deposit  입금 승인
POST   /api/admin/cash/charge           수동 충전
```

### 10.8 알림

```
GET    /api/notifications        알림 목록
PATCH  /api/notifications/:id/read  읽음 처리
POST   /api/notifications/read-all  모두 읽음
```

---

## 11. 마이그레이션 전략

### 11.1 단계별 전환 계획

```
Phase 1: DB 테이블 생성 + 시드 데이터
  - 위 SQL로 모든 테이블 생성
  - 가격표 시드 데이터 (skyPriceTable, ladderPriceTable)
  - 수수료 설정 시드 데이터 (FeePolicy)

Phase 2: API 라우트 구현 (서버)
  - Next.js API Routes (app/api/**/route.ts) 생성
  - 가격 계산 함수를 서버에 복사 (price-calculator.ts → 서버 service)
  - 수수료 계산 함수를 서버에 복사 (matching-policy.ts → 서버 service)

Phase 3: 프론트엔드 전환
  - Zustand store → SWR hooks로 교체
  - localStorage persist 제거
  - API 클라이언트 라이브러리 생성

Phase 4: 실시간 기능 추가
  - WebSocket / Server-Sent Events로 알림
  - 발주 매칭 실시간 상태
  - 모임방 매칭 타임아웃 서버 스케줄러
```

### 11.2 서버로 이동해야 하는 핵심 함수

| 함수명 | 현재 위치 | 서버 위치 | 비고 |
|---|---|---|---|
| `calculateSkyPrice()` | price-calculator.ts | services/price-service.ts | 순수 함수, 그대로 복사 |
| `calculateSkyPriceForOrder()` | price-calculator.ts | services/price-service.ts | 다일/야간 포함 |
| `calculateSkyPriceWithNightSurcharge()` | price-calculator.ts | services/price-service.ts | 야간 할증 계산 |
| `calculateLadderOnsitePrice()` | price-calculator.ts | services/price-service.ts | 사다리 현장 |
| `calculateLadderMovingPrice()` | price-calculator.ts | services/price-service.ts | 사다리 이삿짐 |
| `determineSkyPriceGrade()` | price-calculator.ts | services/price-service.ts | 등급 판정 |
| `calculateFee()` | matching-policy.ts | services/fee-service.ts | 전체 수수료 |
| `calculateGroupFee()` | matching-policy.ts | services/fee-service.ts | 모임방 수수료 |
| `calculatePublicFee()` | matching-policy.ts | services/fee-service.ts | 전체발주 미리보기 |
| `calculateRefund()` | matching-policy.ts | services/fee-service.ts | 환불 계산 |
| `calculateScheduleAddFee()` | matching-policy.ts | services/fee-service.ts | 일정 추가 수수료 |
| `registerOrder()` | order-store.ts | services/order-service.ts | 발주 등록 |
| `approveMatching()` | order-store.ts | services/matching-service.ts | 수주 처리 |
| `checkGroupMatchingTimeout()` | order-store.ts | cron/matching-timeout.ts | 서버 스케줄러 |
| `expandToPublicOrder()` | order-store.ts | services/matching-service.ts | 전체발주 전환 |
| `forwardToAllianceGroup()` | order-store.ts | services/matching-service.ts | 연합 전파 |

### 11.3 프론트엔드에서 유지할 것

```
- UI 컴포넌트 (components/**)
- 라우팅 (app/**)
- 가격 계산 미리보기 (프론트에서도 즉시 피드백용으로 유지 가능)
  → 서버와 동일한 계산 로직을 shared/로 분리하여 양쪽에서 import
- 타입 정의 (lib/types/**)
  → shared/types/로 이동하여 프론트/백엔드 공유
```

### 11.4 가격표 시드 데이터 예시

```sql
-- 스카이 단가표 시드
INSERT INTO sky_price_table (equipment, lengths, basic, half_day, hour5, full_day, extra_hour, monthly,
  grade_basic_max_old, grade_basic_max_mid,
  grade_halfday_max_old, grade_halfday_max_mid,
  grade_hour5_max_old, grade_hour5_max_mid,
  grade_fullday_max_old, grade_fullday_max_mid, sort_order)
VALUES
  ('1톤', ARRAY[16,18,20,21], 30, 40, 50, 60, 10, 1200,
   249999, 299999, 349999, 399999, 449999, 499999, 549999, 599999, 1),
  ('2.5톤', ARRAY[22,24,25], 30, 40, 50, 60, 10, 1200,
   249999, 299999, 349999, 399999, 449999, 499999, 549999, 599999, 2),
  ('3.5톤', ARRAY[26,28,30,32,34], 30, 40, 50, 60, 10, 1200,
   249999, 299999, 349999, 399999, 449999, 499999, 549999, 599999, 3),
  ('5톤', ARRAY[38,40,45], 40, 50, 60, 70, 10, 1400,
   349999, 449999, 449999, 549999, 549999, 649999, 649999, 699999, 4),
  ('5톤', ARRAY[50,54], 50, 70, 100, 100, 15, 1700,
   449999, 549999, 649999, 899999, 899999, 999999, 899999, 999999, 5),
  ('18톤', ARRAY[58,60], 90, 90, 120, 120, 20, 2000,
   849999, 999999, 849999, 999999, 1099999, 1199999, 1099999, 1199999, 6),
  ('18톤', ARRAY[65,70], 120, 120, 150, 150, 25, 2200,
   999999, 1299999, 999999, 1299999, 1299999, 1499999, 1299999, 1499999, 7),
  ('19톤', ARRAY[75], 130, 130, 180, 180, 25, 2800,
   1099999, 1599999, 1099999, 1599999, 1599999, 1799999, 1599999, 1799999, 8),
  ('굴절3.5톤', ARRAY[28], 70, 70, 90, 90, 20, 1800,
   599999, 799999, 599999, 799999, 799999, 899999, 799999, 899999, 9),
  ('굴절5톤', ARRAY[40], 100, 100, 120, 120, 30, 2400,
   849999, 1099999, 849999, 1099999, 1099999, 1199999, 1099999, 1199999, 10),
  ('굴절60M', ARRAY[60], 250, 250, 250, 250, 40, 4000,
   2299999, 2999999, 2299999, 2999999, 2299999, 2999999, 2299999, 2999999, 11),
  ('굴절70M', ARRAY[70], 350, 350, 350, 350, 50, 5000,
   3299999, 3999999, 3299999, 3999999, 3299999, 3999999, 3299999, 3999999, 12);

-- 전역 수수료 설정 시드
INSERT INTO fee_settings (setting_key, setting_value, description) VALUES
  ('base_rate', 1000, '기본 수수료율 10% (만분율)'),
  ('sky_tier_new', 20000, '스카이 신단가 추가 수수료 (원)'),
  ('sky_tier_mid', 10000, '스카이 중단가 추가 수수료 (원)'),
  ('sky_tier_old', 0, '스카이 구단가 추가 수수료 (원)'),
  ('sky_type_onsite', 5000, '스카이 현장 추가 (원)'),
  ('sky_type_loading', 3000, '스카이 상차 추가 (원)'),
  ('sky_type_unloading', 3000, '스카이 하차 추가 (원)'),
  ('sky_type_loadunload', 6000, '스카이 상하차 추가 (원)'),
  ('ladder_type_moving', 3000, '사다리 이삿짐 추가 (원)'),
  ('ladder_type_onsite', 5000, '사다리 현장 추가 (원)');
```

---

## 부록: 현재 파일 → 서버 파일 매핑

| 현재 프론트엔드 파일 | 서버 대응 파일 | 비고 |
|---|---|---|
| `lib/order-store.ts` | `services/order-service.ts` + `services/matching-service.ts` | Zustand → DB |
| `lib/group-store.ts` | `services/group-service.ts` | Zustand → DB |
| `lib/member-store.ts` | `services/member-service.ts` | Zustand → DB |
| `lib/cash-store.ts` | `services/cash-service.ts` | Zustand → DB |
| `lib/price-store.ts` | `services/price-admin-service.ts` | 단가표 CRUD |
| `lib/price-calculator.ts` | `shared/price-calculator.ts` | 순수 함수, 양쪽 공유 가능 |
| `lib/price-tables.ts` | DB `sky_price_table` + `ladder_price_table` | 상수 → DB |
| `lib/policies/matching-policy.ts` | `shared/fee-policy.ts` | 순수 함수, 양쪽 공유 가능 |
| `lib/services/price-service.ts` | `services/price-service.ts` | API 계층만 교체 |
| `lib/types/order.ts` | `shared/types/order.ts` | 양쪽 공유 |
| `components/home/job-card.tsx` (Job 타입) | `shared/types/job.ts` | 양쪽 공유 |
