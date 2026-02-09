# 수수료 체계 (Fee System)

> jangbigo-v2 프로젝트의 수수료 계산, 차감, 환불 전체 흐름을 정리한 문서

---

## 1. 수수료 설정값 (fee_settings)

DB 테이블 `fee_settings`에 key-value로 저장. 시드 데이터: `lib/db/seed.ts`

| key | 값 | 설명 |
|-----|------|------|
| `BASE_RATE` | `0.1` | 기본 수수료율 (10%) |
| `SKY_NEW` | `20,000` | 스카이 신단가 추가 수수료 (원) |
| `SKY_MID` | `10,000` | 스카이 중단가 추가 수수료 (원) |
| `SKY_OLD` | `0` | 스카이 구단가 추가 수수료 (원) |
| `LADDER_ONSITE` | `5,000` | 사다리 현장 추가 수수료 (원) |
| `LADDER_MOVING` | `3,000` | 사다리 이삿짐 추가 수수료 (원) |
| `REFUND_RATE_24H` | `1.0` | 24시간 전 취소 환불률 (100%) |
| `REFUND_RATE_12H` | `0.5` | 12시간 전 취소 환불률 (50%) |
| `REFUND_RATE_UNDER_12H` | `0.0` | 12시간 이내 취소 환불률 (0%) |
| `MIN_HOLD_AMOUNT` | `10,000` | 최소 홀드 금액 (원) |

---

## 2. 수수료 계산 공식

### 2-1. 전체발주 수수료

```
총 수수료 = 기본 수수료 + 추가 수수료
```

| 항목 | 계산 |
|------|------|
| **기본 수수료** | `금액(원) × BASE_RATE(0.1)` |
| **추가 수수료 (스카이)** | 등급에 따라 `SKY_NEW` / `SKY_MID` / `SKY_OLD` |
| **추가 수수료 (사다리)** | 유형에 따라 `LADDER_ONSITE` / `LADDER_MOVING` |

#### 스카이 등급 판정 기준

스카이 단가표(`sky_price_table`)의 `gradeThresholds`로 등급 결정:

| 등급 | 조건 | 추가 수수료 |
|------|------|-------------|
| 구단가 (old) | `가격 ≤ maxOld` | 0원 |
| 중단가 (mid) | `maxOld < 가격 ≤ maxMid` | 10,000원 |
| 신단가 (new) | `가격 > maxMid` | 20,000원 |

- 야간/심야 할증 시 `gradeThresholds`에 배율 적용 후 판정
- 배율 = `(주간시간×1.0 + 야간시간×1.5 + 심야시간×2.0) / 총시간`

#### 계산 예시

> 스카이 5톤 45M, 반나절(4시간), 금액 50만원, 신단가

```
기본 수수료  = 500,000 × 0.1 = 50,000원
추가 수수료  = SKY_NEW       = 20,000원
총 수수료    =                 70,000원
```

> 사다리 현장, 1시간, 금액 12만원

```
기본 수수료  = 120,000 × 0.1 =  12,000원
추가 수수료  = LADDER_ONSITE  =   5,000원
총 수수료    =                   17,000원
```

### 2-2. 모임방 수수료

모임방은 `group_matching_rules.feeTable` (JSONB)에 개별 수수료 설정 가능:

```json
{ "ratePercent": 8, "fixedAmount": 5000 }
```

| 항목 | 계산 |
|------|------|
| **비율 수수료** | `금액(원) × (ratePercent / 100)` |
| **고정 수수료** | `fixedAmount` (원) |
| **총 수수료** | `비율 수수료 + 고정 수수료` |

- `feeTable`이 없으면 전체발주와 동일하게 `BASE_RATE(10%)` 적용

### 2-3. 작업일정 추가/수정 수수료

다일 작업 시 일정 추가 시에도 수수료 발생:

```
수수료 = (단가 + 야간연장) × 10,000 × BASE_RATE + 유형별 추가
```

- 사다리 현장: `+ LADDER_ONSITE`
- 사다리 이삿짐: `+ LADDER_MOVING`
- 스카이: 유형별 추가 없음

---

## 3. 수수료 차감 흐름

### 3-1. 수주 승인 시 (`matching-service.ts: approveMatching`)

```
발주 등록 → 수주자 수주 버튼 클릭 → 수수료 계산 → 캐시 차감 → 캐시 홀드 생성
```

1. `calculateFee()` → 수수료 계산
2. `deductFee()` → `cash_transactions`에 `-수수료` 기록 (type: `matching_use`)
3. `held_cash` 생성 → 수수료 금액을 일별로 분할 홀드
   - `amount`: 총 수수료
   - `perDayAmount`: `총 수수료 / 작업일수`
   - `totalDays`: 작업일수
   - `completedDays`: 0 (시작)

### 3-2. 작업일 추가 시 (`work-service.ts: addWorkDay`)

1. `calculateScheduleAddFee()` → 추가 수수료 계산
2. `cash_transactions`에 `-수수료` 기록
3. `held_cash` 업데이트 → `totalDays +1`, `amount += 추가수수료`

### 3-3. 작업 완료 시 (`work-service.ts: updateWorkDayConfirmation`)

1. 전자작업확인서 서명 → `workDay` 상태 `completed`
2. `held_cash.completedDays +1`
3. 전체 완료 시 → `held_cash.status = "fully_released"`, `order.status = "completed"`

---

## 4. 환불 정책 (5가지 취소 유형)

`calculateRefund()` 함수 (`fee-service.ts`)

### 4-1. 직접 취소 (`direct_cancel`)

> 수주자가 수수료를 포기하고 직접 취소

| 대상 | 금액 |
|------|------|
| 수주자 환불 | 0원 (수수료 몰수) |
| 발주자 환불 | 수수료 전액 |
| 플랫폼 수수료 | 0원 |

