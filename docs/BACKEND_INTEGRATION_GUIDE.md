# 백엔드 연동 가이드

## 현재 프로토타입 구조 및 실서비스 전환 개요

### 현재 상태

현재 프로젝트는 **DB 연동 없이 브라우저 localStorage 기반 프론트엔드 프로토타입**입니다.
모든 데이터(모임방, 차량, 발주, 캐시, 인증 등)는 Zustand `persist` 미들웨어를 통해 localStorage에 저장됩니다.

| Store 파일 | localStorage 키 | 저장 데이터 |
|------------|-----------------|------------|
| `lib/group-store.ts` | `group-store` | 모임방, 가입 요청, 공지사항, 회원(sky/ladder), 위치, 점수조정 |
| `lib/vehicle-store.ts` | `vehicle-store` | 차량 정보, 사진(base64) |
| `lib/order-store.ts` | `order-store` | 발주/수주, 작업일지, 사진 |
| `lib/cash-store.ts` | `cash-store` | 캐시 충전/차감 내역 |
| `lib/auth-store.ts` | `auth-store` | 로그인 유저 정보 |
| `lib/member-store.ts` | `member-store` | 회원 목록 |
| `lib/price-store.ts` | `price-store` | 단가표 |

### localStorage -> DB 교체만으로 해결되는 것

- 데이터 영구 저장
- 기기 간 데이터 동기화

### 추가로 반드시 필요한 작업

| 영역 | 현재 상태 | 실서비스 필요 작업 |
|------|----------|------------------|
| **인증** | 가짜 로그인 (localStorage 저장) | 실제 인증 시스템 (Supabase Auth, OAuth 등) |
| **API 서버** | 없음 (클라이언트에서 직접 store 조작) | 서버 API (Route Handler / Server Action) |
| **다중 사용자** | 내 브라우저 데이터만 존재 | 모든 유저 데이터가 DB에 공존, 권한 분리 |
| **사진 저장** | base64로 localStorage에 저장 | 파일 스토리지 (Vercel Blob, AWS S3 등) |
| **보안** | 없음 | RLS, 입력 검증, SQL Injection 방어 |
| **알림** | 클라이언트 mock 데이터 | 실제 푸시 알림 (FCM, APNs 등) |
| **결제/캐시** | 가짜 포인트 시스템 | 실제 결제 연동 (토스페이먼츠, 카카오페이 등) |

### 프론트엔드 코드 재사용 전략

현재 코드의 **UI/UX, 화면 흐름, 비즈니스 로직 구조**는 그대로 활용 가능합니다.

Zustand store의 함수 시그니처(예: `addGroup()`, `createOrder()`, `registerOrder()` 등)를 그대로 유지하면서
내부 구현만 API 호출로 교체하면 프론트엔드 코드 대부분을 재사용할 수 있습니다.

**교체 예시:**
```typescript
// 현재 (localStorage)
addGroup: (group) => {
  set((state) => ({ groups: [...state.groups, group] }))
}

// 실서비스 (API 연동)
addGroup: async (group) => {
  const res = await fetch('/api/groups', {
    method: 'POST',
    body: JSON.stringify(group),
  })
  const saved = await res.json()
  set((state) => ({ groups: [...state.groups, saved] }))
}
```

### 권장 전환 순서

1. DB 연동 (Supabase / Neon 등) + 테이블 생성
2. 인증 시스템 구축
3. 핵심 API 구현 (모임방, 차량, 발주)
4. 파일 스토리지 연동 (사진 업로드)
5. 결제 시스템 연동
6. 푸시 알림 구현

---

