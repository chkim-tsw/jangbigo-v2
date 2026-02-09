# 장비고 데이터베이스 구조

> Supabase PostgreSQL 기반 | 23개 테이블 | RLS 활성화
> 최종 업데이트: 2026-02-10

---

## 목차

1. [전체 구조도](#1-전체-구조도)
2. [회원 (Members)](#2-회원-members)
3. [발주/수주 (Orders)](#3-발주수주-orders)
4. [캐시 (Cash)](#4-캐시-cash)
5. [단가표 (Prices)](#5-단가표-prices)
6. [모임방 (Groups)](#6-모임방-groups)
7. [알림/점수 (Notifications & Scores)](#7-알림점수-notifications--scores)
8. [인덱스 목록](#8-인덱스-목록)
9. [시드 데이터](#9-시드-데이터)

---

## 1. 전체 구조도

```
members ─────────────────────────────────────────────────────────────
  │ PK: id | UK: member_id, phone, kakao_id, naver_id
  │
  ├─── member_sns_accounts      (1:N)  SNS 연결 계정
  ├─── member_business_info     (1:1)  사업자 정보
  ├─── member_bank_accounts     (1:1)  계좌 정보
  │
  ├─── orders                   (1:N)  발주자/수주자로 참여
  │      ├─── work_days              (1:N)  작업일
  │      │      ├─── work_confirmations   (1:N)  전자작업확인서
  │      │      └─── work_photos          (1:N)  작업 사진
  │      └─── activity_logs          (1:N)  활동 로그
  │
  ├─── cash_transactions        (1:N)  캐시 거래 내역
  ├─── held_cash                (1:N)  홀드 내역
  │
  ├─── groups                   (1:N)  방장으로 개설한 모임방
  │      ├─── group_members          (1:N)  모임방 회원
  │      │      └─── group_vehicles       (1:N)  회원 차량
  │      ├─── group_matching_rules   (1:1)  매칭 규칙
  │      ├─── group_announcements    (1:N)  공지사항
  │      └─── group_join_requests    (1:N)  가입 신청
  │
  ├─── notifications            (1:N)  알림
  ├─── member_score_records     (1:N)  점수 기록
  └─── price_change_logs        (1:N)  단가 변경 로그

sky_price_table          스카이 단가표 (12건)
ladder_price_table       사다리 단가표 (17건)
fee_settings             수수료 설정  (10건)
```

---

## 2. 회원 (Members)

### 2.1 members

> 모든 엔티티의 기준이 되는 핵심 테이블

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | 내부 시스템 ID |
| `member_id` | varchar(30) | **UNIQUE** | 장비고 고유 회원 ID |
| `kakao_id` | varchar(100) | **UNIQUE INDEX** | 카카오 OAuth ID |
| `naver_id` | varchar(100) | **UNIQUE INDEX** | 네이버 OAuth ID |
| `name` | varchar(50) | NOT NULL | 실명 |
| `phone` | varchar(20) | NOT NULL, **UNIQUE** | 휴대폰 번호 (회원 통합 키) |
| `email` | varchar(100) | | 이메일 |
| `provider` | varchar(10) | NOT NULL | 최초 가입 SNS: `kakao` \| `naver` |
| `profile_image` | text | | 프로필 이미지 URL |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | 가입일시 |
| `last_login_at` | timestamptz | DEFAULT NOW() | 마지막 로그인 |
| `status` | varchar(20) | NOT NULL, DEFAULT `active` | `active` \| `suspended` \| `withdrawn` |
| `role` | varchar(20) | NOT NULL, DEFAULT `user` | `user` \| `subadmin` \| `admin` |
| `is_premium_member` | boolean | DEFAULT false | 정회원 여부 |
| `premium_start_date` | timestamptz | | 정회원 시작일 |
| `premium_end_date` | timestamptz | | 정회원 만료일 |
| `premium_plan` | varchar(20) | | `monthly` \| `yearly` \| `admin` |
| `appointed_by` | varchar(50) | FK &rarr; members(id) | 서브관리자 지정 관리자 |
| `appointed_by_name` | varchar(50) | | 지정 관리자 이름 |
| `appointed_at` | timestamptz | | 서브관리자 지정일시 |

### 2.2 member_sns_accounts

> 회원 1:N SNS 계정 (카카오 + 네이버 동시 연결 가능)

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `member_id` | varchar(50) | NOT NULL, FK &rarr; members(id) CASCADE | 회원 ID |
| `provider` | varchar(10) | NOT NULL | `kakao` \| `naver` |
| `sns_id` | varchar(100) | NOT NULL | SNS 고유 ID |
| `connected_at` | timestamptz | DEFAULT NOW() | 연결일시 |
| `profile_name` | varchar(100) | | SNS 프로필 이름 |
| `profile_email` | varchar(100) | | SNS 이메일 |

**UNIQUE**: `(provider, sns_id)`

### 2.3 member_business_info

> 회원 1:1 사업자 정보

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `member_id` | varchar(50) | **PK**, FK &rarr; members(id) CASCADE | 회원 ID |
| `registration_number` | varchar(30) | NOT NULL | 사업자등록번호 |
| `business_name` | varchar(100) | NOT NULL | 상호명 |
| `representative_name` | varchar(50) | NOT NULL | 대표자명 |
| `address` | text | NOT NULL | 사업장 주소 |
| `email` | varchar(100) | | 사업자 이메일 |
| `business_type` | varchar(50) | | 업태 |
| `business_category` | varchar(50) | | 업종 |
| `verified_at` | timestamptz | | 인증일시 |

### 2.4 member_bank_accounts

> 회원 1:1 계좌 정보

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `member_id` | varchar(50) | **PK**, FK &rarr; members(id) CASCADE | 회원 ID |
| `bank_name` | varchar(30) | NOT NULL | 은행명 |
| `account_number` | varchar(50) | NOT NULL | 계좌번호 |
| `account_holder` | varchar(50) | NOT NULL | 예금주 |
| `verified_at` | timestamptz | | 인증일시 |

---

## 3. 발주/수주 (Orders)

### 3.1 orders

> 발주와 수주를 통합 관리하는 핵심 테이블

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | 주문 ID |
| `order_number` | varchar(20) | **UNIQUE** | 발주 번호 (예: #426906) |
| `orderer_id` | varchar(50) | NOT NULL, FK &rarr; members(id) | 발주자 |
| `orderer_name` | varchar(50) | NOT NULL | 발주자 이름 |
| `contractor_id` | varchar(50) | FK &rarr; members(id) | 수주자 |
| `equipment_type` | varchar(20) | NOT NULL | `sky` \| `ladder` |
| `equipment_sub_type` | varchar(20) | | `moving` \| `site` (사다리) |
| `tonnage` | varchar(30) | NOT NULL | 톤수 (예: 5톤) |
| `length` | varchar(30) | | 길이 (스카이, 예: 38M) |
| `work_floors` | varchar(30) | | 작업 층수 (사다리) |
| `equipment_options` | jsonb | DEFAULT `[]` | 장비 옵션 배열 |
| `work_date` | varchar(50) | NOT NULL | 작업일 |
| `work_day` | varchar(20) | | 작업 요일 |
| `arrival_time` | varchar(10) | NOT NULL | 도착 시간 |
| `work_duration` | varchar(30) | NOT NULL | 작업 소요시간 |
| `work_content` | text | | 작업 내용 |
| `location` | text | NOT NULL | 작업 장소 |
| `district` | varchar(50) | | 지역구 |
| `price` | integer | NOT NULL | 금액 (만원 단위) |
| `price_tier` | varchar(20) | NOT NULL | `premium` \| `standard` \| `economy` |
| `payment_type` | varchar(20) | NOT NULL | `작수` \| `현수` \| `직수` \| `싸인` \| `카드` |
| `fee` | integer | | 수수료 (원) |
| `fee_amount` | integer | | 발주 시 설정한 수수료 |
| `contact_phone` | varchar(20) | | 현장담당자 연락처 |
| `orderer_phone` | varchar(20) | | 발주자 연락처 |
| `site_phone` | varchar(20) | | 현장 연락처 |
| `notes` | text | | 전달사항 |
| `dispatch_type` | varchar(20) | NOT NULL | `advance` \| `urgent` \| `same_day` |
| `order_type` | varchar(20) | DEFAULT `normal` | `normal` \| `urgent` \| `designated` |
| `is_designated` | boolean | DEFAULT false | 지정발주 여부 |
| `designated_to` | varchar(50) | | 지정발주 대상자 ID |
| `designated_user` | varchar(50) | | 지정발주 대상자 이름 |
| `group_id` | varchar(50) | | 그룹 발주 ID |
| `group_name` | varchar(100) | | 그룹 발주 그룹명 |
| `is_group_order` | boolean | DEFAULT false | 그룹 발주 여부 |
| `matching_status` | varchar(20) | NOT NULL, DEFAULT `pending` | `pending` \| `matched` \| `completed` \| `working` \| `expired` |
| `status` | varchar(20) | NOT NULL, DEFAULT `pending` | `pending` \| `matched` \| `working` \| `completed` \| `cancelled` \| `partial_cancelled` |
| `cancel_request_status` | varchar(20) | NOT NULL, DEFAULT `none` | `none` \| `requested` \| `approved` \| `rejected` |
| `accept_deadline` | integer | | 수주 마감 시간 (분) |
| `registered_at` | timestamptz | NOT NULL, DEFAULT NOW() | 발주 등록일시 |
| `accepted_at` | timestamptz | | 수주 승인일시 |
| `completed_at` | timestamptz | | 완료일시 |
| `posted_at` | timestamptz | | 게시일시 |

### 3.2 work_days

> 주문 1:N 작업일

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `order_id` | varchar(50) | NOT NULL, FK &rarr; orders(id) CASCADE | 주문 ID |
| `day_number` | integer | NOT NULL | 일차 (1, 2, 3...) |
| `date` | varchar(20) | NOT NULL | 작업 날짜 |
| `work_content` | text | | 작업 내용 |
| `work_record` | text | | 작업 기록 |
| `status` | varchar(20) | NOT NULL, DEFAULT `pending` | `pending` \| `completed` |
| `work_time` | varchar(20) | | 작업 시간 |
| `unit_price` | integer | | 일당 금액 (만원) |
| `night_extension` | integer | | 야간 연장 (만원) |

### 3.3 work_confirmations

> 작업일 1:N 전자작업확인서

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `order_id` | varchar(50) | NOT NULL, FK &rarr; orders(id) CASCADE | 주문 ID |
| `work_day_id` | varchar(50) | NOT NULL, FK &rarr; work_days(id) CASCADE | 작업일 ID |
| `signature_image` | text | NOT NULL | 서명 이미지 (Base64/URL) |
| `company_name` | varchar(100) | NOT NULL | 업체명 |
| `phone` | varchar(20) | NOT NULL | 연락처 |
| `signed_at` | timestamptz | NOT NULL, DEFAULT NOW() | 서명일시 |

### 3.4 activity_logs

> 주문 1:N 활동 로그

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `order_id` | varchar(50) | NOT NULL, FK &rarr; orders(id) CASCADE | 주문 ID |
| `type` | varchar(30) | NOT NULL | 활동 유형 |
| `message` | text | NOT NULL | 메시지 |
| `details` | text | | 상세 내용 |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

### 3.5 work_photos

> 작업일 1:N 작업 사진

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `order_id` | varchar(50) | NOT NULL, FK &rarr; orders(id) CASCADE | 주문 ID |
| `work_day_id` | varchar(50) | NOT NULL, FK &rarr; work_days(id) CASCADE | 작업일 ID |
| `type` | varchar(20) | NOT NULL | `arrival` \| `work` |
| `url` | text | NOT NULL | 사진 URL |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

---

## 4. 캐시 (Cash)

### 4.1 cash_transactions

> 캐시 거래 내역

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `user_id` | varchar(50) | NOT NULL, FK &rarr; members(id) | 회원 ID |
| `date` | timestamptz | NOT NULL, DEFAULT NOW() | 거래일시 |
| `type` | varchar(30) | NOT NULL | 거래 유형 (아래 참조) |
| `amount` | bigint | NOT NULL | 금액 (+입금, -출금) |
| `balance` | bigint | NOT NULL | 거래 후 잔액 |
| `status` | varchar(20) | NOT NULL, DEFAULT `completed` | `pending` \| `completed` \| `cancelled` \| `held` |
| `description` | text | | 거래 설명 |
| `related_order_id` | varchar(50) | | 관련 주문 ID |
| `related_match_id` | varchar(50) | | 관련 매칭 ID |
| `day_index` | integer | | 다일 작업 시 일차 |
| `total_days` | integer | | 전체 작업 일수 |
| `metadata` | jsonb | | 추가 메타데이터 |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

**거래 유형 (type):**

| 값 | 설명 | amount |
|----|------|--------|
| `charge` | 충전 | + |
| `withdraw` | 출금 | - |
| `matching_hold` | 수주 시 수수료 홀드 | - |
| `matching_use` | 수수료 사용 확정 | - |
| `matching_release` | 홀드 해제 | + |
| `matching_refund` | 매칭 취소 전액 환불 | + |
| `partial_refund` | 부분 취소 일부 환불 | + |
| `fee_received` | 발주자 수수료 수령 | + |

### 4.2 held_cash

> 캐시 홀드 내역 (수주홀드 / 발주홀드)

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `user_id` | varchar(50) | NOT NULL, FK &rarr; members(id) | 회원 ID |
| `order_id` | varchar(50) | NOT NULL | 주문 ID |
| `match_id` | varchar(50) | NOT NULL | 매칭 ID |
| `amount` | bigint | NOT NULL | 홀드 총 금액 |
| `per_day_amount` | bigint | NOT NULL | 일당 금액 |
| `total_days` | integer | NOT NULL | 전체 작업 일수 |
| `completed_days` | integer | NOT NULL, DEFAULT 0 | 완료 일수 |
| `status` | varchar(30) | NOT NULL, DEFAULT `held` | `held` \| `partially_released` \| `fully_released` \| `refunded` |
| `hold_type` | varchar(20) | NOT NULL | `contractor` (수주홀드) \| `orderer` (발주홀드) |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |
| `updated_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

---

## 5. 단가표 (Prices)

### 5.1 sky_price_table

> 스카이 장비 단가표 (12건 시드)

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(20) | **PK** | 예: sky-001 |
| `equipment` | varchar(30) | NOT NULL | 장비명 (예: 1톤, 5톤, 굴절3.5톤) |
| `lengths` | jsonb | NOT NULL, DEFAULT `[]` | 붐 길이 배열 (M 단위) |
| `price_basic` | integer | NOT NULL | 기본/1시간 이하 (만원) |
| `price_half_day` | integer | NOT NULL | 반나절/1~4시간 (만원) |
| `price_hour5` | integer | NOT NULL | 5시간 (만원) |
| `price_full_day` | integer | NOT NULL | 하루/5~8시간 (만원) |
| `price_extra_hour` | integer | NOT NULL | 추가 1시간 (만원) |
| `price_monthly` | integer | NOT NULL | 월대 (만원) |
| `grade_thresholds` | jsonb | NOT NULL, DEFAULT `{}` | 등급 기준 금액 (원) |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |
| `updated_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

**grade_thresholds 구조:**
```json
{
  "basic":   { "maxOld": 249999, "maxMid": 299999 },
  "halfDay": { "maxOld": 349999, "maxMid": 399999 },
  "hour5":   { "maxOld": 449999, "maxMid": 499999 },
  "fullDay": { "maxOld": 549999, "maxMid": 599999 }
}
```
- `maxOld` 이하 &rarr; economy (구단가)
- `maxOld` ~ `maxMid` &rarr; standard (중단가)
- `maxMid` 초과 &rarr; premium (신단가)

### 5.2 ladder_price_table

> 사다리 장비 단가표 (17건 시드)

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(20) | **PK** | 예: ldr-001 |
| `floor` | varchar(20) | NOT NULL | 층수 표시 (예: 2~5층, 14층) |
| `floor_min` | integer | NOT NULL | 최소 층수 |
| `floor_max` | integer | NOT NULL | 최대 층수 |
| `height` | integer | NOT NULL | 높이 (M) |
| `onsite_hour1` | integer | NOT NULL | 현장 1시간 (만원) |
| `onsite_hour4` | integer | NOT NULL | 현장 4시간 (만원) |
| `onsite_hour8` | integer | NOT NULL | 현장 8시간 (만원) |
| `onsite_extra_hour` | integer | NOT NULL | 현장 추가 1시간 (만원) |
| `moving_ton1` | integer | NOT NULL | 이삿짐 1톤 (만원) |
| `moving_ton5` | integer | NOT NULL | 이삿짐 5톤 (만원) |
| `moving_ton6` | integer | NOT NULL | 이삿짐 6톤 (만원) |
| `moving_ton7_5` | integer | NOT NULL | 이삿짐 7.5톤 (만원) |
| `moving_ton10` | integer | NOT NULL | 이삿짐 10톤 (만원) |
| `moving_ton12_5` | integer | NOT NULL | 이삿짐 12.5톤 (만원) |
| `moving_ton15` | integer | NOT NULL | 이삿짐 15톤 (만원) |
| `moving_ton17_5` | integer | NOT NULL | 이삿짐 17.5톤 (만원) |
| `moving_ton20` | integer | NOT NULL | 이삿짐 20톤 (만원) |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |
| `updated_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

### 5.3 fee_settings

> 수수료 설정 (10건 시드)

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | 예: fee-001 |
| `key` | varchar(50) | NOT NULL, **UNIQUE** | 설정 키 |
| `value` | numeric | NOT NULL | 설정 값 |
| `description` | text | | 설명 |
| `updated_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

**설정 키 목록:**

| key | value | 설명 |
|-----|-------|------|
| `BASE_RATE` | 0.1 | 기본 수수료율 (10%) |
| `SKY_NEW` | 20000 | 스카이 신단가 추가 수수료 (원) |
| `SKY_MID` | 10000 | 스카이 중단가 추가 수수료 (원) |
| `SKY_OLD` | 0 | 스카이 구단가 추가 수수료 (원) |
| `LADDER_ONSITE` | 5000 | 사다리 현장 추가 수수료 (원) |
| `LADDER_MOVING` | 3000 | 사다리 이삿짐 추가 수수료 (원) |
| `REFUND_RATE_24H` | 1.0 | 24시간 이전 취소 환불률 (100%) |
| `REFUND_RATE_12H` | 0.5 | 12시간 이전 취소 환불률 (50%) |
| `REFUND_RATE_UNDER_12H` | 0.0 | 12시간 이내 취소 환불률 (0%) |
| `MIN_HOLD_AMOUNT` | 10000 | 최소 홀드 금액 (원) |

### 5.4 price_change_logs

> 단가/수수료 변경 이력

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `type` | varchar(10) | NOT NULL | `sky` \| `ladder` \| `fee` |
| `entry_id` | varchar(50) | NOT NULL | 변경된 항목 ID |
| `field` | varchar(50) | NOT NULL | 변경된 필드명 |
| `old_value` | numeric | NOT NULL | 이전 값 |
| `new_value` | numeric | NOT NULL | 새 값 |
| `changed_by` | varchar(50) | NOT NULL, FK &rarr; members(id) | 변경자 |
| `changed_by_name` | varchar(50) | NOT NULL | 변경자 이름 |
| `changed_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

---

## 6. 모임방 (Groups)

### 6.1 groups

> 모임방 기본 정보

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `name` | varchar(50) | NOT NULL | 모임방 이름 |
| `logo_type` | varchar(20) | NOT NULL | `default` \| `text` \| `upload` |
| `logo_value` | varchar(500) | NOT NULL | 로고값 (인덱스/텍스트/URL) |
| `is_public` | boolean | NOT NULL, DEFAULT true | 공개 여부 |
| `equipment` | varchar(20) | NOT NULL | `sky` \| `ladder` \| `both` |
| `is_recruiting` | boolean | NOT NULL, DEFAULT true | 모집 상태 |
| `join_condition` | text | | 가입 조건 |
| `region` | varchar(100) | | 활동 지역 |
| `description` | text | | 소개 |
| `leader_id` | varchar(50) | NOT NULL, FK &rarr; members(id) | 방장 |
| `leader_name` | varchar(50) | NOT NULL | 방장 이름 |
| `member_count` | integer | NOT NULL, DEFAULT 1 | 회원 수 |
| `join_fee` | varchar(30) | | 가입비 |
| `monthly_fee` | varchar(30) | | 월회비 |
| `ranking_criteria` | varchar(20) | DEFAULT `cumulative` | `cumulative` \| `recent90` |
| `use_attendance` | boolean | DEFAULT true | 점호 사용 |
| `use_location` | boolean | DEFAULT true | 위치공유 사용 |
| `attendance_time` | varchar(10) | DEFAULT `08:00` | 점호 마감 시간 |
| `bank_info` | jsonb | | 회비계좌 정보 |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |
| `updated_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

**bank_info 구조:**
```json
{
  "bankName": "국민은행",
  "accountNumber": "123-456-789",
  "accountHolder": "홍길동",
  "feeNotice": "매월 1일 납부",
  "feeAlertDay": 1
}
```

### 6.2 group_members

> 모임방 소속 회원 (M:N 관계)

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `group_id` | varchar(50) | NOT NULL, FK &rarr; groups(id) CASCADE | 모임방 ID |
| `member_id` | varchar(50) | NOT NULL, FK &rarr; members(id) | 회원 ID |
| `nickname` | varchar(50) | NOT NULL | 모임방 닉네임 |
| `name` | varchar(50) | NOT NULL | 실명 |
| `role` | varchar(20) | NOT NULL, DEFAULT `member` | `leader` \| `manager` \| `member` |
| `joined_at` | timestamptz | NOT NULL, DEFAULT NOW() | 가입일시 |
| `is_location_sharing` | boolean | DEFAULT false | 위치 공유 상태 |
| `attendance_status` | varchar(30) | | 점호 상태 |
| `equipment` | varchar(30) | NOT NULL | 장비 유형 |
| `tonnage` | varchar(20) | NOT NULL | 톤수 |
| `garage` | varchar(100) | | 차고지 |
| `phone` | varchar(20) | | 연락처 |
| `account` | varchar(100) | | 계좌 정보 |

**UNIQUE**: `(group_id, member_id)`

### 6.3 group_vehicles

> 모임방 회원 차량

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `group_member_id` | varchar(50) | NOT NULL, FK &rarr; group_members(id) CASCADE | 모임방 회원 ID |
| `tonnage` | varchar(20) | NOT NULL | 톤수 |
| `number` | varchar(30) | NOT NULL | 차량 번호 |
| `is_main` | boolean | NOT NULL, DEFAULT false | 대표 차량 여부 |

### 6.4 group_matching_rules

> 모임방 1:1 매칭 규칙

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `group_id` | varchar(50) | **PK**, FK &rarr; groups(id) CASCADE | 모임방 ID |
| `matching_method` | varchar(20) | DEFAULT `score` | `score` \| `random` \| `designated` |
| `matching_period` | varchar(20) | DEFAULT `1month` | `1month` \| `3month` \| `custom` |
| `custom_period_days` | integer | | 커스텀 기간 (일) |
| `priority_recovery_days` | integer | DEFAULT 3 | 우선복구 일수 |
| `last_month_priority` | varchar(20) | DEFAULT `없음` | 전월우선 설정 |
| `this_month_priority` | varchar(20) | DEFAULT `5일` | 금월우선 설정 |
| `matching_time_normal` | integer | DEFAULT 3 | 일반 매칭시간 (시간) |
| `matching_time_urgent` | integer | DEFAULT 1 | 긴급 매칭시간 (시간) |
| `designated_dispatch` | boolean | DEFAULT true | 지명배차 허용 |
| `middle_price_allowed` | boolean | DEFAULT true | 중단가 허용 |
| `old_price_allowed` | boolean | DEFAULT false | 구단가 허용 |
| `multi_vehicle_limit` | integer | DEFAULT 3 | 복수차량 제한 |
| `multi_vehicle_scoring` | varchar(20) | DEFAULT `shared` | `shared` \| `separate` |
| `use_cash_point` | boolean | DEFAULT true | 캐시포인트 사용 |
| `event_alert` | boolean | DEFAULT true | 이벤트알림 |
| `extension_fee` | boolean | DEFAULT true | 연장비 사용 |
| `order_score_table` | jsonb | | 발주획득점수 도표 |
| `accept_deduction_table` | jsonb | | 수주차감점수 도표 |
| `fee_table` | jsonb | | 수주수수료 도표 |

### 6.5 group_announcements

> 모임방 공지사항

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `group_id` | varchar(50) | NOT NULL, FK &rarr; groups(id) CASCADE | 모임방 ID |
| `author_id` | varchar(50) | NOT NULL, FK &rarr; members(id) | 작성자 |
| `author_name` | varchar(50) | NOT NULL | 작성자 이름 |
| `title` | varchar(200) | NOT NULL | 제목 |
| `content` | text | | 내용 |
| `is_pinned` | boolean | DEFAULT false | 상단 고정 |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |
| `updated_at` | timestamptz | | |

### 6.6 group_join_requests

> 모임방 가입 신청

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `group_id` | varchar(50) | NOT NULL, FK &rarr; groups(id) CASCADE | 모임방 ID |
| `applicant_id` | varchar(50) | NOT NULL, FK &rarr; members(id) | 신청자 |
| `applicant_name` | varchar(50) | NOT NULL | 신청자 이름 |
| `applicant_phone` | varchar(20) | NOT NULL | 신청자 전화번호 |
| `equipment` | varchar(30) | NOT NULL | 장비 유형 |
| `tonnage` | varchar(20) | NOT NULL | 톤수 |
| `vehicles` | jsonb | | 차량 목록 |
| `message` | text | | 가입 메시지 |
| `status` | varchar(20) | NOT NULL, DEFAULT `pending` | `pending` \| `approved` \| `rejected` |
| `processed_by` | varchar(50) | | 처리자 ID |
| `processed_at` | timestamptz | | 처리일시 |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

---

## 7. 알림/점수 (Notifications & Scores)

### 7.1 notifications

> 회원 알림

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `recipient_id` | varchar(50) | NOT NULL, FK &rarr; members(id) | 수신자 |
| `type` | varchar(40) | NOT NULL | 알림 유형 (아래 참조) |
| `title` | varchar(200) | NOT NULL | 제목 |
| `message` | text | NOT NULL | 메시지 |
| `details` | text | | 상세 내용 |
| `order_id` | varchar(50) | | 관련 주문 ID |
| `time` | timestamptz | NOT NULL, DEFAULT NOW() | 알림 시간 |
| `is_read` | boolean | NOT NULL, DEFAULT false | 읽음 여부 |
| `priority` | varchar(10) | DEFAULT `normal` | `low` \| `normal` \| `high` \| `urgent` |
| `channels` | jsonb | DEFAULT `["in_app"]` | 발송 채널 |
| `actions` | jsonb | | 액션 버튼 |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |
| `read_at` | timestamptz | | 읽은 시각 |

**알림 유형 (type):**

| type | 수신자 | 설명 |
|------|--------|------|
| `cancel_request` | 발주자 | 수주자 취소 요청 |
| `cancel_approved` | 수주자 | 취소 승인 |
| `cancel_rejected` | 수주자 | 취소 거절 |
| `direct_cancel` | 발주자 | 수주자 직접 취소 |
| `arrival_photo` | 발주자 | 현장도착 사진 |
| `work_photo` | 발주자 | 작업 사진 |
| `work_complete` | 발주자 | 작업 완료 |
| `work_confirmation_request` | 발주자 | 작업확인서 서명 요청 |
| `work_confirmation_signed` | 수주자 | 작업확인서 서명 완료 |
| `designated_order` | 지정 대상 | 지정발주 알림 |
| `matching_completed` | 발주자 | 매칭 완료 |
| `matching_accepted` | 수주자 | 수주 승인 |
| `work_edited` | 발주자 | 작업 내용 수정 |

### 7.2 member_score_records

> 회원 점수 기록 (전역/모임방별)

| 컬럼 | 타입 | 제약조건 | 설명 |
|------|------|----------|------|
| `id` | varchar(50) | **PK** | |
| `member_id` | varchar(50) | NOT NULL, FK &rarr; members(id) | 회원 ID |
| `nickname` | varchar(50) | NOT NULL | 닉네임 |
| `name` | varchar(50) | NOT NULL | 실명 |
| `scope` | varchar(50) | NOT NULL | `global` 또는 group ID |
| `month` | varchar(10) | NOT NULL | 집계월 (YYYY-MM) |
| `joined_at` | timestamptz | NOT NULL | 가입일시 (동점 시 선착순) |
| `join_score` | integer | DEFAULT 20 | 가입 점수 |
| `order_count` | integer | DEFAULT 0 | 발주 건수 |
| `receive_count` | integer | DEFAULT 0 | 수주 건수 |
| `order_score` | integer | DEFAULT 0 | 발주 점수 |
| `receive_score` | integer | DEFAULT 0 | 수주 점수 |
| `activity_score` | integer | DEFAULT 0 | 활동 점수 |
| `adjustment_score` | integer | DEFAULT 0 | 조정 점수 |
| `created_at` | timestamptz | NOT NULL, DEFAULT NOW() | |

**UNIQUE**: `(member_id, scope, month)`

**총 점수 계산:**
```
total = join_score + order_score + receive_score + activity_score + adjustment_score
```

---

## 8. 인덱스 목록

| 테이블 | 인덱스 | 유형 |
|--------|--------|------|
| `members` | `kakao_id` | UNIQUE (WHERE NOT NULL) |
| `members` | `naver_id` | UNIQUE (WHERE NOT NULL) |
| `members` | `role` | INDEX |
| `member_sns_accounts` | `(provider, sns_id)` | UNIQUE |
| `member_sns_accounts` | `member_id` | INDEX |
| `orders` | `orderer_id` | INDEX |
| `orders` | `contractor_id` | INDEX |
| `orders` | `matching_status` | INDEX |
| `orders` | `status` | INDEX |
| `orders` | `work_date` | INDEX |
| `orders` | `group_id` | INDEX |
| `work_days` | `order_id` | INDEX |
| `work_confirmations` | `order_id` | INDEX |
| `work_confirmations` | `work_day_id` | INDEX |
| `activity_logs` | `order_id` | INDEX |
| `work_photos` | `order_id` | INDEX |
| `work_photos` | `work_day_id` | INDEX |
| `cash_transactions` | `(user_id, date)` | INDEX |
| `cash_transactions` | `type` | INDEX |
| `cash_transactions` | `related_order_id` | INDEX |
| `held_cash` | `(user_id, status, hold_type)` | INDEX |
| `held_cash` | `order_id` | INDEX |
| `held_cash` | `hold_type` | INDEX |
| `price_change_logs` | `type` | INDEX |
| `price_change_logs` | `entry_id` | INDEX |
| `groups` | `(is_public, is_recruiting)` | INDEX |
| `groups` | `leader_id` | INDEX |
| `group_members` | `(group_id, member_id)` | UNIQUE |
| `group_members` | `member_id` | INDEX |
| `group_members` | `(group_id, role)` | INDEX |
| `group_members` | `(group_id, equipment, tonnage)` | INDEX |
| `group_vehicles` | `group_member_id` | INDEX |
| `group_announcements` | `(group_id, is_pinned, created_at)` | INDEX |
| `group_join_requests` | `(group_id, status)` | INDEX |
| `notifications` | `(recipient_id, is_read)` | INDEX |
| `notifications` | `order_id` | INDEX |
| `member_score_records` | `(member_id, scope, month)` | UNIQUE |
| `member_score_records` | `(scope, month)` | INDEX |

---

## 9. 시드 데이터

### 9.1 스카이 단가표 (12건)

| id | equipment | lengths (M) | basic | halfDay | hour5 | fullDay | extra | monthly |
|----|-----------|-------------|-------|---------|-------|---------|-------|---------|
| sky-001 | 1톤 | 16,18,20,21 | 30 | 40 | 50 | 60 | 10 | 1200 |
| sky-002 | 2.5톤 | 22,24,25 | 30 | 40 | 50 | 60 | 10 | 1200 |
| sky-003 | 3.5톤 | 26,28,30,32,34 | 30 | 40 | 50 | 60 | 10 | 1200 |
| sky-004 | 5톤 | 38,40,45 | 40 | 50 | 60 | 70 | 10 | 1400 |
| sky-005 | 5톤 | 50,54 | 50 | 70 | 100 | 100 | 15 | 1700 |
| sky-006 | 18톤 | 58,60 | 90 | 90 | 120 | 120 | 20 | 2000 |
| sky-007 | 18톤 | 65,70 | 120 | 120 | 150 | 150 | 25 | 2200 |
| sky-008 | 19톤 | 75 | 130 | 130 | 180 | 180 | 25 | 2800 |
| sky-009 | 굴절3.5톤 | 28 | 70 | 70 | 90 | 90 | 20 | 1800 |
| sky-010 | 굴절5톤 | 40,45 | 100 | 100 | 120 | 120 | 30 | 2400 |
| sky-011 | 굴절60M | 60 | 250 | 250 | 250 | 250 | 40 | 4000 |
| sky-012 | 굴절70M | 70 | 350 | 350 | 350 | 350 | 50 | 5000 |

> 모든 가격 단위: 만원

### 9.2 사다리 단가표 (17건)

| id | floor | height(M) | 현장1h | 현장4h | 현장8h | 추가1h | 이삿짐1톤 | ... | 이삿짐20톤 |
|----|-------|-----------|--------|--------|--------|--------|-----------|-----|------------|
| ldr-001 | 2~5층 | 13 | 12 | 35 | 55 | 8 | 12 | ... | 36 |
| ldr-002 | 6~7층 | 18 | 13 | 35 | 55 | 8 | 13 | ... | 37 |
| ldr-003 | 8~9층 | 23 | 14 | 40 | 60 | 9 | 14 | ... | 38 |
| ... | ... | ... | ... | ... | ... | ... | ... | ... | ... |
| ldr-017 | 25층 | 65 | 45 | 80 | 110 | 16 | 41 | ... | 68 |

> 모든 가격 단위: 만원 | 전체 데이터는 `lib/db/seed.ts` 참조

### 9.3 수수료 설정 (10건)

| key | value | 설명 |
|-----|-------|------|
| BASE_RATE | 0.1 | 기본 수수료율 10% |
| SKY_NEW | 20,000 | 스카이 신단가 추가 (원) |
| SKY_MID | 10,000 | 스카이 중단가 추가 (원) |
| SKY_OLD | 0 | 스카이 구단가 추가 (원) |
| LADDER_ONSITE | 5,000 | 사다리 현장 추가 (원) |
| LADDER_MOVING | 3,000 | 사다리 이삿짐 추가 (원) |
| REFUND_RATE_24H | 1.0 | 24h 이전 취소 100% 환불 |
| REFUND_RATE_12H | 0.5 | 12h 이전 취소 50% 환불 |
| REFUND_RATE_UNDER_12H | 0.0 | 12h 이내 취소 0% 환불 |
| MIN_HOLD_AMOUNT | 10,000 | 최소 홀드 금액 (원) |