- 부분 완료 시에도 수주자 수수료 전액 몰수
- 발주자에게 재발주 옵션 알림

### 4-2. 발주자 요청 취소 (`orderer_request_cancel`)

> 발주자가 취소 요청

| 대상 | 금액 |
|------|------|
| 수주자 환불 | 수수료 전액 |
| 발주자 환불 | 0원 |
| 플랫폼 수수료 | 0원 |

### 4-3. 합의 취소 (`mutual_cancel`)

> 수주자 취소 요청 → 발주자 승인

| 대상 | 금액 |
|------|------|
| 수주자 환불 | 수수료 전액 |
| 발주자 환불 | 0원 |
| 플랫폼 수수료 | 0원 |

- 합의 취소 후 재발주 가능

### 4-4. 부분 취소 (`partial_cancel`)

> 다일 작업 중 일부 완료 후 취소

| 항목 | 계산 |
|------|------|
| 일일 수수료 | `총 수수료 / 총 작업일수` |
| 사용 수수료 | `일일 수수료 × 완료일수` |
| 환불 금액 | `총 수수료 - 사용 수수료` |

| 대상 | 금액 |
|------|------|
| 수주자 환불 | 미완료분 수수료 |
| 발주자 환불 | 0원 |
| 플랫폼 수수료 | 완료분 수수료 |

### 4-5. 작업일정 삭제 (`schedule_delete`)

> 추가 작업일정(2일차~) 삭제

| 대상 | 금액 |
|------|------|
| 수주자 환불 | 해당 일차 수수료 전액 |
| 발주자 환불 | 0원 |
| 플랫폼 수수료 | 0원 |

- 패널티 없음
- 1일차는 삭제 불가

---

## 5. 취소 프로세스 흐름

```
수주자: 취소 버튼 클릭
  ├── "직접 취소 (수수료 포기)" → directCancel()
  │     └── 수수료 몰수, 발주자 환불, 재발주 알림
  │
  └── "발주자에게 취소 요청" → requestCancelToOrderer()
        └── 발주자 응답 대기
              ├── 승인 → ordererResponse("approve")
              │     └── 수주자 전액 환불 (합의 취소)
              ├── 승인 + 재발주 → ordererResponse("auto_reorder")
              │     └── 수주자 전액 환불 + 발주 재등록
              └── 거절 → ordererResponse("reject")
                    └── 작업 계속 진행
```

---

## 6. API 엔드포인트

| Method | Path | 설명 | 인증 |
|--------|------|------|------|
| POST | `/api/prices/fee` | 전체발주/모임방 수수료 계산 | 불필요 |
| POST | `/api/groups/[groupId]/fee` | 모임방 수수료 계산 | 필요 |

### POST /api/prices/fee

**Request Body:**
```json
{
  "amountInWon": 500000,
  "equipmentType": "sky",
  "equipment": "5톤",
  "length": 45,
  "hours": 4,
  "arrivalTime": "08:00",
  "groupId": null,
  "workType": null
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "fee": {
      "baseFee": 50000,
      "additionalFee": 20000,
      "totalFee": 70000,
      "tier": "new"
    }
  }
}
```

### POST /api/groups/[groupId]/fee

**Request Body:**
```json
{
  "amountInWon": 500000
}
```

---

## 7. 코드 구조

```
lib/
├── db/schema/prices.ts          # fee_settings 테이블 스키마
├── db/seed.ts                   # 수수료 시드 데이터 (10행)
├── services/
│   ├── fee-service.ts           # 수수료 계산 핵심 로직
│   │   ├── calculateFee()           - 전체발주 수수료
│   │   ├── calculatePublicFee()     - 전체발주 미리보기 (등급 자동판정)
│   │   ├── calculateGroupFee()      - 모임방 수수료
│   │   ├── calculateRefund()        - 환불 계산 (5가지 유형)
│   │   └── calculateScheduleAddFee() - 작업일정 추가 수수료
│   ├── matching-service.ts      # 수주 승인 시 수수료 차감/홀드
│   ├── work-service.ts          # 작업일 추가/삭제 시 수수료 처리
│   └── price-service.ts         # 단가 계산 + 등급 판정
├── api/validation.ts            # feeSchema, groupFeeSchema
app/api/
├── prices/fee/route.ts          # POST /api/prices/fee
└── groups/[groupId]/fee/route.ts # POST /api/groups/[groupId]/fee
hooks/
├── use-prices.ts                # 프론트 수수료 API 호출
└── use-groups.ts                # 모임방 수수료 API 호출
components/
├── order/order-tab.tsx          # 발주 화면 수수료 표시
└── schedule/schedule-tab.tsx    # 작업일정 수수료 계산/표시
```

---

## 8. 캐시 흐름 요약

```
[수주자 캐시]
     │
     ├─ 수주 승인 ──→ -수수료 (cash_transactions: matching_use)
     │                     └→ held_cash 생성 (status: held)
     │
     ├─ 작업일 추가 ─→ -추가수수료 (cash_transactions: matching_use)
     │                     └→ held_cash 업데이트 (totalDays+1)
     │
     ├─ 작업일 완료 ─→ held_cash.completedDays+1
     │                     └→ 전체완료 시 status: fully_released
     │
     ├─ 직접 취소 ──→ 수수료 몰수 (환불 없음)
     │                     └→ 발주자에게 수수료 환불
     │
     ├─ 합의 취소 ──→ +수수료 전액 (cash_transactions: matching_refund)
     │                     └→ held_cash.status: refunded
     │
     └─ 일정 삭제 ──→ +해당일 수수료 (cash_transactions: matching_refund)
                           └→ held_cash 금액/일수 감소
```