## 목차
1. [발주건 고유 ID (orderId) 아키텍처](#발주건-고유-id-orderid-아키텍처)
2. [모듈 구조](#모듈-구조)
3. [기능 그룹별 연동 가이드](#기능-그룹별-연동-가이드)
4. [API 엔드포인트 명세](#api-엔드포인트-명세)
5. [연동 우선순위](#연동-우선순위)

---

## 발주건 고유 ID (orderId) 아키텍처

### 핵심 원칙

**하나의 발주건은 생성부터 완료까지 단 하나의 `orderId`로 전체 라이프사이클이 추적됩니다.**

현재 프론트엔드 생성 규칙:
```typescript
const orderId = `order-${Date.now()}`  // 예: "order-1738900000000"
```

백엔드 연동 시 서버에서 UUID 또는 시퀀스 기반 ID를 생성하여 반환하도록 변경해야 합니다.

### orderId 라이프사이클

| 단계 | 이벤트 | orderId 사용 | Store 메서드 |
|------|--------|-------------|-------------|
| 생성 | 발주 등록 | `RegisteredOrder.id = orderId` | `registerOrder()` → orderId 반환 |
| 매칭 | 수주자가 수주 | `MyOrder.id = orderId` (동일) | `approveMatching(orderId)` |
| 결제 | 수수료 차감 | `cash_holds.orderId` | `holdCash(fee, orderId, ...)` |
| 수정 | 작업일정 수정 | orderId로 조회/업데이트 | `updateWorkDays(orderId, ...)` |
| 추가 결제 | 수수료 증가 | orderId로 차감 기록 | `withdrawPoints(diff, ...)` |
| 환불 | 수수료 감소 | orderId로 환불 기록 | `chargePoints(diff, ...)` |
| 사진 | 현장/작업 사진 | `savedPhotos[orderId][dayId]` | `savePhotos(orderId, ...)` |
| 확인서 | 작업확인서 | orderId+dayId | `updateWorkDayConfirmation(orderId, ...)` |
| 완료 | 전체 작업 완료 | orderId로 완료 처리 | `completeOrder(orderId)` |
| 로그 | 활동 이력 | orderId로 전체 추적 | `addActivityLog(orderId, ...)` |
| 알림 | 모든 알림 | `Notification.orderId` | `addNotification({orderId, ...})` |
| 취소 | 취소 처리 | orderId로 취소 | `directCancel(orderId)` |

### orderId 기반 DB 관계도

```
orders (id = orderId) ─────┬──> work_days (order_id)
                           ├──> work_photos (order_id, work_day_id)
                           ├──> work_confirmations (order_id, work_day_id)
                           ├──> activity_logs (order_id)
                           ├──> notifications (order_id)
                           ├──> cash_holds (order_id)
                           └──> fee_transactions (order_id)
```

### 중요: RegisteredOrder와 MyOrder의 관계

- `RegisteredOrder.id` = orderId (발주 등록 시 생성)
- `MyOrder.id` = orderId (매칭 시 동일 ID 사용)
- 하나의 orderId가 두 store 배열에 동시에 존재 가능
  - `registeredOrders[]` - 발주자 관점 (matchingStatus 관리)
  - `myOrders[]` - 수주자 관점 (작업 상태 관리)
- 백엔드에서는 `orders` 테이블 하나로 통합, `contractor_id` 유무로 매칭 상태 구분

상세 프로세스는 [ORDER_FLOW.md](./ORDER_FLOW.md) 참조.

---

## 모듈 구조

```
lib/
├── types/                    # 타입 정의
│   ├── user.ts              # 사용자/인증 타입
│   ├── cash.ts              # 캐시/결제 타입
│   ├── notification.ts      # 알림 타입
│   ├── order.ts             # 발주 타입
│   └── index.ts             # 타입 re-export
│
├── services/                 # 비즈니스 로직
│   ├── auth-service.ts      # 인증 서비스
│   ├── user-service.ts      # 사용자 서비스
│   ├── cash-service.ts      # 캐시 서비스
│   ├── work-service.ts      # 작업 서비스
│   ├── price-service.ts     # 단가표 서비스
│   ├── notification-service.ts # 알림 서비스
│   ├── validation-service.ts   # 검증 서비스
│   └── index.ts             # 서비스 re-export
│
├── policies/                 # 정책 관리
│   └── matching-policy.ts   # 수수료/환불 정책
│
├── member-store.ts          # 회원 데이터베이스 (중앙 회원 관리)
├── auth-store.ts            # 인증 상태 (member-store와 연동)
├── cash-store.ts            # 캐시 상태
├── order-store.ts           # 발주 상태
└── price-store.ts           # 단가표 데이터베이스 (스카이/사다리 단가, 수수료)
```

---

## 기능 그룹별 연동 가이드

### 1. 인증 (Authentication) - SNS + 전화번호 기반 회원 통합

> **핵심 원칙**: 전화번호가 회원 통합 키. 같은 전화번�� = 같은 회원.

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| SNS OAuth 로그인 | AuthStore | `loginWithSns()` | `POST /api/auth/kakao` \| `POST /api/auth/naver` |
| SNS ID로 회원 조회 | MemberStore | `getMemberBySnsId()` | `GET /api/members?snsId=:id&provider=:p` |
| SMS 인증번호 발송 | AuthService | `sendVerificationSms()` | `POST /api/auth/sms/send` |
| SMS 인증번호 확인 | AuthService | `verifySmscode()` | `POST /api/auth/sms/verify` |
| 전화번호로 회원 조회 | MemberStore | `getMemberByPhone()` | `GET /api/members?phone=:phone` |
| SNS 계정 연결 | MemberStore | `addSnsAccount()` | `POST /api/members/:id/sns-accounts` |
| 신규 회원 생성 | MemberStore | `createMemberFromSns()` | `POST /api/auth/register` |
| 전화번호 인증 완료 | AuthStore | `completePhoneVerification()` | `POST /api/auth/complete-verification` |
| 로그아웃 | AuthStore | `logout()` | `POST /api/auth/logout` |
| 토큰 갱신 | AuthService | `refreshToken()` | `POST /api/auth/refresh` |
| 세션 검증 | AuthService | `validateSession()` | `GET /api/auth/session` |

**연동 파일**: `lib/services/auth-service.ts`, `lib/auth-store.ts`

**로그인 플로우 (2단계):**

```typescript
// === 1단계: SNS OAuth ===
const result = await useAuthStore.getState().loginWithSns("naver")

if (result === "logged_in") {
  // SNS ID가 이미 연결된 회원 → 바로 로그인 완료
  console.log("로그인 성공:", useAuthStore.getState().user)
} 

if (result === "need_phone_verify") {
  // SNS ID 미등록 → 전화번호 인증 필요
  // pendingSnsAuth에 SNS 프로필 정보 임시 저장
  const pending = useAuthStore.getState().pendingSnsAuth
  // pending: { provider: "naver", snsId: "naver_xxx", snsName: "...", ... }
  
  // === 2단계: 전화번호 인증 ===
  // SMS 인증번호 발송 → 사용자 인증번호 입력 → 확인
  
  const linkResult = useAuthStore.getState().completePhoneVerification("010-8672-0344")
  
  if (linkResult === "linked") {
    // 기존 회원에 SNS 계정 연결 완료 → 동일 회원으로 로그인
    console.log("기존 회원에 네이버 계정 연결:", useAuthStore.getState().user)
  }
  if (linkResult === "created") {
    // 신규 회원 생성 완료 → 새 회원으로 로그인
    console.log("신규 회원 생성:", useAuthStore.getState().user)
  }
}
```

**SNS 계정 연결 API:**

```typescript
// POST /api/members/:id/sns-accounts
{
  "provider": "naver",
  "snsId": "naver_a8f3k2m1",
  "profileName": "네이버사용자",
  "profileEmail": "user@naver.com"
}
// 응답: { success: true, member: { ...updatedMember } }
```

**SMS 인증 API:**

```typescript
// POST /api/auth/sms/send
{ "phone": "010-8672-0344" }
// 응답: { success: true, expiresIn: 180 }  // 3분 유효

// POST /api/auth/sms/verify
{ "phone": "010-8672-0344", "code": "123456" }
// 응답: { success: true, verified: true }
```

---

### 1-1. 회원 데이터베이스 (Member Database)

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 회원 조회 (ID) | MemberStore | `getMemberById()` | `GET /api/members/:id` |
| 회원 조회 (전화번호) | MemberStore | `getMemberByPhone()` | `GET /api/members?phone=:phone` |
| 회원 조회 (카카오ID) | MemberStore | `getMemberByKakaoId()` | `GET /api/members?kakaoId=:kakaoId` |
| 회원 조회 (네이버ID) | MemberStore | `getMemberByNaverId()` | `GET /api/members?naverId=:naverId` |
| 회원 조회 (SNS ID) | MemberStore | `getMemberBySnsId()` | `GET /api/members?snsId=:id&provider=:p` |
| SNS 계정 연결 | MemberStore | `addSnsAccount()` | `POST /api/members/:id/sns-accounts` |
| 신규 회원 생성 | MemberStore | `createMemberFromSns()` | `POST /api/members` |
| 전체 회원 조회 | MemberStore | `members` | `GET /api/members` |
| 회원 검색 | MemberStore | `searchMembers()` | `GET /api/members/search?q=:query` |
| 회원 정보 수정 | MemberStore | `updateMember()` | `PATCH /api/members/:id` |
| 정회원 목록 | MemberStore | `getPremiumMembers()` | `GET /api/members/premium` |

**연동 파일**: `lib/member-store.ts`

**Store 연결**: `lib/auth-store.ts` (로그인 시 회원 정보 동기화)

```typescript
// 연동 예시 - SNS 로그인 시 회원 조회 (2단계)
// 1단계: SNS ID로 직접 조회
const member = useMemberStore.getState().getMemberBySnsId("naver", naverId)
if (member) {
  // 이미 연결된 회원 → 바로 로그인
  useAuthStore.getState().loginAsMember(member.id)
} else {
  // 2단계: 전화번호 인증 후 회원 조회/생성
  const existingByPhone = useMemberStore.getState().getMemberByPhone(phone)
  if (existingByPhone) {
    // 기존 회원에 SNS 연결
    useMemberStore.getState().addSnsAccount(existingByPhone.id, "naver", naverId)
  } else {
    // 신규 회원 생성
    useMemberStore.getState().createMemberFromSns({ provider: "naver", snsId: naverId, name, phone })
  }
}
```

#### 회원 데이터 구조

```typescript
interface Member {
  id: string                    // 내부 시스템 ID (user-001 등)
  memberId: string              // 장비고 고유 회원 ID (아래 생성 규칙 참조)
  kakaoId: string               // 카카오 인증 고유 ID (연결 시 저장, 미연결 시 빈문자열)
  naverId?: string              // 네이버 인증 고유 ID (연결 시 저장)
  snsAccounts: SnsAccount[]     // 연결된 모든 SNS 계정 목록
  name: string                  // 이름
  phone: string                 // 전화번호 ★ 회원 통합 키
  email: string                 // 이메일
  provider: "kakao" | "naver"   // 최초 가입 SNS 제공자
  profileImage?: string         // 프로필 이미지
  createdAt: string             // 가입일
  lastLoginAt: string           // 마지막 로그인
  
  // 정회원 관련
  isPremiumMember: boolean      // 정회원 여부
  premiumStartDate: string | null
  premiumEndDate: string | null
  premiumPlan: "monthly" | "yearly" | "admin" | null
  
  // 사업자/계좌 정보
  businessRegistration?: {...}
  bankAccount?: {...}
  
  // 회원 상태
  status: "active" | "suspended" | "withdrawn"
  role: "user" | "subadmin" | "admin"  // subadmin = 서브관리자
  
  // 관리자 지정 정보 (서브관리자인 경우)
  appointedBy?: string          // 지정한 관리자 ID
  appointedByName?: string      // 지정한 관리자 이름
  appointedAt?: string          // 지정 일시
}

interface SnsAccount {
  provider: "kakao" | "naver"   // SNS 제공자
  snsId: string                 // SNS 고유 ID (예: kakao_3847261590, naver_a8f3k2m1)
  connectedAt: string           // 연결 일시 (ISO 8601)
  profileName?: string          // SNS 프로필 이름
  profileEmail?: string         // SNS 프로필 이메일
}
```

#### 장비고 회원 ID 생성 규칙

```typescript
// 형식: 랜덤알파벳2 + 가입년월일(YYYYMMDD) + 시분초(HHMMSS) + 랜덤숫자6
// 예: AB20260205143025123456, PK20240615090000000001

function generateJangbigoMemberId(createdAt: Date): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  const randomAlpha = chars[Math.floor(Math.random() * 26)] + 
                      chars[Math.floor(Math.random() * 26)]
  
  const year = createdAt.getFullYear()
  const month = String(createdAt.getMonth() + 1).padStart(2, "0")
  const day = String(createdAt.getDate()).padStart(2, "0")
  const dateStr = `${year}${month}${day}`  // YYYYMMDD
  
  const hours = String(createdAt.getHours()).padStart(2, "0")
  const minutes = String(createdAt.getMinutes()).padStart(2, "0")
  const seconds = String(createdAt.getSeconds()).padStart(2, "0")
  const timeStr = `${hours}${minutes}${seconds}`  // HHMMSS
  
  const randomNum = String(Math.floor(Math.random() * 1000000)).padStart(6, "0")
  
  return `${randomAlpha}${dateStr}${timeStr}${randomNum}`
}
```

**회원 ID 조회 API**:
- 내부 ID로 조회: `GET /api/members/:id`
- 장비고 ID로 조회: `GET /api/members/mid/:memberId`
- 카카오 ID로 조회: `GET /api/members?kakaoId=:kakaoId`
- 네이버 ID로 조회: `GET /api/members?naverId=:naverId`
- SNS ID로 조회: `GET /api/members?snsId=:snsId&provider=:provider`
- **전화번호로 조회**: `GET /api/members?phone=:phone` (회원 통합 키)

#### 관리자 전화번호 관리

가입 시 아래 전화번호로 가입하면 자동으로 `admin` 권한이 부여됩니다:

```typescript
// lib/member-store.ts
const ADMIN_PHONE_NUMBERS: string[] = [
  "010-8672-0344",  // 박기성 (대표 관리자)
  // 추가 관리자 번호는 여기에 등록
]

// 관리자 전화번호 확인 함수
export const isAdminPhoneNumber = (phone: string): boolean => {
  const normalizedPhone = phone.replace(/[^0-9]/g, "")
  return ADMIN_PHONE_NUMBERS.some(adminPhone => 
    adminPhone.replace(/[^0-9]/g, "") === normalizedPhone
  )
}
```

**API 엔드포인트**:
- `GET /api/members/check-admin-phone?phone=:phone` - 관리자 전화번호 확인
- `GET /api/members/admins` - 관리자 목록 조회 (admin + subadmin)
- `PUT /api/members/:id/role` - 회원 역할 변경 (관리자 전용)
- `GET /api/members/role-logs` - 역할 변경 로그 조회

---

### 1-2. 정회원 관리 (Premium Membership)

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 정회원 상태 설정 | MemberStore | `setPremiumStatus()` | `PUT /api/members/:id/premium` |
| 정회원 신청 생성 | MemberStore | `addPaymentRequest()` | `POST /api/membership/requests` |
| 대기 중인 신청 조회 | MemberStore | `getPendingRequests()` | `GET /api/membership/requests?status=pending` |
| 정회원 신청 승인 | MemberStore | `approvePaymentRequest()` | `POST /api/membership/requests/:id/approve` |
| 정회원 신청 거절 | MemberStore | `rejectPaymentRequest()` | `POST /api/membership/requests/:id/reject` |
| 결제 로그 조회 | MemberStore | `getPaymentLogsByMember()` | `GET /api/membership/logs/:memberId` |

**연동 파일**: `lib/member-store.ts`

**관리자 화면**: `components/profile/profile-tab.tsx` (관리자 전용 > 정회원 관리)

```typescript
// 정회원 수동 설정 (관리자)
useMemberStore.getState().setPremiumStatus(memberId, {
  isPremium: true,
  startDate: '2026-02-05',
  endDate: '2027-02-04',
  plan: 'admin'  // 관리자 수동 설정
})

// 정회원 신청 승인
useMemberStore.getState().approvePaymentRequest(requestId, adminId)
```

---

### 2. 사용자 관리 (User Management)

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 프로필 조회 | UserService | `UserApi.getProfile()` | `GET /api/users/me` |
| 프로필 수정 | UserService | `UserApi.updateProfile()` | `PUT /api/users/me` |
| 장비 목록 조회 | UserService | `UserApi.getEquipments()` | `GET /api/users/me/equipments` |
| 장비 추가 | UserService | `UserApi.addEquipment()` | `POST /api/users/me/equipments` |
| 장비 수정 | UserService | `UserApi.updateEquipment()` | `PUT /api/users/me/equipments/:id` |
| 장비 삭제 | UserService | `UserApi.deleteEquipment()` | `DELETE /api/users/me/equipments/:id` |
| 대표 장비 설정 | UserService | `UserApi.setPrimaryEquipment()` | `PUT /api/users/me/equipments/:id/primary` |
| 사업자 정보 조회 | UserService | `UserApi.getBusinessInfo()` | `GET /api/users/me/business` |
| 사업자 정보 수정 | UserService | `UserApi.updateBusinessInfo()` | `PUT /api/users/me/business` |

**연동 파일**: `lib/services/user-service.ts`

**Store 연결**: `lib/auth-store.ts` (user 정보 포함)

---

### 3. 캐시/결제 (Cash/Payment)

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 잔액 조회 | CashService | `CashApi.getBalance()` | `GET /api/cash/balance` |
| 충전 요청 | CashService | `CashApi.requestCharge()` | `POST /api/cash/charge` |
| 출금 요청 | CashService | `CashApi.requestWithdraw()` | `POST /api/cash/withdraw` |
| 거래내역 조회 | CashService | `CashApi.getTransactions()` | `GET /api/cash/transactions` |
| 홀드 생성 | CashService | `CashApi.createHold()` | `POST /api/cash/holds` |
| 홀드 해제 | CashService | `CashApi.releaseHold()` | `DELETE /api/cash/holds/:id` |
| 홀드 → 확정 | CashService | `CashApi.confirmHold()` | `POST /api/cash/holds/:id/confirm` |
| 발주홀드 생성 | CashStore | `addOrdererHold()` | `POST /api/cash/holds/orderer` |
| 발주홀드 해제 (수수료 수령) | CashStore | `releaseOrdererHold()` | `POST /api/cash/holds/orderer/:id/release` |
| 환불 처리 | CashService | `CashApi.processRefund()` | `POST /api/cash/refund` |

**연동 파일**: `lib/services/cash-service.ts`

**Store 연결**: `lib/cash-store.ts`

**정책 연결**: `lib/policies/matching-policy.ts` (수수료율, 환불율)

---

### 4. 발주 관리 (Order Management)

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 전체 발주 조회 | OrderStore | `fetchOrders()` | `GET /api/orders` |
| 발주 상세 조회 | OrderStore | `getOrderById()` | `GET /api/orders/:id` |
| 발주 등록 | OrderStore | `registerOrder()` | `POST /api/orders` |
| 발주 수정 | OrderStore | `updateOrder()` | `PUT /api/orders/:id` |
| 발주 취소 | OrderStore | `cancelOrder()` | `DELETE /api/orders/:id` |
| 매칭 신청 | OrderStore | `requestMatching()` | `POST /api/orders/:id/match` |
| 매칭 승인 | OrderStore | `approveMatching()` | `POST /api/orders/:id/match/approve` |
| 매칭 거부 | OrderStore | `rejectMatching()` | `POST /api/orders/:id/match/reject` |
| 내 발주 목록 | OrderStore | `getMyRegisteredOrders()` | `GET /api/orders/my/registered` |
| 내 수주 목록 | OrderStore | `getMyOrders()` | `GET /api/orders/my/contracted` |

**연동 파일**: `lib/order-store.ts`, `lib/services/order-service.ts`

**정책 연결**: `lib/policies/matching-policy.ts` (취소 수수료, 환불 정책)

---

### 5. 작업 관리 (Work Management)

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 작업일정 조회 | WorkService | `WorkApi.getWorkDays()` | `GET /api/orders/:id/workdays` |
| 작업일정 추가 | WorkService | `WorkApi.addWorkDay()` | `POST /api/orders/:id/workdays` |
| 작업일정 수정 | WorkService | `WorkApi.updateWorkDay()` | `PUT /api/orders/:id/workdays/:dayId` |
| 작업일정 삭제 | WorkService | `WorkApi.deleteWorkDay()` | `DELETE /api/orders/:id/workdays/:dayId` |
| 작업 완료 처리 | WorkService | `WorkApi.completeWorkDay()` | `POST /api/orders/:id/workdays/:dayId/complete` |
| 현장도착 사진 등록 | WorkService | `WorkApi.uploadArrivalPhotos()` | `POST /api/orders/:id/workdays/:dayId/arrival-photos` |
| 작업사진 등록 | WorkService | `WorkApi.uploadWorkPhotos()` | `POST /api/orders/:id/workdays/:dayId/work-photos` |
| 사진 조회 | WorkService | `WorkApi.getPhotos()` | `GET /api/orders/:id/workdays/:dayId/photos` |
| 작업확인서 생성 | WorkService | `WorkApi.createConfirmation()` | `POST /api/orders/:id/workdays/:dayId/confirmation` |
| 작업확인서 서명 | WorkService | `WorkApi.signConfirmation()` | `POST /api/orders/:id/confirmations/:confId/sign` |
| 활동로그 조회 | WorkService | `WorkApi.getActivityLogs()` | `GET /api/orders/:id/activity-logs` |

**연동 파일**: `lib/services/work-service.ts`

**파일 업로드**: Vercel Blob 또는 S3 연동 필요

---

### 5-1. 작업일정 수정 - 수수료 변동 처리

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 수수료 변동 계산 | FeeService | `calculateFeeAdjustment()` | `POST /api/orders/:orderId/fee-adjustment/calculate` |
| 수수료 추가 결제 | FeeService | `chargeAdditionalFee()` | `POST /api/orders/:orderId/fee-adjustment` |
| 수수료 환불 | FeeService | `refundFee()` | `POST /api/orders/:orderId/fee-adjustment` |
| 수수료 변동 이력 | FeeService | `getFeeHistory()` | `GET /api/orders/:orderId/fee-history` |

**연동 파일**: `components/schedule/schedule-tab.tsx`

**현재 구현**:
- 작업일정 수정 시 수수료 변동을 자동 감지하고 확인 팝업 표시
- 수수료 계산: `calculateScheduleAddFee(unitPrice, nightExtension, equipmentInfo)` - 기본 10% + 장비 유형별 추가
- 수수료 증가 시: "수수료 추가 결제 안내" 팝업 → `withdrawPoints()` → "수수료 추가 결제 완료"
- 수수료 감소 시: "수수료 환불 안내" 팝업 → `chargePoints()` → "수수료 환불 완료"
- 사다리 이삿짐: 항목별 변동 상세(층수/물량톤수/작업내용) + 수수료 산출 근거 표시
- 사다리 현장: 항목별 변동 상세(층수/작업시간) + 수수료 산출 근거 표시
- 수수료 산출 근거: 기존/변경 수수료 금액 아래에 `XX원(10%) + XX원(이삿짐/현장)` 형태로 분해 표시

**수수료 변동 API 요청/응답**:

```typescript
// 수수료 변동 요청
POST /api/orders/:orderId/fee-adjustment
{
  "type": "additional" | "refund",
  "amount": 15000,
  "reason": "작업내용 변경 (하차 → 상·하차)",
  "originalFee": 40000,
  "newFee": 55000,
  "feeBreakdown": {
    "original": { "baseFee": 37000, "typeFee": 3000, "total": 40000 },
    "new":      { "baseFee": 52000, "typeFee": 3000, "total": 55000 }
  },
  "changes": [
    { "label": "층수 변경 (6층 → 8층)", "amount": 1000 },
    { "label": "물량톤수 변경 (20톤짐 → 10톤짐)", "amount": -12000 },
    { "label": "작업내용 변경 (하차 → 상·하차)", "amount": 26000 }
  ]
}

// 응답
{
  "success": true,
  "transactionId": "tx-1738900000000",
  "newBalance": 1629000,
  "newFeeTotal": 72000
}
```

**수수료 변동 이력 조회**:

```typescript
// GET /api/orders/:orderId/fee-history
{
  "orderId": "order-1738900000000",
  "initialFee": 36000,
  "currentFee": 72000,
  "adjustments": [
    {
      "id": "adj-001",
      "type": "additional",
      "amount": 36000,
      "reason": "작업내용 변경 (하차 → 상·하차)",
      "createdAt": "2026-02-07T10:30:00Z"
    }
  ]
}
```

---

### 5-2. 사다리 작업 수정 상세

#### 사다리 이삿짐 수정

사다리 이삿짐 작업일정 수정 시 아래 3가지 항목이 개별적으로 변경 가능하며, 각 변경의 수수료 영향이 항목별로 표시됩니다:

| 수정 항목 | 선택지 | 수수료 영향 |
|----------|--------|-----------|
| 층수 | 2층~25층 (7층 이상은 m 표기) | `calculateLadderMovingPrice(newFloor, tonnage)` - 원본 가격 |
| 물량톤수 | 1톤짐~20톤짐 | `calculateLadderMovingPrice(floor, newTonnage)` - 원본 가격 |
| 작업내용 | 상차 / 하차 / 상·하차 (2배) | 상·하차 선택 시 기본가 x 2 |

#### 사다리 현장 수정

사다리 현장 작업일정 수정 시 아래 2가지 항목이 개별적으로 변경 가능합니다:

| 수정 항목 | 선택지 | 수수료 영향 |
|----------|--------|-----------|
| 층수 | ladderFloorData 기반 (2층~25층, 높이 표기) | `findLadderPriceEntry(floor).onSite` 기반 재계산 |
| 작업시간 | 1~3시간, 반나절, 하루, 5~12시간(팝업) | onSite.basic/halfDay/fullDay/extraHour 기반 재계산 |

**작업시간 UI 구성**:
- 기본 버튼 5개: `1시간`, `2시간`, `3시간`, `반나절`, `하루`
- `...` 버튼: 클릭 시 중앙 팝업으로 `5시간`~`12시간` 선택 (4x2 그리드)
- 확장 시간 선택 시 `...` 버튼이 선택된 시간으로 표시 변경

**수정 후 데이터 동기화 (orderId 기반)**:

```typescript
// 1. workDays 업데이트 (작업일 단가 변경)
updateWorkDays(orderId, updatedWorkDays)

// 2. 발주 정보 동기화 (RegisteredOrder)
updateOrder(orderId, {
  tonnage: "1톤짐",
  workFloors: "7층",
  equipmentOptions: ["상·하차", "1톤짐", ...],
})

// 3. MyOrder도 업데이트 (같은 orderId)
useOrderStore.setState((state) => ({
  myOrders: state.myOrders.map((o) =>
    o.id === orderId ? { ...o, tonnage, workFloors, equipmentOptions } : o
  ),
}))

// 4. 활동 로그 기록
addActivityLog(orderId, {
  type: "work_edit",
  message: `1일차 작업일정 수정`,
  details: `층수: 7층, 톤수: 1톤짐, 작업: 상·하차`,
})
```

---

### 6. 알림 관리 (Notification Management)

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 알림 목록 조회 | NotificationService | `getNotifications()` | `GET /api/notifications` |
| 알림 읽음 처리 | NotificationService | `markAsRead()` | `PUT /api/notifications/:id/read` |
| 전체 읽음 처리 | NotificationService | `markAllAsRead()` | `PUT /api/notifications/read-all` |
| 알림 삭제 | NotificationService | `deleteNotification()` | `DELETE /api/notifications/:id` |
| 알림 발송 | NotificationService | `sendNotification()` | `POST /api/notifications` |
| 푸시 토큰 등록 | NotificationService | `registerPushToken()` | `POST /api/notifications/push-token` |

**연동 파일**: `lib/services/notification-service.ts`

**푸시 알림**: FCM 또는 웹 푸시 연동 필요

---

### 7. 검증 (Validation)

| 기능 | 서비스 | 메서드 | 사용 위치 |
|------|--------|--------|----------|
| 전화번호 검증 | ValidationService | `validatePhone()` | 회원가입, 로그인 |
| 비밀번호 검증 | ValidationService | `validatePassword()` | 회원가입, 비밀번호 변경 |
| 차량번호 검증 | ValidationService | `validateVehicleNumber()` | 장비 등록 |
| 사업자번호 검증 | ValidationService | `validateBusinessNumber()` | 사업자 등록 |
| 금액 검증 | ValidationService | `validateAmount()` | 발주, 충전 |
| 발주폼 검증 | ValidationService | `validateOrderForm()` | 발주 등록 |

**연동 파일**: `lib/services/validation-service.ts`

**특징**: 서버/클라이언트 양쪽에서 동일하게 사용 가능

---

### 8. 단가표 관리 (Price Table Management)

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 스카이 단가표 조회 | PriceService | `PriceApi.getSkyPriceTable()` | `GET /api/price-tables/sky` |
| 스카이 단가표 수정 | PriceService | `PriceApi.updateSkyPriceTable()` | `PUT /api/price-tables/sky` |
| 사다리 단가표 조회 | PriceService | `PriceApi.getLadderPriceTable()` | `GET /api/price-tables/ladder` |
| 사다리 단가표 수정 | PriceService | `PriceApi.updateLadderPriceTable()` | `PUT /api/price-tables/ladder` |
| 단가 등급 기준 조회 | PriceService | `PriceApi.getPriceTierTable()` | `GET /api/price-tables/tiers` |
| 수수료 정책 조회 | PriceService | `PriceApi.getFeePolicies()` | `GET /api/price-tables/fees` |
| 가격 계산 (서버) | PriceService | `PriceApi.calculatePrice()` | `POST /api/price-tables/calculate` |

**연동 파일**: `lib/services/price-service.ts`

**데이터 파일**: 
- `lib/price-calculator.ts` - 가격 계산 로직
- `lib/price-tables.ts` - 단가표 데이터

**주요 기능**:
- 스카이 장비: 톤수(1톤~19톤, 굴절) x 길이(16M~75M) x 작업시간
- 사다리 현장: 층수(2~25층) x 작업시간(1시간/반나절/하루)
- 사다리 이삿짐: 층수 x 짐톤수(1톤~20톤) x 상하차 여부
- 단가 등급: 구단가(저가)/중단가(보통)/신단가(고가) 판정
- 야간 할증: 19시~06시 1.5배 적용

```typescript
// 스카이 가격 계산 예시
const price = PriceService.calculateSkyPrice("5톤", 38, 4) // 50만원

// 사다리 가격 계산 예시
const ladderPrice = PriceService.calculateLadderOnsitePrice(10, 4) // 45만원

// 수수료 계산 예시
const fee = PriceService.calculateSkyFee(500000, "5톤", 38, 4)
// { baseFee: 50000, tierFee: 10000, typeFee: 0, totalFee: 60000 }
```

---

### 9. 정책 관리 (Policy Management)

| 기능 | 서비스 | 상수/메서드 | 설명 |
|------|--------|------------|------|
| 기본 수수료율 | MatchingPolicy | `FeePolicy.BASE_RATE` | 10% |
| 스카이 등급별 수수료 | MatchingPolicy | `FeePolicy.SKY_TIER_FEE` | 구/중/신단가 |
| 사다리 유형별 수수료 | MatchingPolicy | `FeePolicy.LADDER_TYPE_FEE` | 이삿짐/현장 |
| 환불 정책 | MatchingPolicy | `RefundPolicy` | 취소 유형별 환불율 |
| 수수료 계산 | MatchingPolicy | `calculateFee()` | 장비유형별 수수료 |
| 환불 계산 | MatchingPolicy | `calculateRefund()` | 취소유형별 환불액 |

**연동 파일**: `lib/policies/matching-policy.ts`

**관리자 설정**: 백엔드에서 정책 값을 API로 제공하면 동적 적용 가능

#### 수수료 정책 키값 상세

```typescript
// 수수료 정책 데이터 구조 (백엔드 API 응답 형식)
interface FeePolicyData {
  // 기본 수수료율
  baseRate: number                  // 0.1 (10%)
  
  // 스카이 단가 등급별 추가 수수료 (원)
  skyTierFees: {
    old: number                     // 0 (구단가: 0원)
    mid: number                     // 10000 (중단가: 1만원)
    new: number                     // 20000 (신단가: 2만원)
  }
  
  // 사다리 유형별 추가 수수료 (원)
  ladderTypeFees: {
    moving: number                  // 3000 (이삿짐: 3천원)
    onsite: number                  // 5000 (현장: 5천원)
  }
  
  // 환불 정책
  refundPolicy: {
    directCancel: {                 // 직접 취소
      contractorRefundRate: number  // 0 (수주자 환불 0%)
      ordererRefundRate: number     // 1.0 (발주자 환불 100%)
    }
    ordererRequestCancel: {         // 발주자 요청 취소
      contractorRefundRate: number  // 1.0 (수주자 환불 100%)
      ordererRefundRate: number     // 1.0 (발주자 환불 100%)
    }
    mutualCancel: {                 // 합의 취소
      contractorRefundRate: number  // 1.0
      ordererRefundRate: number     // 1.0
    }
    partialCancel: {                // 부분 취소
      contractorRefundRate: number  // 1.0
      ordererRefundRate: number     // 1.0
    }
    scheduleDelete: {               // 작업일정 삭제
      contractorRefundRate: number  // 1.0
      ordererRefundRate: number     // 0
    }
  }
}
```

#### 수수료 계산 공식

```typescript
// 스카이 수수료 계산 (발주 시: PriceService.calculateSkyFee)
const skyFee = {
  baseFee: Math.round(priceInWon * FeePolicy.BASE_RATE),  // 금액 * 10%
  tierFee: FeePolicy.SKY_TIER_FEE[tier],                   // 등급별 추가
  totalFee: baseFee + tierFee
}

// 사다리 수수료 계산 (발주 시: PriceService.calculateLadderFee)
const ladderFee = {
  baseFee: Math.round(priceInWon * FeePolicy.BASE_RATE),  // 금액 * 10%
  typeFee: FeePolicy.LADDER_TYPE_FEE[type],               // 유형별 추가 (이삿짐: 3,000 / 현장: 5,000)
  totalFee: baseFee + typeFee
}

// 작업일정 수정 시 수수료 계산 (calculateScheduleAddFee)
// 기본 10% + 장비 유형별 추가 수수료를 통합 계산
const scheduleFee = calculateScheduleAddFee(
  unitPrice,           // 단가 (만원)
  nightExtension,      // 야간연장 (만원)
  { type: "ladder", subType: "moving" }  // 장비 유형 정보
)
// = Math.round((unitPrice + nightExtension) * 10000 * 0.1) + LADDER_TYPE_FEE.moving

// 단가 등급 판정 (determinePriceTier)
// 입력: price(만원), tonnage(톤수), length(길이), duration(작업시간)
// 출력: "old" | "mid" | "new"
```

#### 수수료 정책 API

```
GET  /api/policies/fees           # 수수료 정책 조회
PUT  /api/policies/fees           # 수수료 정책 수정 (관리자)
GET  /api/policies/refund         # 환불 정책 조회
PUT  /api/policies/refund         # 환불 정책 수정 (관리자)
POST /api/policies/calculate-fee  # 수수료 계산 (서버사이드)
```

**요청 예시 (수수료 계산)**:
```json
POST /api/policies/calculate-fee
{
  "equipmentType": "sky",           // "sky" | "ladder"
  "priceInWon": 700000,             // 금액 (원)
  "tonnage": "5톤",                 // 스카이: 톤수
  "length": 38,                     // 스카이: 길이
  "duration": 4,                    // 스카이: 작업시간
  "ladderType": null                // 사다리: "moving" | "onsite"
}
```

**응답 예시**:
```json
{
  "baseFee": 70000,                 // 기본 수수료 (10%)
  "additionalFee": 10000,           // 추가 수수료 (등급/유형별)
  "totalFee": 80000,                // 총 수수료
  "tier": "mid",                    // 판정된 등급 (스카이)
  "breakdown": {
    "baseRate": 0.1,
    "tierFee": 10000,
    "typeFee": 0
  }
}
```

---

## API 엔드포인트 명세

### 회원 API
```
GET    /api/members                        # 전체 회원 조회
GET    /api/members/:id                    # 회원 상세 조회
GET    /api/members/search?q=:query        # 회원 검색
GET    /api/members/premium                # 정회원 목록 조회
PATCH  /api/members/:id                    # 회원 정보 수정
PUT    /api/members/:id/premium            # 정회원 상태 설정 (관리자)
```

### 정회원 결제 API
```
GET    /api/membership/requests            # 정회원 신청 목록
POST   /api/membership/requests            # 정회원 신청 생성
POST   /api/membership/requests/:id/approve # 정회원 신청 승인
POST   /api/membership/requests/:id/reject  # 정회원 신청 거절
GET    /api/membership/logs                # 전체 결제 로그
GET    /api/membership/logs/:memberId      # 회원별 결제 로그
```

### 인증 API (SNS + 전화번호 기반)
```
# 1단계: SNS OAuth
POST   /api/auth/kakao                    # 카카오 OAuth → snsId 발급 → 회원 조회
POST   /api/auth/naver                    # 네이버 OAuth → snsId 발급 → 회원 조회
# 응답: { status: "logged_in", user } 또는 { status: "need_phone_verify", pendingSnsAuth }

# 2단계: 전화번호 인증 (SNS ID 미등록 시)
POST   /api/auth/sms/send                 # SMS 인증번호 발송 (phone 전달)
POST   /api/auth/sms/verify               # SMS 인증번호 확인 (phone, code 전달)
POST   /api/auth/complete-verification    # 전화번호 인증 완료 → 회원 연결 or 생성
# 요청: { phone, pendingSnsAuth: { provider, snsId, ... }, name? }
# 응답: { result: "linked" | "created", user }

# SNS 계정 관리
POST   /api/members/:id/sns-accounts      # 기존 회원에 SNS 계정 연결
GET    /api/members/:id/sns-accounts      # 연결된 SNS 계정 목록
DELETE /api/members/:id/sns-accounts/:provider  # SNS 계정 연결 해제

# 세션 관리
POST   /api/auth/logout                    # 로그아웃
POST   /api/auth/refresh                   # 토큰 갱신
GET    /api/auth/session                   # 세션 검증
```

### 사용자 API
```
GET    /api/users/me                        # 프로필 조회
PUT    /api/users/me                        # 프로필 수정
GET    /api/users/me/equipments             # 장비 목록
POST   /api/users/me/equipments             # 장비 추가
PUT    /api/users/me/equipments/:id         # 장비 수정
DELETE /api/users/me/equipments/:id         # 장비 삭제
PUT    /api/users/me/equipments/:id/primary # 대표 장비 설정
GET    /api/users/me/business               # 사업자 정보
PUT    /api/users/me/business               # 사업자 정보 수정
```

### 캐시 API
```
GET    /api/cash/balance              # 잔액 조회
POST   /api/cash/charge               # 충전 요청
POST   /api/cash/withdraw             # 출금 요청
GET    /api/cash/transactions         # 거래내역
POST   /api/cash/holds                # 수주홀드 생성 (수���료 차감)
DELETE /api/cash/holds/:id            # 수주홀드 해제
POST   /api/cash/holds/:id/confirm    # 수주홀드 확정
POST   /api/cash/holds/orderer        # 발주홀드 생성 (작업 완료 시 받을 수수료)
POST   /api/cash/holds/orderer/:id/release  # 발주홀드 해제 (수수료 입금)
GET    /api/cash/holds?holdType=orderer     # 발주홀드 목록 조회
POST   /api/cash/refund               # 환불 처리
```

### 단가표 API
```
GET    /api/prices/sky                     # 스카이 전체 단가 조회
GET    /api/prices/sky/:id                 # 스카이 단가 상세
PUT    /api/prices/sky/:id                 # 스카이 단가 수정 (관리자)
GET    /api/prices/ladder                  # 사다리 전체 단가 조회
GET    /api/prices/ladder/:id              # 사다리 단가 상세
PUT    /api/prices/ladder/:id              # 사다리 단가 수정 (관리자)
POST   /api/prices/calculate/sky           # 스카이 가격 계산 (도착시간+작업시간)
POST   /api/prices/calculate/ladder/onsite # 사다리 현장 가격 계산
POST   /api/prices/calculate/ladder/moving # 사다리 이삿짐 가격 계산
POST   /api/prices/grade/sky               # 스카이 가격 등급 판정
GET    /api/prices/fees                    # 수수료 설정 조회
PUT    /api/prices/fees                    # 수수료 설정 수정 (관리자)
GET    /api/prices/logs                    # 단가 변경 로그
```

### 모임방 API
```
# 모임방 CRUD
GET    /api/groups                    # 전체 공개 모임방 조회 (?recruiting=true)
POST   /api/groups                    # 모임방 개설
GET    /api/groups/:id                # 모임방 상세 정보
PUT    /api/groups/:id                # 모임방 정보 수정 (방장/운영자)
DELETE /api/groups/:id                # 모임방 삭제 (방장)
GET    /api/groups/my                 # 내가 가입한 모임방 목록
GET    /api/groups/search?q=          # 모임방 검색

# 회원 관리
GET    /api/groups/:id/members                    # 모임방 회원 목록
POST   /api/groups/:id/members                    # 회원 직접 추가 (방장)
DELETE /api/groups/:id/members/:memberId           # 회원 탈퇴/강퇴
PUT    /api/groups/:id/members/:memberId/role      # 역할 변경 (운영자 지정/해제)
PUT    /api/groups/:id/members/:memberId/nickname  # 닉네임 변경

# 가입 신청
GET    /api/groups/:id/join-requests              # 가입 대기 목록 (방장/운영자)
POST   /api/groups/:id/join-requests              # 가입 신청
PUT    /api/groups/:id/join-requests/:reqId/approve  # 가입 승인
PUT    /api/groups/:id/join-requests/:reqId/reject   # 가입 거절

# 공지사항
GET    /api/groups/:id/announcements              # 공지사항 목록
POST   /api/groups/:id/announcements              # 공지 작성 (방장/운영자)
PUT    /api/groups/:id/announcements/:annId        # 공지 수정
DELETE /api/groups/:id/announcements/:annId        # 공지 삭제
PUT    /api/groups/:id/announcements/:annId/pin    # 공지 고정/해제

# 매칭 규칙
GET    /api/groups/:id/matching-rules             # 매칭 규칙 조회
PUT    /api/groups/:id/matching-rules             # 매칭 규칙 수정 (방장/운영자)

# 순위표 (MemberScoreRecord 기반)
GET    /api/groups/:id/rankings?month=2026-01              # 순위 조회 (scope=groupId, month 기준)
GET    /api/groups/:id/rankings/expected                    # 예상배차 조회
GET    /api/groups/:id/rankings/months                      # 사용 가능 월 목록

# 점수 조정
GET    /api/groups/:id/score-adjustments          # 점수 조정 이력
POST   /api/groups/:id/score-adjustments          # 점수 조정 (방장/운영자)

# 점호
GET    /api/groups/:id/attendance?date=            # 점호 기록 조회
POST   /api/groups/:id/attendance                  # 점호 등록/수정
POST   /api/groups/:id/attendance/batch            # 일괄 점호 전송

# 회원 위치
GET    /api/groups/:id/locations                  # 회원 위치 조회 (8~15시)
PUT    /api/groups/:id/locations/me                # 내 위치 업데이트
PUT    /api/groups/:id/locations/me/sharing        # 위치 공유 ON/OFF

# 수발주 현황
GET    /api/groups/:id/order-history?type=sent&month=  # 수발주 이력 조회
GET    /api/groups/:id/order-history/member/:memberId  # 회원별 이력 조회

# 이벤트 알림
GET    /api/groups/:id/events                     # 이벤트 알림 목록
PUT    /api/groups/:id/events/settings             # 알림 설정 변경

# 회비 계좌
GET    /api/groups/:id/bank-info                  # 회비계좌 조회
PUT    /api/groups/:id/bank-info                  # 회비계좌 수정 (방장)

# 초대
POST   /api/groups/:id/invite                     # 초대 링크/코드 생성
GET    /api/groups/join/:inviteCode               # 초대 코드로 가입
```

### 발주 API
```
GET    /api/orders                    # 전체 발주 조회
POST   /api/orders                    # 발주 등록
GET    /api/orders/:id                # 발주 상세
PUT    /api/orders/:id                # 발주 수정
DELETE /api/orders/:id                # 발주 취소
POST   /api/orders/:id/match          # 매칭 신청
POST   /api/orders/:id/match/approve  # 매칭 승인
POST   /api/orders/:id/match/reject   # 매칭 거부
GET    /api/orders/my/registered      # 내 발주 목록
GET    /api/orders/my/contracted      # 내 수주 목록
```

### 작업 API
```
GET    /api/orders/:orderId/workdays                          # 작업일정 조회
POST   /api/orders/:orderId/workdays                          # 작업일정 추가
PUT    /api/orders/:orderId/workdays/:dayId                   # 작업일정 수정
DELETE /api/orders/:orderId/workdays/:dayId                   # 작업일정 삭제
POST   /api/orders/:orderId/workdays/:dayId/complete          # 작업 완료
POST   /api/orders/:orderId/workdays/:dayId/arrival-photos    # 현장도착 사진
POST   /api/orders/:orderId/workdays/:dayId/work-photos       # 작업사진
GET    /api/orders/:orderId/workdays/:dayId/photos            # 사진 조회
POST   /api/orders/:orderId/workdays/:dayId/confirmation      # 작업확인서 생성
POST   /api/orders/:orderId/confirmations/:confId/sign        # 작업확인서 서명
GET    /api/orders/:orderId/activity-logs                     # 활동로그
```

### 수수료 변동 API (신규)
```
POST   /api/orders/:orderId/fee-adjustment                    # 수수료 추가 결제/환불
POST   /api/orders/:orderId/fee-adjustment/calculate          # 수수료 변동 사전 계산
GET    /api/orders/:orderId/fee-history                       # 수수료 변동 이력 조회
```

### 알림 API
```
GET    /api/notifications              # 알림 목록
PUT    /api/notifications/:id/read     # 읽음 처리
PUT    /api/notifications/read-all     # 전체 읽음
DELETE /api/notifications/:id          # 알림 삭제
POST   /api/notifications              # 알림 발송
POST   /api/notifications/push-token   # 푸시 토큰 등록
```

### 단가표 API
```
GET    /api/price-tables                    # 전체 단가표 조회
GET    /api/price-tables/sky                # 스카이 단가표
PUT    /api/price-tables/sky                # 스카이 단가표 수정 (관리자)
GET    /api/price-tables/ladder             # 사다리 단가표
PUT    /api/price-tables/ladder             # 사다리 단가표 수정 (관리자)
GET    /api/price-tables/tiers              # 단가 등급 기준표
PUT    /api/price-tables/tiers              # 단가 등급 기준 수정 (관리자)
GET    /api/price-tables/fees               # 수수료 정책
PUT    /api/price-tables/fees               # 수수료 정책 수정 (관리자)
POST   /api/price-tables/calculate          # 가격 계산 (서버사이드)
POST   /api/price-tables/calculate-fee      # 수수료 계산 (서버사이드)
```

### 정책 API
```
GET    /api/policies/fees                   # 수수료 정책 조회
PUT    /api/policies/fees                   # 수수료 정책 수정 (관리자)
GET    /api/policies/refund                 # 환불 정책 조회
PUT    /api/policies/refund                 # 환불 정책 수정 (관리자)
POST   /api/policies/calculate-fee          # 수수료 계산
POST   /api/policies/calculate-refund       # 환불금액 계산
```

---

## 연동 우선순위

### 1단계: 핵심 인프라
1. **인증 시스템** (AuthService)
   - JWT ���큰 기반 인증
   - 세션 관리
   
2. **사용자 관리** (UserService)
   - 프로필 CRUD
   - 장비/차량 관리

### 2단계: 결제 시스템
3. **캐시/결제** (CashService)
   - 포인트 충전/출금
   - PG사 연동 (토스페이먼츠, 카카오페이 등)

### 3단계: 핵심 비즈니스
4. **발주 관리** (OrderStore)
   - 발주 CRUD
   - 매칭 시스템
   
5. **작업 관리** (WorkService)
   - 작업일정 관리
   - 사진 업로드 (S3/Blob)

### 4단계: 부가 기능
6. **알림 시스템** (NotificationService)
   - 실시간 알림 (WebSocket/SSE)
   - 푸시 알림 (FCM)

7. **단가표 관리** (PriceService)
   - 스카이/사다리 단가표 CRUD
   - 가격 계산 API
   - 관리자 단가표 수정

8. **정책 관리** (MatchingPolicy)
   - 수수료 정책 동적 설정
   - 환불 정책 관리
   - 관리자 페이지 연동

---

## 데이터베이스 스키마 권장

```sql
-- 사용자
users (id, member_id, kakao_id, naver_id, phone, name, email, provider, 
       profile_image, status, role, is_premium, premium_end_date, created_at, last_login_at)
  -- phone: UNIQUE (회원 통합 키)
  -- kakao_id: UNIQUE NULLABLE
  -- naver_id: UNIQUE NULLABLE

-- SNS 연결 계정
sns_accounts (id, user_id, provider, sns_id, connected_at, profile_name, profile_email)
  -- UNIQUE (provider, sns_id)
  -- INDEX (user_id)

user_equipments (id, user_id, type, tonnage, vehicle_number, is_primary)

-- 단가표
sky_price_tables (id, tonnage, length, duration_hours, price, created_at, updated_at)
-- 예: (1, '5톤', 38, 4, 500000, ...)

ladder_onsite_price_tables (id, floor, duration_hours, price, created_at, updated_at)
-- 예: (1, 10, 4, 450000, ...)

ladder_moving_price_tables (id, floor, tonnage, is_load_unload, price, created_at, updated_at)
-- 예: (1, 10, '5톤', true, 300000, ...)

-- 단가 등급 기준표
price_tier_standards (id, tonnage, length, duration_hours, old_max, mid_max, new_min, created_at)
-- old_max: 구단가 최대값, mid_max: 중단가 최대값, new_min: 신단가 최소값

-- 수수료 정책
fee_policies (id, key, value, description, updated_at)
-- 예: ('BASE_RATE', '0.1', '기본 수수료율 10%', ...)
-- 예: ('SKY_TIER_FEE_OLD', '0', '스카이 구단가 추가수수료', ...)
-- 예: ('SKY_TIER_FEE_MID', '10000', '스카이 중단가 추가수수료', ...)
-- 예: ('SKY_TIER_FEE_NEW', '20000', '스카이 신단가 추가수수료', ...)
-- 예: ('LADDER_TYPE_FEE_MOVING', '3000', '사다리 이삿짐 추가수수료', ...)
-- 예: ('LADDER_TYPE_FEE_ONSITE', '5000', '사다리 현장 추가수수료', ...)

-- 환불 정책
refund_policies (id, cancel_type, contractor_refund_rate, orderer_refund_rate, updated_at)
-- cancel_type: 'direct_cancel', 'orderer_request', 'mutual', 'partial', 'schedule_delete'
user_business_info (user_id, company_name, business_number, ...)

-- 캐시
cash_balances (user_id, balance, updated_at)
cash_transactions (id, user_id, type, amount, description, created_at)
cash_holds (id, user_id, amount, order_id, match_id, per_day_amount, total_days, 
            completed_days, status, hold_type, created_at)
  -- hold_type: 'contractor' (수주홀드) | 'orderer' (발주홀드)
  -- INDEX (user_id, hold_type, status)

-- 발주
orders (id, orderer_id, contractor_id, status, equipment_type, ...)
work_days (id, order_id, day_number, date, work_time, unit_price, ...)
work_photos (id, work_day_id, type, url, created_at)
work_confirmations (id, work_day_id, signature_data, signed_at)
activity_logs (id, order_id, type, message, created_at)

-- 회원 점수 기록 (모임방 순위 대체)
member_score_records (id, member_id, nickname, name, scope, month, joined_at,
                      join_score, order_count, receive_count, order_score, receive_score,
                      activity_score, adjustment_score, created_at)
  -- UNIQUE (member_id, scope, month)
  -- scope: 'global' 또는 group_id
  -- INDEX (scope, month)

-- 모임방 회원 (Group.members 배열 정규화)
group_members (id, group_id, member_id, nickname, name, role, joined_at,
               is_location_sharing, attendance_status, equipment, tonnage,
               garage, phone, account, vehicles_json)
  -- UNIQUE (group_id, member_id)
  -- INDEX (group_id, equipment, tonnage)

-- 알림
notifications (id, user_id, type, title, message, is_read, created_at)
push_tokens (user_id, token, platform, created_at)
```

---

## 관리자 기능 연동

### 관리자 페이지 위치
- `components/profile/profile-tab.tsx` 내 관리자 전용 섹션

### 관리자 기능 목록

| 기능 | 현재 구현 | 백엔드 연동 시 |
|------|----------|---------------|
| 단가표 조회 | `skyPriceTable`, `ladderPriceTable` import | `GET /api/price-tables/*` |
| 단가표 수정 | 미구현 (조회만) | `PUT /api/price-tables/*` |
| 수수료 정책 조회 | `FeePolicy` import | `GET /api/policies/fees` |
| 수수료 정책 수정 | 미구현 (조회만) | `PUT /api/policies/fees` |
| 캐시 통합 관리 | `useCashStore` | `GET/PUT /api/admin/cash/*` |
| 충전 요청 승인 | `approveDepositRequest()` | `POST /api/admin/deposits/:id/approve` |

### 관리자 API 엔드포인트

```
# 단가표 관리 (관리자)
GET    /api/admin/price-tables              # 전체 단가표 조회
PUT    /api/admin/price-tables/sky/:id      # 스카이 단가 수정
PUT    /api/admin/price-tables/ladder/:id   # 사다리 단가 수정
POST   /api/admin/price-tables/sky          # 스카이 단가 추가
POST   /api/admin/price-tables/ladder       # 사다리 단가 추가
DELETE /api/admin/price-tables/:type/:id    # 단가 삭제

# 수수료 정책 관리 (관리자)
GET    /api/admin/policies/fees             # 수수료 정책 조회
PUT    /api/admin/policies/fees             # 수수료 정책 수정
GET    /api/admin/policies/refund           # 환불 정책 조회
PUT    /api/admin/policies/refund           # 환불 정책 수정

# 캐시 관리 (관리자)
GET    /api/admin/cash/users                # 전체 사용자 캐시 현황
GET    /api/admin/cash/deposits/pending     # 대기중인 충전 요청
POST   /api/admin/cash/deposits/:id/approve # 충전 요청 승인
POST   /api/admin/cash/deposits/:id/reject  # 충전 요청 거절
GET    /api/admin/cash/holds                # 홀드 캐시 목록
POST   /api/admin/cash/holds/:id/complete   # 홀드 캐시 정산
```

### 데이터 동기화 체크포인트

| 데이터 소스 | 파일 | 사용 위치 |
|------------|------|----------|
| 회원 데이터 | `lib/member-store.ts` | 인증, 프로필, 발주/수주, 포인트, 정회원 관리 |
| 회원 점수 기록 | `lib/member-store.ts` (MemberScoreRecord) | 모임방 순위, 전역 점수, 조정 점수 |
| 인증 상태 | `lib/auth-store.ts` | 로그인, 세션, 권한 체크 |
| 모임방 데이터 | `lib/group-store.ts` | 모임방 CRUD, 회원관리, 점호, 위치, 가입신청 |
| 스카이 단가표 | `lib/price-store.ts` | 발주화면, 관리자 단가표, 수수료 계산 |
| 사다리 단가표 | `lib/price-store.ts` | 발주화면, 관리자 단가표, 수수료 계산 |
| 수수료 설정 | `lib/price-store.ts` | 매칭 수수료, 결제 처리 |
| 수수료 정책 | `lib/policies/matching-policy.ts` | 결제화면, 관리자 수수료 정책, 매칭 |
| 환불 정책 | `lib/policies/matching-policy.ts` | 취소 처리, 홀드 정산 |

---

## 변경 이력

| 날짜 | 변경 내용 |
|------|----------|
| 2026-02-08 | **모임방/회원 시스템 고도화 + 문서 동기화** |
| - | GroupMember에 `name`, `equipment`, `tonnage`, `garage`, `phone`, `account` 필드 추가 (실명/장비/연락처 등 직접 관리) |
| - | GroupVehicle 타입 추가 (`tonnage`, `number`, `isMain`) |
| - | GroupRanking을 MemberScoreRecord로 대체 (member-store에서 scope+month 기반 통합 관리) |
| - | MemberScoreRecord: `joinScore`, `orderScore`, `receiveScore`, `activityScore`, `adjustmentScore` 기반 순위 산출 |
| - | GroupJoinRequest에 `vehicles: JoinRequestVehicle[]` 추가 (가입 시 차량 지정) |
| - | JoinRequestVehicle 타입 추가 (`vehicleId`, `plateNumber`, `equipmentType`, `equipmentLabel`, `tonnage`) |
| - | GroupMemberLocation에 `avatar` 필드 추가 |
| - | Group에 `members: GroupMember[]`, `bankInfo: GroupBankInfo` 직접 포함 |
| - | GroupStore에 `skyMembers`/`ladderMembers` 글로벌 배열 추가 (장비유형별 회원 빠른 조회) |
| - | GroupStore에 `getMyGroupIds()`, `getPendingRequestCount()` 유틸 메서드 추가 |
| - | 순위 API를 MemberScoreRecord 기반으로 변경 (`GET /api/groups/:id/rankings?month=`) |
| 2026-02-07 | **모임방(Group) 시스템 전면 설계 + ERD 추가 + 스토어 분리** |
| - | ERD에 모임방 관련 엔티티 12개 추가 (Group, GroupMember, GroupAnnouncement, GroupMatchingRule, GroupRanking, GroupScoreAdjustment, GroupAttendance, GroupJoinRequest, GroupMemberLocation, GroupOrderHistory, GroupEventAlert, GroupBankInfo) |
| - | `lib/group-store.ts` Zustand 스토어 생성 (모든 하드코딩 데이터 이관) |
| - | `community-tab.tsx` (3,973줄) -> 10+ 하위 컴포넌트 분리 최적화 |
| - | 기본 제공 로고 8종 연동 (`/images/group-logos/`) |
| - | 모임방 개설 로직 완성 (Group + GroupMember + GroupMatchingRule 생성) |
| - | 전체 모임방 가입 신청 플로우 구현 (GroupJoinRequest -> 승인/거절) |
| - | 모임방 API 엔드포인트 설계 (아래 참조) |
| 2026-02-07 | **관리자 전용 산출내역 + 발주홀드 + 매칭 수수료 표시** |
| - | 발주하기 금액/결제 팝업의 산출내역 및 수수료 산출내역을 관리자(admin/subadmin)만 표시 |
| - | 매칭 완료 팝업에 발주자가 받을 수수료 표시 ("작업완료 시 수수료: +220,000원") |
| - | `addOrdererHold()` / `releaseOrdererHold()` 메서드 추가 (발주홀드 생성/해제) |
| - | `HeldCash.holdType` 필드 추가: `"contractor"` (수주홀드) / `"orderer"` (발주홀드) |
| - | 더보기 캐시 카드에 수주홀드/발주홀드 분리 표시 |
| - | 발주홀드 API 추가 (`POST /api/cash/holds/orderer`, `POST .../release`) |
| - | `cash_holds` DB 스키마에 `hold_type`, `match_id`, `per_day_amount` 등 컬럼 추가 |
| - | `NotificationTemplates.matchingCompleted`에 `fee` 파라미터 추가 |
| 2026-02-07 | **SNS 멀티계정 + 전화번호 기반 회원 통합 시스템** |
| - | Member에 `naverId`, `snsAccounts[]` 필드 추가 |
| - | 전화번호를 회원 통합 키로 설정 (같은 번호 = 같은 회원) |
| - | 인증 2단계 플로우: SNS OAuth → 전화번호 인증 → 회원 연결/생성 |
| - | `loginWithSns()`, `completePhoneVerification()`, `cancelPhoneVerification()` 메서드 추가 |
| - | `getMemberByNaverId()`, `getMemberBySnsId()`, `addSnsAccount()`, `createMemberFromSns()` 추가 |
| - | SMS 인증 API 엔드포인트 추가 (`POST /api/auth/sms/send`, `/verify`) |
| - | SNS 계정 관리 API 추가 (`POST/GET/DELETE /api/members/:id/sns-accounts`) |
| - | DB 스키마에 `sns_accounts` 테이블 추가 |
| - | `PendingSnsAuth` 타입 추가 (SNS OAuth 후 전화번호 인증 대기 상태) |
| 2026-02-07 | **수수료 산출 근거 표시 및 유형별 수수료 데이터 연동** |
| - | `calculateScheduleAddFee()`에 `equipmentInfo` 파라미터 추가 - 기본 10% + 장비 유형별 추가 수수료 통합 |
| - | 발주 결제 팝업에 수수료 산출 내역 추가 (스카이: 기본+등급별, 사다리: 기본+유형별) |
| - | 수정 모달 수수료 변동 내역에 산출 근거 표시 (`XX원(10%) + XX원(이삿짐/현장)`) |
| - | `PriceService.calculateSkyFee()` / `calculateLadderFee()` 직접 호출로 하드코딩 제거 |
| - | 사다리 현장 수정 시 층수 드롭다운 + 작업시간 선택 UI 추가 |
| - | 사다리 현장 작업시간 UI: 기본(1~3시간/반나절/하루) + ... 버튼(5~12시간 팝업) |
| - | 사다리 현장 수정 시 변동 상세(층수 변경/작업시간 변경) 항목별 표시 |
| - | `editOriginalLadder`에 `workTime` 필드 추가 (원본 작업시간 비교용) |
| 2026-02-07 | **발주건 고유 ID (orderId) 아키텍처 정리** |
| - | orderId 라이프사이클 문서화 (생성→매칭→수정→완료→취소 전 과정 단일 ID 추적) |
| - | RegisteredOrder.id = MyOrder.id 동일 orderId 사용 원칙 명시 |
| - | orderId 기반 DB 관계도 및 테이블 설계 가이드 추가 |
| - | Store 메서드별 orderId 매핑 테이블 추가 |
| 2026-02-07 | **작업일정 수정 - 수수료 변동 처리 추가** |
| - | 수수료 증가 시 용어 통일: "차감" → "추가 결제" (결제하고 수정, 추가 결제 완료) |
| - | 수수료 감소 시: 기존 "환불" 용어 유지 (환불받고 수정, 환불 완료) |
| - | 수수료 변동 API 엔드포인트 추가 (`POST /api/orders/:orderId/fee-adjustment`) |
| - | 수수료 변동 이력 조회 API 추가 (`GET /api/orders/:orderId/fee-history`) |
| 2026-02-07 | **사다리 이삿짐 수수료 변동 내역 상세 표시** |
| - | 수정 모달에서 항목별 변동 상세 표시 (층수/물량톤수/작업내용 각각의 수수료 영향) |
| - | 원본 값 저장 (`editOriginalLadder` state) 및 비교 로직 추가 |
| - | `calculateLadderMovingPrice()` 기반 항목별 차이 계산 |
| 2026-02-07 | **사다리 이삿짐 수정 시 발주 정보 동기화** |
| - | `updateOrder(orderId, ...)` 로 RegisteredOrder 업데이트 (tonnage, workFloors, equipmentOptions) |
| - | `useOrderStore.setState()` 로 MyOrder도 함께 업데이트 |
| - | 수정 후 `selectedOrder` 로컬 상태도 동기화 (useEffect 덮어쓰기 방지) |
| 2026-02-07 | **ORDER_FLOW.md 전면 개편** |
| - | orderId 라이프사이클 추적 섹션 추가 (전체 프로세스 도해) |
| - | 작업일정 수정 프로세스 섹션 추가 |
| - | 수수료 변동 처리 섹션 추가 (증가/감소 각각의 팝업 플로우) |
| - | API 엔드포인트에 orderId 사용 컬럼 추가 |
| 2026-02-05 | 관리자/서브관리자 역할 관리 기능 추가 |
  | - | 관리자 전화번호 목록 관리 (자동 관리자 부여) |
  | - | 서브관리자 지정/해제 기능 (`setMemberRole()`) |
  | - | 역할 변경 로그 기록 (`AdminRoleChangeLog`) |
  | - | 회원관리 화면 추가 (더보기 > 관리자메뉴 > 회원관리) |
  | 2026-02-05 | 단가표 DB화 (`lib/price-store.ts`) |
| - | 스카이/사다리 단가를 Zustand 스토어로 관리 |
| - | 도착시간+작업시간 기반 가격 계산 로직 |
| - | 야간/심야 할증 자동 적용 |
| - | 관리자 단가 수정 및 변경 로그 기록 |
| - | 단가표 API 엔드포인트 추가 |
| 2026-02-05 | 모임방 회원 모듈 연동 및 API 구조 추가 |
| - | community-tab에 member-store 연동 |
| - | 모임방 타입 정의 (Group, GroupMember, GroupOrder) |
| - | 모임방 API 엔드포인트 추가 |
| - | 장비고 회원 ID (memberId) 체계 도입 |
| 2026-02-05 | 회원 데이터베이스 모듈 추가 (`lib/member-store.ts`) |
| - | 카카오 인증 20명 회원 데이터 생성 (박기성 포함) |
| - | auth-store와 member-store 연동 완료 |
| - | 정회원 관리 API 엔드포인트 추가 |
| - | 관리자 정회원 관리 화면 연동 |
| 2026-02-05 | 초기 문서 작성 |
| - | 모듈화 완료: AuthService, UserService, CashService, WorkService, ValidationService, PriceService |
| - | 타입 정의 분리: user.ts, cash.ts, notification.ts |
| - | 관리자 기능 연동 가이드 추가 |
| - | 단가표/수수료 정책 중앙 데이터 사용으로 통합 |
| - | 수수료 계산 통합: order-tab.tsx에서 PriceService 사용 |
| - | 수수료 검증 API 추가: `/api/orders/validate-fee` |

---

## 중앙통제 기능 목록

백엔드 연동 시 다음 기능들은 각각의 중앙 스토어를 통해 API와 연결됩니다.

### 스토어별 역할

| 스토어 | 파일 | 역할 | 관리 데이터 |
|--------|------|------|-------------|
| **MemberStore** | `lib/member-store.ts` | 회원 중앙 관리 | 회원정보, 정회원, 사업자, 계좌, 점수기록(MemberScoreRecord) |
| **AuthStore** | `lib/auth-store.ts` | 인증 상태 관리 | 로그인, 세션, 권한 |
| **CashStore** | `lib/cash-store.ts` | 포인트 관리 | 캐시, 홀드, 충전, 출금 |
| **OrderStore** | `lib/order-store.ts` | 발주/수주 관리 | 발주, 매칭, 작업 |
| **GroupStore** | `lib/group-store.ts` | 모임방 관리 | 모임방, 회원(sky/ladder별), 가입신청, 공지, 매칭규칙, 위치, 점수조정 |

### 스토어 연동 흐름

```
┌─────────────────────────────────────────────────────────────────┐
│                      MemberStore (중앙 회원 DB)                   │
│  - 20명 회원 데이터 (카카오/네이버 인증)                            │
│  - SNS 계정 연결 관리 (snsAccounts[])                             │
│  - 전화번호 기반 회원 통합                                         │
│  - 정회원 신청/관리, 사업자/계좌 정보                               │
│  - MemberScoreRecord (scope별 점수 관리)                          │
└───────────────┬─────────────────────────────────────────────────┘
                │ 회원 ID + 전화번호 기반 연동
    ┌───────────┼───────────┬─────────────────┬─────────────────┐
    ▼           ▼           ▼                 ▼                 ▼
┌──────────┐ ┌────────┐ ┌────────────┐ ┌────────────┐   ┌────────────┐
│AuthStore  │ │CashStore│ │ OrderStore │ │ GroupStore │   │ 기타 활동  │
│- SNS OAuth│ │- 포인트 │ │ - 발주/수주│ │ - 모임방   │   │ - 일정관리 │
│- 전화인증 │ │- 홀드  │ │ - 매칭    │ │ - 회원관리 │   │ - 알림    │
│- 회원통합 │ │        │ │           │ │ - 순위/점수│   │           │
└──────────┘ └────────┘ └────────────┘ └────────────┘   └────────────┘
```

### API 연동 준비 상태 체크리스트

| 기능 | 스토어 | API 준비 | 비고 |
|------|--------|----------|------|
| SNS 로그인 (카카오/네이버) | AuthStore | ✅ | `loginWithSns("kakao"\|"naver")` |
| 전화번호 인증 + 회원 통합 | AuthStore | ✅ | `completePhoneVerification(phone)` |
| SNS 계정 연결 | MemberStore | ✅ | `addSnsAccount()`, `getMemberBySnsId()` |
| 회원 조회/검색 | MemberStore | ✅ | `getMemberById()`, `getMemberByPhone()`, `searchMembers()` |
| 정회원 관리 | MemberStore | ✅ | `setPremiumStatus()`, 결제 요청 |
| 포인트 충전/출금 | CashStore | ✅ | `chargeCash()`, `withdrawCash()` |
| 홀드/환불 | CashStore | ✅ | `createHold()`, `releaseHold()` |
| 발주 등록/조회 | OrderStore | ✅ | `registerOrder()`, `getOrderById()` |
| 매칭 신청/승인 | OrderStore | ✅ | `requestMatching()`, `approveMatching()` |
| 작업 관리 | OrderStore | ✅ | 작업일정, 사진, 확인서 |
| 모임방 CRUD | GroupStore | ✅ | `createGroup()`, `updateGroup()`, `deleteGroup()` |
| 모임방 회원 관리 | GroupStore | ✅ | `approveJoinRequest()`, `removeMember()`, `updateMemberRole()` |
| 모임방 순위 | MemberStore | ✅ | `getScoreRecordsByMonth()`, `updateScoreAdjustment()` |
| 모임방 점호/위치 | GroupStore | ✅ | `updateAttendance()`, `updateMemberLocation()` |

### 백엔드 연동 순서 권장

1. **회원/인증** - MemberStore + AuthStore API 연동
2. **포인트** - CashStore API 연동 (결제 PG 포함)
3. **발주/매칭** - OrderStore API 연동
4. **모임방** - GroupStore + MemberScoreRecord API 연동
5. **부가기능** - 알림, 일정, 단가표 등

---

### 9. 단가표 관리 (Price Management)

| 기능 | 서비스 | 메서드 | API 엔드포인트 |
|------|--------|--------|---------------|
| 스카이 단가 조회 | PriceStore | `getSkyPrice()` | `GET /api/prices/sky` |
| 스카이 가격 계산 | PriceStore | `calculateSkyPrice()` | `POST /api/prices/calculate/sky` |
| 스카이 등급 판정 | PriceStore | `determineSkyGrade()` | `POST /api/prices/grade/sky` |
| 사다리 단가 조회 | PriceStore | `getLadderPrice()` | `GET /api/prices/ladder` |
| 사다리 현장 계산 | PriceStore | `calculateLadderOnsitePrice()` | `POST /api/prices/calculate/ladder/onsite` |
| 사다리 이삿짐 계산 | PriceStore | `calculateLadderMovingPrice()` | `POST /api/prices/calculate/ladder/moving` |
| 수수료 설정 조회 | PriceStore | `feeSettings` | `GET /api/prices/fees` |
| 단가 수정 (관리자) | PriceStore | `updateSkyPrice()` | `PUT /api/prices/sky/:id` |
| 변경 로그 조회 | PriceStore | `getChangeLogs()` | `GET /api/prices/logs` |

**연동 파일**: `lib/price-store.ts`

**시간 계산 로직**:
- 도착시간 + 작업시간을 기반으로 실제 작업 시간대 분배
- 주간(06:00~19:00), 야간(19:00~00:00), 심야(00:00~06:00) 구분
- 야간 1.5배, 심야 2배 할증 자동 적용

```typescript
// 사용 예시 - 스카이 가격 계산
const { calculateSkyPrice, determineSkyGrade } = usePriceStore.getState()

// 도착시간 14:00, 작업시간 5시간
const result = calculateSkyPrice("5톤", 45, "14:00", "5시간")
// result: { basePrice: 60, totalPrice: 60, workHours: 5, priceCategory: "hour5", ... }

// 가격 등급 판정 (발주 금액 55만원)
const grade = determineSkyGrade("5톤", 45, 5, 550000)
// grade: { grade: "mid", label: "중단가", fee: 10000 }
```

---

## 수수료 계산 아키텍처

> **참고**: 포인트 시스템의 전체 흐름(충전/차감/홀드/정산)과 DB 스키마, API 설계는 [포인트 시스템 통합 문서](./POINT_FLOW.md)를 참조하세요.

### 현재 구현 (하이브리드 방식)

```
┌─────────────────────────────────────────────────────────────────┐
│                        클라이언트                                │
├─────────────────────────────────────────────────────────────────┤
│  order-tab.tsx                                                  │
│    │                                                            │
│    ├─ PriceService.calculateSkyFee()    ← 즉시 UI 표시용        │
│    └─ PriceService.calculateLadderFee() ← 즉시 UI 표시용        │
│                                                                 │
│  ↓ 발주 제출 시                                                 │
├─────────────────────────────────────────────────────────────────┤
│                        서버 API                                  │
├─────────────────────────────────────────────────────────────────┤
│  /api/orders/validate-fee (POST)                                │
│    │                                                            │
│    ├─ calculateSkyFeeServer()           ← 서버 재계산           │
│    └─ calculateLadderFeeServer()        ← 서버 재계산           │
│                                                                 │
│    → 클라이언트 값과 비교하여 검증                               │
│    → 100원 오차 이내면 valid: true                              │
└─────────────────────────────────────────────────────────────────┘
```

### 수수료 계산 데이터 흐름

| 단계 | 위치 | 데이터 소스 | 용도 |
|------|------|------------|------|
| 1 | 클라이언트 | `PriceService` | 즉시 UI 표시 |
| 2 | 서버 API | `FeePolicy` | 검증 & 확정 |
| 3 | DB (백엔드) | `fee_policies` 테이블 | 정책 동적 관리 |

### 수수료 검증 API 사용 예시

```typescript
// 발주 제출 전 수수료 검증 호출
const validateFee = async (orderData) => {
  const response = await fetch('/api/orders/validate-fee', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      equipmentType: 'sky',
      priceInWon: 700000,
      tonnage: '5톤',
      length: 38,
      duration: '4시간',
      clientFee: 80000,  // 클라이언트 계산값
    }),
  })
  
  const result = await response.json()
  // result: {
  //   valid: true,
  //   serverFee: { baseFee: 70000, additionalFee: 10000, totalFee: 80000 },
  //   tier: 'mid',
  //   clientFee: 80000,
  //   difference: 0
  // }
  
  if (!result.valid) {
    // 검증 실패 - 서버 계산값 사용
    return result.serverFee.totalFee
  }
  return orderData.fee
}
```

### 수수료 계산 관련 파일 목록

| 파일 | 역할 | 비고 |
|------|------|------|
| `lib/policies/matching-policy.ts` | 정책 상수 + 수수료 계산 | `FeePolicy`, `RefundPolicy`, `calculateScheduleAddFee(unitPrice, ext, equipmentInfo)` |
| `lib/price-tables.ts` | 단가 등급 판정 | `determinePriceTier()` |
| `lib/price-calculator.ts` | 가격 계산 로직 | `calculateSkyPriceForOrder()`, `calculateLadderMovingPrice()` 등 |
| `lib/services/price-service.ts` | 통합 서비스 | `calculateSkyFee()`, `calculateLadderFee()` (발주 시 수수료 산출 내역 포함) |
| `components/order/order-tab.tsx` | 발주 등록 UI | PriceService 호출 (발주 결제 팝업에 수수료 산출 내역 표시) |
| `components/schedule/schedule-tab.tsx` | 작업 수정 UI | `calculateScheduleAddFee` 호출 (수수료 변동 + 산출 근거 표시, orderId 기반) |
| `app/api/orders/validate-fee/route.ts` | 서버 검��� API | 결제 전 필수 호출 |
| `components/profile/profile-tab.tsx` | 관리자 화면 | 단가표/수수료 조회 |
