# 발주/수주 시스템 프로세스 문서

## 목차
1. [시스템 개요](#시스템-개요)
2. [발주건 고유 ID (orderId) 라이프사이클](#발주건-고유-id-orderid-라이프사이클)
3. [파일 구조](#파일-구조)
4. [데이터 모델](#데이터-모델)
5. [발주 프로세스](#발주-프로세스)
6. [수주 프로세스](#수주-프로세스)
7. [작업일정 수정 프로세스](#작업일정-수정-프로세스)
8. [수수료 변동 처리](#수수료-변동-처리)
9. [취소 프로세스](#취소-프로세스)
10. [API 엔드포인트](#api-엔드포인트)
11. [백엔드 연동 가이드](#백엔드-연동-가이드)

---

## 시스템 개요

장비GO는 건설 장비(스카이, 사다리) 발주/수주를 중개하는 플랫폼입니다.

### 주요 역할
- **발주자**: 장비가 필요한 현장에서 발주 등록
- **수주자**: 장비를 보유한 기사가 발주를 수주

### 발주 타입
1. **전체발주 (normal)**: 모든 수주자에게 공개
2. **지정발주 (designated)**: 특정 수주자에게만 발주
3. **모임방발주 (group)**: 특정 그룹(모임방) 멤버에게만 공개

---

## 발주건 고유 ID (orderId) 라이프사이클

### 핵심 원칙

**하나의 발주건은 생성부터 완료까지 하나의 고유 `orderId`로 추적됩니다.**

```
orderId = `order-${Date.now()}` (예: "order-1738900000000")
```

### orderId가 추적하는 전체 프로세스

```
[1. 생성]                    orderId 발급
    │                        RegisteredOrder.id = orderId
    │                        registeredOrders[] 에 저장
    │
[2. 매칭]                    같은 orderId로 MyOrder 생성
    │                        MyOrder.id = orderId (동일)
    │                        myOrders[] 에 저장
    │                        registeredOrders[] 에서 matchingStatus = "completed"
    │
[3. 수수료 결제]             orderId로 캐시 홀드
    │                        cash_holds.order_id = orderId
    │                        수주자 포인트 차감 기록에 orderId 참조
    │
[4. 작업일정 관리]           orderId 하위에 workDays[]
    │                        각 workDay.id = `wd-${timestamp}`
    │                        updateWorkDays(orderId, workDays)
    │
[5. 작업일정 수정]           orderId로 원본 조회 & 수정
    │                        수수료 변동 시 orderId로 차감/환불
    │                        updateOrder(orderId, updates) - 발주 정보 동기화
    │
[6. 작업일정 추가]           orderId 하위에 새 workDay 추가
    │                        addActivityLog(orderId, ...)
    │
[7. 사진 저장]              orderId + workDayId로 사진 저장
    │                        savePhotos(orderId, workDayId, type, photos)
    │
[8. 작업 완료]              orderId로 완료 처리
    │                        completeOrder(orderId)
    │
[9. 작업확인서]              orderId + workDayId로 확인서 생성
    │                        updateWorkDayConfirmation(orderId, workDayId, ...)
    │
[10. 활동 로그]             orderId로 전체 이력 추적
    │                        addActivityLog(orderId, log)
    │
[11. 알림]                  모든 알림에 orderId 포함
    │                        Notification.orderId = orderId
    │
[12. 취소/재발주]            orderId로 취소 처리
                             재발주 시 새로운 orderId 발급
```

### orderId 참조 테이블

| 데이터 | 필드명 | 설명 |
|--------|--------|------|
| `RegisteredOrder` | `id` | 발주 등록 시 생성된 고유 ID |
| `MyOrder` | `id` | 매칭 시 RegisteredOrder.id를 그대로 사용 |
| `WorkDay[]` | (부모) | `updateWorkDays(orderId, ...)` 로 접근 |
| `Notification` | `orderId` | 해당 발주건 관련 알림 |
| `ActivityLog[]` | (부모) | `addActivityLog(orderId, ...)` 로 접근 |
| `SavedPhotos` | key | `savedPhotos[orderId][workDayId]` |
| `cash_holds` | `orderId` | 수주자 수수료 홀드 |
| `cash_transactions` | description 내 | 수수료 차감/환불 기록 |

### orderId 기반 Store 메서드 매핑

```typescript
// OrderStore 메서드 - 모두 orderId 기반
registerOrder(data)                          → orderId 반환
updateOrder(orderId, updates)                → 발주 정보 수정
cancelOrder(orderId)                         → 발주 취소
approveMatching(orderId, jobData?)           → 매칭(수주) 처리
requestCancelToOrderer(orderId)              → 취소 요청
directCancel(orderId)                        → 직접 취소
completeOrder(orderId)                       → 작업 완료
updateWorkDays(orderId, workDays)            → 작업일정 업데이트
updateWorkDayConfirmation(orderId, wdId, ..) → 작업확인서 저장
savePhotos(orderId, wdId, type, photos)      → 사진 저장
addActivityLog(orderId, log)                 → 활동 로그
ordererResponse(orderId, response)           → 발주자 응답

// CashStore 메서드 - orderId로 홀드 관리
holdCash(amount, orderId, holdId, totalDays) → 수수료 홀드
releaseHold(holdId)                          → 홀드 해제

// NotificationService - orderId 포함
sendMatchingCompleted(ordererId, orderId, ..) → 매칭 알림
sendWorkEdited(ordererId, orderId, ...)       → 수정 알림
```

### 백엔드 DB 설계 시 orderId 관계

```sql
-- 모든 테이블이 order_id를 외래키로 참조
orders (
  id VARCHAR PRIMARY KEY,     -- orderId (order-1738900000000)
  orderer_id VARCHAR NOT NULL,
  contractor_id VARCHAR,       -- 매칭 후 수주자 ID
  status VARCHAR NOT NULL,
  matching_status VARCHAR NOT NULL,
  ...
)

work_days (
  id VARCHAR PRIMARY KEY,
  order_id VARCHAR REFERENCES orders(id),  -- orderId 참조
  day_number INTEGER,
  ...
)

work_photos (
  id VARCHAR PRIMARY KEY,
  order_id VARCHAR REFERENCES orders(id),  -- orderId 참조
  work_day_id VARCHAR REFERENCES work_days(id),
  ...
)

work_confirmations (
  id VARCHAR PRIMARY KEY,
  order_id VARCHAR REFERENCES orders(id),  -- orderId 참조
  work_day_id VARCHAR REFERENCES work_days(id),
  ...
)

activity_logs (
  id VARCHAR PRIMARY KEY,
  order_id VARCHAR REFERENCES orders(id),  -- orderId 참조
  type VARCHAR,
  message TEXT,
  ...
)

notifications (
  id VARCHAR PRIMARY KEY,
  order_id VARCHAR REFERENCES orders(id),  -- orderId 참조
  target_user_id VARCHAR,
  type VARCHAR,
  ...
)

cash_holds (
  id VARCHAR PRIMARY KEY,
  order_id VARCHAR REFERENCES orders(id),  -- orderId 참조
  user_id VARCHAR,
  amount INTEGER,
  ...
)

fee_transactions (
  id VARCHAR PRIMARY KEY,
  order_id VARCHAR REFERENCES orders(id),  -- orderId 참조
  type VARCHAR,  -- 'initial' | 'additional' | 'refund'
  amount INTEGER,
  reason TEXT,    -- '매칭 수수료', '작업내용 변경 (하차 -> 상·하차)', ...
  ...
)
```

---

## 파일 구조

```
lib/
├── types/
│   └── order.ts          # 모든 타입 정의
├── api/
│   └── order-api.ts      # API 호출 서비스 레이어
├── services/
│   ├── order-service.ts  # 비즈니스 로직 모듈
│   ├── price-service.ts  # 수수료 계산 통합 서비스
│   └── notification-service.ts # 알림 서비스
├── policies/
│   └── matching-policy.ts # 수수료/환불 정책
├── order-store.ts        # Zustand 상태 관리 (Mock 데이터)
├── cash-store.ts         # 캐시/포인트 상태 관리
├── price-store.ts        # 단가표 데이터베이스
├── price-calculator.ts   # 가격 계산 로직
└── price-tables.ts       # 가격표 데이터

components/
├── schedule/
│   └── schedule-tab.tsx  # 일정관리 (작업일정 수정/추가/완료/확인서)
├── order/
│   └── order-tab.tsx     # 발주 등록/수정
└── home/
    └── job-card.tsx      # 발주 목록 카드

docs/
├── ORDER_FLOW.md         # 이 문서
└── BACKEND_INTEGRATION_GUIDE.md # 백엔드 연동 가이드
```

---

## 데이터 모델

### RegisteredOrder (등록된 발주)
```typescript
interface RegisteredOrder extends Job {
  id: string                    // 발주 고유 ID (orderId)
  registeredAt: string          // 등록 시간 (ISO)
  ordererId: string             // 발주자 ID
  feeAmount: number             // 수수료
  designatedUser?: string       // 지정발주 대상자 이름
}
```

### MyOrder (수주한 작업)
```typescript
interface MyOrder extends Job {
  id: string                    // 동일한 orderId (RegisteredOrder.id와 같음)
  status: OrderStatus
  cancelRequestStatus: CancelRequestStatus
  workDays: WorkDay[]           // 작업일 목록
  ordererPhone: string
  siteAddress: string
  sitePhone: string
  fee: number                   // 수수료 (현재 금액, 수정 시 변동 가능)
  feeReceived: number           // 수령한 수수료
  acceptedAt?: string           // 수주 시간
  ordererId: string             // 발주자 ID
  activityLogs?: ActivityLog[]  // 활동 로그
}
```

### WorkDay (작업일)
```typescript
interface WorkDay {
  id: string                    // 작업일 고유 ID (wd-timestamp)
  dayNumber: number             // 일차 (1, 2, 3...)
  date: string                  // 날짜
  workContent: string           // 작업 내용
  workRecord: string            // 작업 기록
  status: "pending" | "completed"
  workTime?: string             // 작업 시간
  unitPrice?: number            // 단가 (만원)
  nightExtension?: number       // 야간 연장 (만원)
  workConfirmation?: {          // 전자작업확인서
    signatureImage: string
    payerInfo: { companyName: string; phone: string }
    signedAt: string
  }
}
```

### 사다리 이삿짐 관련 필드 (Job 인터페이스 내)
```typescript
// Job (RegisteredOrder, MyOrder의 부모)
{
  equipmentType: "ladder"         // 장비 타입
  equipmentSubType: "moving"      // 사다리 이삿짐
  tonnage: string                 // 물량톤수 (예: "5톤짐", "20톤짐")
  workFloors: string              // 층수 (예: "5층", "7층(20m)")
  equipmentOptions: string[]      // ["상차" | "하차" | "상·하차", "5톤짐", ...]
}
```

---

## 발주 프로세스

### 1. 전체발주 (Normal Order)

```
[발주자]                    [시스템]                    [수주자들]
   │                          │                          │
   ├── 발주 정보 입력 ────────>│                          │
   │   (장비, 일시, 장소, 금액) │                          │
   │                          │                          │
   ├── 완료 버튼 클릭 ────────>│                          │
   │                          ├── orderId 생성            │
   │                          ├── RegisteredOrder 저장 ───>│
   │                          │   (id = orderId)          │
   │                          │                          │
   │                          │<── 발주 목록에 표시 ───────┤
   │                          │                          │
   │                          │<── 매칭 승인 클릭 ────────┤
   │                          │                          │
   │                          ├── 포인트 차인/홀드         │
   │                          │   (orderId로 홀드)         │
   │                          │                          │
   │                          ├── MyOrder 생성 ──────────>│
   │                          │   (id = 같은 orderId)     │
   │                          │                          │
   │<── 매칭 완료 알림 ────────┤                          │
   │    (orderId 포함)         │                          │
```

### 2. 지정발주 (Designated Order)

```
[발주자]                    [시스템]                    [지정된 수주자]
   │                          │                          │
   ├── 발주 정보 입력 ────────>│                          │
   ├── 지정발주 선택 ─────────>│                          │
   ├── 수주자 선택 ───────────>│                          │
   │                          │                          │
   ├── 완료 버튼 클릭 ────────>│                          │
   │                          ├── orderId 생성            │
   │                          ├── RegisteredOrder 저장 ───>│
   │                          ├── 지정발주 알림 ──────────>│
   │                          │   (orderId 포함)           │
   │                          │                          │
   │                          │<─────── 수락/거절 ────────┤
   │                          │                          │
   │   [수락 시]               │                          │
   │                          ├── 같은 orderId로 매칭 ───>│
   │<── 매칭 완료 알림 ────────┤                          │
   │                          │                          │
   │   [거절(전체발주 전환) 시] │                          │
   │                          ├── 같은 orderId 유지,      │
   │                          │   전체발주로 전환 ────────>│
   │                          │                          │
   │   [거절(재발주 안함) 시]   │                          │
   │                          ├── orderId 만료 ──────────>│
   │                          │                          │
```

### 3. 모임방발주 (Group Order)

```
[발주자]                    [시스템]                    [모임방 멤버들]
   │                          │                          │
   ├── 발주 정보 입력 ────────>│                          │
   ├── 모임방 선택 ───────────>│                          │
   │                          │                          │
   ├── 완료 버튼 클릭 ────────>│                          │
   │                          ├── orderId 생성            │
   │                          ├── RegisteredOrder 저장 ───>│
   │                          │   (groupId, groupName)    │
   │                          │                          │
   │                          │<── 모임방 탭에서 확인 ─────┤
   │                          │                          │
   │                          │<── 매칭 승인 클릭 ────────┤
   │                          │                          │
   │                          ├── 같은 orderId로 매칭 ───>│
   │                          │                          │
```

---

## 수주 프로세스

### 수주 조건
1. 발주가 `pending` 상태
2. 지정발주가 아니거나, 지정된 수주자 본인
3. 본인이 등록한 발주가 아님
4. 충분한 캐시 포인트 보유

### 수주 후 작업 흐름

```
[수주자]                    [시스템]                    [발주자]
   │                          │                          │
   ├── 매칭 승인 ─────────────>│                          │
   │                          ├── MyOrder 생성            │
   │                          │   (id = orderId)          │
   │                          │   (status: working)       │
   │                          │                          │
   │<── 내작업 목록에 표시 ─────┤                          │
   │                          │                          │
   ├── 현장 도착 ─────────────>│                          │
   │                          ├── 활동 로그 기록           │
   │                          │   (orderId 기반)           │
   │                          │                          │
   ├── 작업일정 수정 ─────────>│                          │
   │   (층수/톤수/작업내용 등)  │                          │
   │                          ├── 수수료 변동 계산         │
   │                          ├── 포인트 차감/환불          │
   │                          ├── 발주 정보 동기화         │
   │                          │   (orderId로 updateOrder)  │
   │                          │                          │
   ├── 작업 완료 ─────────────>│                          │
   │                          ├── WorkDay 완료 처리        │
   │                          │   (orderId 기반)           │
   │                          │                          │
   ├── 전자작업확인서 요청 ────>│                          │
   │                          ├── 서명 요청 알림 ─────────>│
   │                          │   (orderId 포함)           │
   │                          │                          │
   │                          │<── 서명 완료 ─────────────┤
   │                          │                          │
   │<── 서명 완료 알림 ────────┤                          │
   │                          │                          │
   │   [모든 작업일 완료 시]    │                          │
   │                          ├── completeOrder(orderId)  │
   │                          │   (status: completed)     │
   │                          │                          │
```

---

## 작업일정 수정 프로세스

### 스카이 장비 수정

스카이 장비는 단가/야간연장만 수정 가능:
```
작업시간(하루/반나절) → unitPrice 변경
야간연장 → nightExtension 변경
→ 수수료 = (unitPrice + nightExtension) * 10000 * 10% + SKY_TIER_FEE[tier]
```

### 사다리 이삿짐 수정

사다리 이삿짐은 층수/물량톤수/작업내용을 수정 가능:

```
[수정 가능 항목]
├── 층수: 2층~25층 드롭다운 선택 (7층 이상은 m 표기)
├── 물량톤수: 1톤짐~20톤짐 드롭다운 선택
└── 작업내용: 상차 | 하차 | 상·하차 (상·하차는 금액 2배)

[수정 시 처리 흐름]
1. 사용자가 값 변경
2. 가격 자동 재계산: calculateLadderMovingPrice(floor, tonnage, isLoadUnload)
3. 수수료 변동 내역 실시간 표시 (항목별 상세 + 산출 근거)
4. "수정하기" 클릭
5. 수수료 증가 시 → "수수료 추가 결제 안내" 팝업 → 포인트 차감
   수수료 감소 시 → "수수료 환불 안내" 팝업 → 포인트 환불
6. 발주 정보 동기화 (orderId로 RegisteredOrder + MyOrder 모두 업데이트)
```

### 사다리 현장 수정

사다리 현장은 층수/작업시간을 수정 가능:

```
[수정 가능 항목]
├── 층수: ladderFloorData 기반 드롭다운 (2층~25층, 높이 포함 표기)
└── 작업시간: 1시간 | 2시간 | 3시간 | 반나절 | 하루 | ...(5~12시간 팝업)

[수정 시 처리 흐름]
1. 사용자가 층수 또는 작업시간 변경
2. 가격 자동 재계산: findLadderPriceEntry(floor) → onSite 단가 조회
3. 수수료 변동 내역 실시간 표시 (층수/작업시간 변동 상세 + 산출 근거)
4. "수정하기" 클릭
5. 수수료 증가/감소에 따라 추가 결제 또는 환불 처리
6. 발주 정보 동기화 (orderId로 workFloors 업데이트)

[작업시간 UI]
- 기본 버튼: 1시간, 2시간, 3시간, 반나절, 하루
- "..." 버튼: 클릭 시 5~12시간 선택 팝업 (4x2 그리드)
- 선택된 확장 시간은 "..." 대신 해당 시간 표시 (예: "7시간")
```

### 수수료 변동 내역 상세 표시

수정 모달 하단에 항목별 변동 내역과 수수료 산출 근거가 표시됩니다:

```
┌──────────────────────────────────────────┐
│ 수수료 변동 내역                           │
│                                          │
│ 기존 수수료                    40,000원   │
│   37,000원 (10%) + 3,000원 (이삿짐)      │
│ 변경 수수료                    55,000원   │
│   52,000원 (10%) + 3,000원 (이삿짐)      │
│ ──────────────────────────────           │
│ 변동 상세                                │
│ 층수 변경 (6층 → 8층)          +1,000원   │
│ 물량톤수 변경 (20톤짐 → 10톤짐) -12,000원  │
│ 작업내용 변경 (하차 → 상·하차)  +26,000원  │
│ ──────────────────────────────           │
│ 추가 결제액                   +15,000원   │
│ (또는 환불 예정액              -XX,XXX원)  │
└──────────────────────────────────────────┘
```

**수수료 산출 근거**: 기존/변경 수수료 금액 아래에 `기본수수료(10%) + 유형별추가(이삿짐/현장)`의 산출 분해를 표시합니다. 사다리 장비 유형일 때만 표시되며, `FeePolicy.BASE_RATE`와 `FeePolicy.LADDER_TYPE_FEE`를 참조합니다.

### 수정 후 데이터 동기화 (orderId 기반)

```typescript
// 1. workDays 업데이트
updateWorkDays(orderId, updatedWorkDays)

// 2. 사다리 이삿짐: 발주 정보 동기화
updateOrder(orderId, {
  tonnage: newTonnage,         // "1톤짐"
  workFloors: newFloor,        // "7층"  
  equipmentOptions: newOpts,   // ["상·하차", "1톤짐", ...]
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
  message: `${dayNumber}일차 작업일정 수정`,
  details: `층수: ${floor}, 톤수: ${tonnage}, 작업: ${workType}`,
})

// 5. 발주자에게 알림
NotificationService.sendWorkEdited(ordererId, orderId, ...)
```

---

## 수수료 변동 처리

> **참고**: 포인트 충전/차감/홀드/정산의 전체 흐름은 [포인트 시스템 통합 문서](./POINT_FLOW.md)를 참조하세요.
> 수수료 변동에 따른 포인트 플러스/마이너스 요인과 홀드 시스템 상세가 정리되어 있습니다.

### 수수료 계산 공식 (공통)

모든 수수료 계산은 `calculateScheduleAddFee()` 함수를 통해 통합 처리됩니다:

```typescript
// lib/policies/matching-policy.ts
function calculateScheduleAddFee(
  unitPrice: number,           // 단가 (만원)
  nightExtension: number = 0,  // 야간연장 (만원)
  equipmentInfo?: { type: "sky" | "ladder"; subType?: string }
): number {
  const totalAmount = (unitPrice + nightExtension) * 10000  // 만원 → 원
  const baseFee = Math.round(totalAmount * FeePolicy.BASE_RATE)  // 10%
  
  // 장비 유형별 추가 수수료
  let typeFee = 0
  if (equipmentInfo?.type === "ladder") {
    typeFee = subType === "onSite" 
      ? FeePolicy.LADDER_TYPE_FEE.onsite   // 5,000원
      : FeePolicy.LADDER_TYPE_FEE.moving   // 3,000원
  }
  // 스카이는 별도 calculateSkyFee() 사용 (등급별 추가)
  
  return baseFee + typeFee
}
```

### 수수료 증가 (추가 결제)

작업내용 변경(하차→상·하차), 층수 증가, 물량톤수 증가 등으로 금액이 올라가면:

```
[확인 팝업]                  [결과 팝업]
┌─────────────────────┐     ┌─────────────────────┐
│ 수수료 추가 결제 안내  │     │      (체크 아이콘)    │
│                     │     │                     │
│ 기존 수수료  36,000원│     │ 수수료 추가 결제 완료  │
│ 변경 수수료  72,000원│     │                     │
│ 추가 결제액 +36,000원│     │ 36,000원이 포인트에서 │
│ 내 포인트 1,665,000원│     │ 추가 결제되었습니다.   │
│                     │     │                     │
│ 수정 시 포인트에서    │     │    [확인]             │
│ 36,000원이 추가      │     └─────────────────────┘
│ 결제됩니다.           │
│                     │
│ [취소] [결제하고 수정] │
└─────────────────────┘
```

### 수수료 감소 (환불)

층수 감소, 물량톤수 감소, 작업내용 변경(상·하차→하차) 등으로 금액이 내려가면:

```
[확인 팝업]                  [결과 팝업]
┌─────────────────────┐     ┌─────────────────────┐
│ 수수료 환불 안내      │     │      (체크 아이콘)    │
│                     │     │                     │
│ 기존 수수료  72,000원│     │ 수수료 환불 완료       │
│ 변경 수수료  36,000원│     │                     │
│ 환불 예정액 -36,000원│     │ 36,000원이 포인트로    │
│                     │     │ 환불되었습니다.        │
│ 수정 시 36,000원이   │     │                     │
│ 포인트로 환불됩니다.  │     │    [확인]             │
│                     │     └─────────────────────┘
│ [취소] [환불받고 수정] │
└─────────────────────┘
```

### 수수료 변동 API (백엔드)

```
POST /api/orders/:orderId/fee-adjustment
{
  "type": "additional" | "refund",
  "amount": 36000,
  "reason": "작업내용 변경 (하차 → 상·하차)",
  "details": {
    "originalFee": 40000,         // 기존 수수료 (baseFee + typeFee 포함)
    "newFee": 55000,              // 변경 수수료 (baseFee + typeFee 포함)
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
}

Response:
{
  "success": true,
  "newBalance": 1317000,
  "transactionId": "tx-1738900000000"
}
```

---

## 취소 프로세스

### 1. 발주자 취소 (매칭 전)

```
[발주자]                    [시스템]
   │                          │
   ├── 발주 취소 요청 ────────>│
   │                          ├── cancelOrder(orderId)
   │                          ├── registeredOrders에서 삭제
   │                          │
```

### 2. 수주자 취소 요청 (매칭 후)

```
[수주자]                    [시스템]                    [발주자]
   │                          │                          │
   ├── 취소 요청 ─────────────>│                          │
   │                          ├── requestCancelToOrderer(orderId)
   │                          ├── cancelRequestStatus:    │
   │                          │   requested ─────────────>│
   │                          │                          │
   │                          ├── 취소 요청 알림 ─────────>│
   │                          │   (orderId 포함)           │
   │                          │                          │
   │                          │<── 승인/거절 ─────────────┤
   │                          │   ordererResponse(orderId, resp)
   │                          │                          │
   │   [승인 시]               │                          │
   │<── 취소 승인 알림 ────────┤                          │
   │                          ├── MyOrder 삭제 (orderId)  │
   │                          │                          │
   │   [승인+재발주 시]         │                          │
   │                          ├── 기존 orderId 만료       │
   │                          ├── 새 orderId로 재등록 ───>│
   │                          │                          │
   │   [거절 시]               │                          │
   │<── 취소 거절 알림 ────────┤                          │
   │                          │                          │
   │   [1분 경과 시 자동 거절]  │                          │
   │<── 취소 거절 알림 ────────┤                          │
   │                          │                          │
```

### 3. 수주자 직접 취소 (수수료 포기)

```
[수주자]                    [시스템]                    [발주자]
   │                          │                          │
   ├── 직접 취소 ─────────────>│                          │
   │   (수수료 포기 동의)       │                          │
   │                          ├── directCancel(orderId)   │
   │                          │                          │
   │   [부분 완료 시]           │                          │
   │                          ├── 완료된 작업일만 유지     │
   │                          │   status: partial_cancelled│
   │                          │                          │
   │   [미완료 시]              │                          │
   │                          ├── MyOrder 삭제 (orderId)  │
   │                          │                          │
   │                          ├── 취소 알림 + 재발주 옵션 ─>│
   │                          │   (orderId 포함)           │
   │                          │                          │
   │                          │<── 재발주 선택 ───────────┤
   │                          │                          │
   │                          ├── 새 orderId로 재등록     │
   │                          │   (미완료 일차만)          │
   │                          │                          │
```

---

## API 엔드포인트

### 발주 API
| Method | Endpoint | 설명 | orderId 사용 |
|--------|----------|------|-------------|
| POST | /api/orders | 발주 등록 | orderId 생성 반환 |
| GET | /api/orders/:orderId | 발주 상세 조회 | orderId로 조회 |
| PATCH | /api/orders/:orderId | 발주 수정 | orderId로 수정 |
| DELETE | /api/orders/:orderId | 발주 취소 | orderId로 취소 |

### 매칭 API
| Method | Endpoint | 설명 | orderId 사용 |
|--------|----------|------|-------------|
| POST | /api/orders/:orderId/match | 매칭 승인 (수주) | orderId로 매칭 |
| POST | /api/orders/:orderId/match/response | 지정발주 응답 | orderId로 응답 |
| GET | /api/orders/my/contracted | 내 수주 목록 | orderId 포함 |

### 작업 API
| Method | Endpoint | 설명 | orderId 사용 |
|--------|----------|------|-------------|
| GET | /api/orders/:orderId/workdays | 작업일정 조회 | orderId로 조회 |
| POST | /api/orders/:orderId/workdays | 작업일정 추가 | orderId에 추가 |
| PUT | /api/orders/:orderId/workdays/:dayId | 작업일정 수정 | orderId+dayId |
| DELETE | /api/orders/:orderId/workdays/:dayId | 작업일정 삭제 | orderId+dayId |
| POST | /api/orders/:orderId/workdays/:dayId/complete | 작업 완료 | orderId+dayId |
| POST | /api/orders/:orderId/fee-adjustment | 수수료 변동 | orderId로 정산 |

### 사진/확인서 API
| Method | Endpoint | 설명 | orderId 사용 |
|--------|----------|------|-------------|
| POST | /api/orders/:orderId/workdays/:dayId/arrival-photos | 현장도착 사진 | orderId+dayId |
| POST | /api/orders/:orderId/workdays/:dayId/work-photos | 작업사진 | orderId+dayId |
| POST | /api/orders/:orderId/workdays/:dayId/confirmation | 작업확인서 | orderId+dayId |
| POST | /api/orders/:orderId/confirmations/:confId/sign | 확인서 서명 | orderId+confId |

### 취소 API
| Method | Endpoint | 설명 | orderId 사용 |
|--------|----------|------|-------------|
| POST | /api/orders/:orderId/cancel/request | 취소 요청 | orderId로 요청 |
| POST | /api/orders/:orderId/cancel/response | 취소 응답 (발주자) | orderId로 응답 |
| POST | /api/orders/:orderId/cancel/direct | 직접 취소 | orderId로 취소 |

### 활동로그/알림 API
| Method | Endpoint | 설명 | orderId 사용 |
|--------|----------|------|-------------|
| GET | /api/orders/:orderId/activity-logs | 활동로그 조회 | orderId로 조회 |
| GET | /api/notifications | 알림 목록 | 각 알림에 orderId 포함 |

### 포인트 API
| Method | Endpoint | 설명 | orderId 사용 |
|--------|----------|------|-------------|
| POST | /api/cash/holds | 홀드 생성 | orderId로 홀드 |
| DELETE | /api/cash/holds/:holdId | 홀드 해제 | holdId (orderId 참조) |
| POST | /api/cash/holds/:holdId/confirm | 홀드 확정 | holdId (orderId 참조) |

---

## 백엔드 연동 가이드

### 1. API 모드 전환

`lib/api/order-api.ts` 파일에서:

```typescript
// 개발 환경 (로컬 store 사용)
const USE_MOCK_API = true

// 프로덕션 환경 (실제 API 호출)
const USE_MOCK_API = false
const API_BASE_URL = "https://api.example.com"
```

### 2. 인증 토큰 추가

```typescript
async function apiRequest<T>(endpoint: string, options: RequestInit = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${getAuthToken()}`,
      ...options.headers,
    },
  })
}
```

### 3. orderId 기반 API 호출 예시

```typescript
// 발주 등록 → orderId 반환
const orderId = await OrderApi.createOrder(data)

// 매칭(수주) → 같은 orderId 사용
await OrderApi.approveMatching(orderId)

// 작업일정 수정 → orderId로 업데이트
await OrderApi.updateWorkDays(orderId, workDays)

// 수수료 변동 → orderId로 정산
await OrderApi.adjustFee(orderId, { type: "additional", amount: 36000 })

// 활동 로그 → orderId로 기록
await OrderApi.addActivityLog(orderId, { type: "work_edit", message: "..." })

// 작업확인서 → orderId + workDayId
await OrderApi.createConfirmation(orderId, workDayId, confirmationData)
```

### 4. 실시간 알림 (WebSocket)

```typescript
const ws = new WebSocket("wss://api.example.com/ws/notifications")

ws.onmessage = (event) => {
  const notification = JSON.parse(event.data)
  // 모든 알림에 orderId 포함
  console.log(notification.orderId) // "order-1738900000000"
  useOrderStore.getState().addNotification(notification)
}
```

---

## 상태 다이어그램

### 발주 상태 (matchingStatus)
```
pending ──────┬──> completed (매칭 완료) ──> orderId가 MyOrder로 이관
              │
              ├──> cancelled (발주자 취소) ──> orderId 만료
              │
              └──> expired (만료) ──> orderId 만료
```

### 작업 상태 (status)
```
pending ──> matched ──> working ──┬──> completed (완료) ──> orderId 정산 완료
                                  │
                                  ├──> cancelled (취소) ──> orderId 취소 처리
                                  │
                                  └──> partial_cancelled (부분 취소)
                                       ──> 완료된 작업일만 orderId 유지
```

### 취소 요청 상태 (cancelRequestStatus)
```
none ──> requested ──┬──> approved (승인) ──> orderId 취소, 재발주 시 새 orderId
                     │
                     └──> rejected (거절) ──> orderId 유지, 작업 계속
```
