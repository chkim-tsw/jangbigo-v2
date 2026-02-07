# 포인트 시스템 통합 문서

## 목차
1. [포인트 시스템 개요](#포인트-시스템-개요)
2. [포인트 구조](#포인트-구조)
3. [포인트 플러스(+) 요인](#포인트-플러스-요인)
4. [포인트 마이너스(-) 요인](#포인트-마이너스-요인)
5. [발주-수주-작업 포인트 흐름](#발주-수주-작업-포인트-흐름)
6. [홀드 시스템](#홀드-시스템)
7. [수수료 계산 공식](#수수료-계산-공식)
8. [포인트 통합 관리 (관리자)](#포인트-통합-관리-관리자)
9. [거래 유형 및 상태 정의](#거래-유형-및-상태-정의)
10. [파일 구조 및 코드 참조](#파일-구조-및-코드-참조)
11. [백엔드 연동 가이드](#백엔드-연동-가이드)

---

## 포인트 시스템 개요

장비GO 포인트(캐시)는 발주/수주 거래의 수수료 결제 수단입니다. 회원은 포인트를 충전하고, 수주 시 수수료로 차감되며, 발주 매칭 후 작업 완료까지 홀드(잠금)됩니다.

```
포인트 = 전체 포인트 (totalCash)
       = 사용 가능 포인트 (availableCash) + 홀드 포인트 (holdCash)
```

---

## 포인트 구조

### 사용자별 포인트 구성

```
┌──────────────────────────────────────┐
│  전체 포인트: 1,339,000P             │
│  ├── 홀드:     30,000P               │
│  └── 가용:  1,309,000P               │
│                                      │
│  가용 = 전체 - 홀드                   │
│  출금 가능 = 가용 포인트               │
└──────────────────────────────────────┘
```

| 항목 | 설명 | 사용 가능 여부 |
|------|------|-------------|
| 전체 (totalCash) | 충전 총액 - 출금 총액 | - |
| 홀드 (holdCash) | 수주 후 작업 완료 전까지 잠긴 금액 | 사용/출금 불가 |
| 가용 (availableCash) | 전체 - 홀드 | 수주/출금/결제 가능 |

### 포인트 사용 제약

- **수주 시**: `가용 >= 수수료` 여야 수주 가능
- **출금 시**: `가용 >= 출금 요청액` 여야 출금 가능
- **발주 수정 (추가 결제)**: `가용 >= 추가 수수료` 여야 수정 가능

---

## 포인트 플러스(+) 요인

포인트가 증가하는 경우:

| # | 요인 | 트랜잭션 유형 | 설명 | 주체 |
|---|------|------------|------|------|
| 1 | **충전** | `charge` | 가상계좌 입금, CMS 자동이체 | 본인 |
| 2 | **발주 매칭 후 작업 완료** | `matching_release` | 수주자 수수료가 홀드 해제 → 플랫폼 정산 | 시스템 |
| 3 | **관리자 수동 충전** | `charge` | 포인트 통합관리에서 관리자가 직접 충전 | 관리자 |
| 4 | **매칭 취소 환불** | `matching_refund` | 발주 취소 시 홀드된 수수료 전액 환불 | 시스템 |
| 5 | **부분 환불** | `partial_refund` | 다일 작업 부분 취소 시 미완료 일수분 환불 | 시스템 |
| 6 | **작업 수정 환불** | `charge` | 작업 수정으로 수수료 감소 시 차액 환불 | 시스템 |
| 7 | **이벤트 보상** | `charge` | 이벤트/프로모션 보상 포인트 | 관리자 |

### 충전 경로

```
[사용자 충전]
├── 가상계좌 입금 → 자동 감지 (5~10분) → 포인트 반영
├── CMS 자동이체 → 정기 결제일에 자동 충전
└── 입금 확인 요청 → 관리자 승인 → 포인트 반영

[관리자 충전]
└── 포인트 통합관리 → 충전관리 → 금액/사유 입력 → 충전하기
```

---

## 포인트 마이너스(-) 요인

포인트가 감소하는 경우:

| # | 요인 | 트랜잭션 유형 | 설명 | 주체 |
|---|------|------------|------|------|
| 1 | **수주 (수수료 차감)** | `matching_use` | 수주 확정 시 수수료 즉시 차감 | 수주자 |
| 2 | **출금** | `withdraw` | 가용 포인트 출금 | 본인 |
| 3 | **관리자 수동 차감** | `withdraw` | 포인트 통합관리에서 관리자가 직접 차감 | 관리자 |
| 4 | **작업 수정 추가 결제** | `withdraw` | 작업 수정으로 수수료 증가 시 차액 추가 차감 | 발주자 |

### 수주 시 수수료 차감 규칙

```
[수주 확정 시점]
수주자의 가용 포인트에서 수수료 즉시 차감
→ totalCash 감소
→ availableCash 감소
→ 차감된 금액은 플랫폼 수익으로 처리
```

---

## 발주-수주-작업 포인트 흐름

### 전체 흐름도

```
[1. 충전]
발주자 A: 가상계좌 입금 → 포인트 충전 (+1,000,000P)
수주자 B: 가상계좌 입금 → 포인트 충전 (+500,000P)

     ↓

[2. 발주 등록]
발주자 A: 발주 등록 (금액: 55만원, 수수료: 58,000원)
→ 포인트 변동 없음 (발주 등록만으로는 차감 안 됨)

     ↓

[3. 수주 확정 (매칭)]
수주자 B: 수주 확정
→ 수주자 B: 수수료 즉시 차감 (-58,000P)  ← matching_use
→ 발주자 A: 포인트 변동 없음

     ↓                                    ┌─────────────────────┐
                                           │   홀드 없음          │
[4. 작업 진행]                              │   수주자는 이미 차감  │
1일차 작업 완료 → 상태만 업데이트             │   발주자는 포인트와    │
2일차 작업 완료 → 상태만 업데이트             │   무관 (직접 결제)     │
                                           └─────────────────────┘
     ↓

[5. 전체 작업 완료]
→ 발주건 상태: "completed"
→ 수수료는 이미 수주 시점에 차감 완료

     ↓

[6. 정산]
→ 플랫폼: 수수료 수익 확정 (fee_received)
```

### 발주자 포인트 흐름 (수수료 관점)

```
┌─────────────────────────────────────────────────────────────┐
│ 발주자는 수수료와 직접적인 포인트 관계가 없습니다.              │
│                                                             │
│ 발주자의 포인트는 다음 경우에만 변동:                           │
│ ├── [작업 수정 시] 수수료 증가 → 추가 결제 (-차액)             │
│ ├── [작업 수정 시] 수수료 감소 → 환불 (+차액)                  │
│ ├── [작업일정 추가 시] 신규 수수료 → 차감 (-수수료)            │
│ └── [작업일정 삭제 시] 기존 수수료 → 환불 (+수수료)            │
│                                                             │
│ * 발주 등록 시점에는 포인트 차감 없음                           │
│ * 금액 결제는 싸인/직수/현수/카드 등 별도 방식으로 처리          │
└─────────────────────────────────────────────────────────────┘
```

### 수주자 포인트 흐름

```
┌─────────────────────────────────────────────────────────────┐
│ 수주자가 수수료의 유일한 지불 주체입니다.                       │
│                                                             │
│ [수주 확정 시]                                                │
│ └── 가용 포인트에서 수수료 즉시 차감                           │
│     예: 가용 500,000P - 수수료 58,000P = 가용 442,000P       │
│                                                             │
│ [수주 취소 시]                                                │
│ └── 차감된 수수료 환불 (매칭 전 취소만 가능)                    │
│     예: 가용 442,000P + 수수료 58,000P = 가용 500,000P       │
└─────────────────────────────────────────────────────────────┘
```

---

## 홀드 시스템

### 홀드란?

홀드는 **발주가 수주된 후 전체 작업이 완료될 때까지** 수수료 금액을 잠금하는 메커니즘입니다. 현재 구현에서는 발주자 측의 수수료 조정분이 홀드될 수 있습니다.

### 홀드 발생 시점

```
[홀드 발생]
발주 수주 확정 → 해당 수수료를 홀드 (매칭 완료까지 잠금)
├── amount: 홀드 총액
├── perDayAmount: 일당 금액 (다일 작업 시 균등 분할)
├── totalDays: 전체 작업 일수
├── completedDays: 완료된 일수
└── status: "held"
```

### 홀드 해제 시나리오

| 시나리오 | 처리 | 트랜잭션 |
|---------|------|---------|
| **전체 작업 완료** | 홀드 전액 해제 → 플랫폼 정산 | `matching_release` |
| **전체 취소 (매칭 취소)** | 홀드 전액 환불 → 가용 복원 | `matching_refund` |
| **부분 취소 (일부 일차 취소)** | 완료분 정산 + 미완료분 환불 | `matching_use` + `partial_refund` |

### 부분 취소 계산

```
예: 3일 작업, 홀드 90,000원 (일당 30,000원)

[1일차 완료 후 부분 취소]
├── 완료분: 1일 x 30,000 = 30,000원 → 플랫폼 정산 (matching_use)
├── 환불분: 2일 x 30,000 = 60,000원 → 가용 포인트 복원 (partial_refund)
└── 홀드 상태: "partially_released"

사용자 포인트 변동:
├── holdCash: -90,000 (전체 홀드 해제)
├── availableCash: +60,000 (환불분만 가용 복원)
└── totalCash: -30,000 (완료분은 플랫폼으로)
```

### 홀드 관리 UI (관리자)

```
┌────────────────────────────────────────────┐
│ 홀드 관리                                   │
│                                            │
│ "홀드 캐시는 발주 수주 후 전체 작업 완료     │
│  시까지 잠긴 금액입니다. 부분 취소 시        │
│  완료된 일수만큼 정산되고 나머지는 환불됩니다" │
│                                            │
│ 발주 #mo-001              (1/2일 완료)      │
│ 이영희(장비고)                              │
│ 홀드 금액                    50,000원       │
│                                            │
│ [일차 완료 처리] [전체 정산] [부분 취소]      │
└────────────────────────────────────────────┘
```

---

## 수수료 계산 공식

### 장비별 수수료 구조

| 장비 유형 | 기본 수수료 | 추가 수수료 | 합계 |
|----------|-----------|-----------|------|
| **스카이** | 금액 x 10% | 등급별 추가 (신:20,000 / 중:10,000 / 구:0) | baseFee + tierFee |
| **사다리 이삿짐** | 금액 x 10% | 유형 추가 3,000원 | baseFee + 3,000 |
| **사다리 현장** | 금액 x 10% | 유형 추가 5,000원 | baseFee + 5,000 |

### 코드 참조

```typescript
// 발주 시 수수료 계산
PriceService.calculateSkyFee(priceInWon, tier)    // 스카이
PriceService.calculateLadderFee(priceInWon, type)  // 사다리

// 작업일정 수정 시 수수료 재계산
calculateScheduleAddFee(unitPrice, nightExtension, equipmentInfo)
// = Math.round((unitPrice + nightExtension) * 10000 * 0.1) + LADDER_TYPE_FEE[type]
```

### 정책 상수 (FeePolicy)

```typescript
// lib/policies/matching-policy.ts
FeePolicy.BASE_RATE = 0.1                    // 기본 수수료율 10%
FeePolicy.LADDER_TYPE_FEE.moving = 3000      // 사다리 이삿짐 추가
FeePolicy.LADDER_TYPE_FEE.onsite = 5000      // 사다리 현장 추가
FeePolicy.SKY_TIER_FEE.new = 20000           // 스카이 신단가 추가
FeePolicy.SKY_TIER_FEE.mid = 10000           // 스카이 중단가 추가
FeePolicy.SKY_TIER_FEE.old = 0              // 스카이 구단가 추가
```

---

## 포인트 통합 관리 (관리자)

### 관리자 화면 구성

| 탭 | 기능 | 설명 |
|----|------|------|
| **통계 요약** | 전체 현황 | 전체 캐시 합계, 홀드 합계, 오늘 충전/사용 건수 및 금액 |
| **사용자 목록** | 개별 관리 | 사용자별 전체/홀드/가용 표시, 상세보기/충전관리 |
| **전체 거래내역** | 거래 로그 | 전체/충전/사용/환불 필터, 일시/사용자/금액/유형 표시 |
| **홀드 관리** | 홀드 처리 | 홀드된 건 조회, 일차별 완료/전체 정산/부분 취소 |

### 충전관리 팝업

```
┌──────────────────────────────────────┐
│ 충전관리  박기성(장비고)        X     │
│                                      │
│  전체         홀드        가용        │
│  1,339,000P  30,000P  1,309,000P    │
│                                      │
│ 수동 캐시 관리                        │
│ [충전]  [차감]                        │
│                                      │
│ 금액 (원): [금액 입력]                │
│ 사유:      [사유 입력 (필수)]          │
│ [충전하기]                            │
│                                      │
│ 충전 로그                            │
│ 일시          유형        금액  관리자 │
│ 26-02-05 07:18 수동충전 +2,000,000   │
│ 26-02-05 04:45 수동충전 +1,000,000   │
└──────────────────────────────────────┘
```

### 관리자 작업 유형

| 작업 | API | 포인트 변동 | 로그 유형 |
|------|-----|-----------|----------|
| 수동 충전 | `adminManualCharge()` | +amount → availableCash | `manual_charge` |
| 수동 차감 | `adminManualDeduct()` | -amount → availableCash | `manual_deduct` |
| 입금 승인 | `approveDepositRequest()` | +amount → availableCash | `deposit_approve` |
| 입금 거절 | `rejectDepositRequest()` | 변동 없음 | `deposit_reject` |
| 일차 완료 | `markDayCompleted()` | 변동 없음 (상태만 업데이트) | - |
| 전체 정산 | `releaseHeldCash()` | holdCash 해제 | `matching_release` |
| 부분 취소 | `partialRefundHeldCash()` | 완료분 정산 + 미완료분 환불 | `matching_use` + `partial_refund` |

---

## 거래 유형 및 상태 정의

### CashTransactionType (거래 유형)

| 유형 | 라벨 | 금액 부호 | 설명 | 색상 |
|------|------|---------|------|------|
| `charge` | 충전완료 | + | 가상계좌 입금, CMS, 관리자 충전, 수정 환불 | 초록 |
| `withdraw` | 출금완료 | - | 출금 신청, 관리자 차감, 수정 추가결제 | 빨강 |
| `matching_hold` | 매칭홀드 | - | 수주 확정 시 수수료 홀드 | 주황 |
| `matching_use` | 매칭사용 | - | 수주자 수수료 즉시 차감 | 파랑 |
| `matching_release` | 매칭완료 | 0 | 작업 완료 후 홀드 해제 (이미 차감됨) | 초록 |
| `matching_refund` | 매칭취소환불 | + | 매칭 취소 시 전액 환불 | 보라 |
| `partial_refund` | 부분환불 | + | 다일 작업 부분 취소 시 미완료분 환불 | 보라 |
| `fee_received` | 수수료수령 | + | 플랫폼 수수료 수익 (서버 전용) | 초록 |

### CashTransactionStatus (거래 상태)

| 상태 | 설명 |
|------|------|
| `pending` | 처리 대기중 (입금 확인 요청 등) |
| `completed` | 완료 |
| `cancelled` | 취소됨 |
| `held` | 홀드중 (매칭 홀드 시) |

### HeldCash Status (홀드 상태)

| 상태 | 설명 |
|------|------|
| `held` | 홀드 진행중 |
| `partially_released` | 부분 해제 (일부 정산 + 일부 환불) |
| `fully_released` | 전체 해제 (작업 완료 정산) |
| `refunded` | 환불 (전체 취소) |

---

## 포인트 시나리오별 상세 흐름

### 시나리오 1: 정상 흐름 (발주 → 수주 → 작업 완료)

```
[수주자 B 포인트: 500,000P]

1. B가 수주 확정 (수수료: 58,000원)
   → B: -58,000P (matching_use)
   → B 가용: 442,000P

2. 작업 1일차 완료 → 상태 업데이트만
3. 작업 2일차 완료 → 상태 업데이트만
4. 전체 작업 완료
   → 발주건 상태: completed
   → 수수료 58,000원: 플랫폼 수익 확정

최종: B 가용 442,000P
```

### 시나리오 2: 작업 수정 (수수료 증가)

```
[발주자 A가 작업 수정: 하차 → 상하차]

기존 수수료: 40,000원 (37,000 + 3,000 이삿짐)
변경 수수료: 55,000원 (52,000 + 3,000 이삿짐)
차액: +15,000원

1. 수정 팝업에서 수수료 변동 내역 확인
   ├── 기존 수수료: 40,000원
   │     37,000원(10%) + 3,000원(이삿짐)
   ├── 변경 수수료: 55,000원
   │     52,000원(10%) + 3,000원(이삿짐)
   └── 추가 결제액: +15,000원

2. "수정하기" 클릭 → "수수료 추가 결제 안내" 팝업
3. 확인 → withdrawPoints(15,000)
   → A: -15,000P (withdraw)

최종: A 가용 -= 15,000P
```

### 시나리오 3: 작업 수정 (수수료 감소)

```
[발주자 A가 작업 수정: 8층 → 3층]

기존 수수료: 55,000원
변경 수수료: 30,000원
차액: -25,000원

1. 수정 확인 → chargePoints(25,000)
   → A: +25,000P (charge, "작업 수정 수수료 환불")

최종: A 가용 += 25,000P
```

### 시나리오 4: 다일 작업 부분 취소

```
[3일 작업, 홀드 90,000원, 1일차 완료 후 취소]

1. 관리자: 홀드 관리 → "부분 취소" 클릭
2. 완료 일수 = 1일 입력

처리:
├── 정산: 1일 x 30,000 = 30,000원 (플랫폼 수익)
├── 환불: 2일 x 30,000 = 60,000원 (가용 포인트 복원)
└── 홀드: 90,000원 전체 해제

트랜잭션:
├── matching_use: 30,000원 정산 기록
└── partial_refund: +60,000원 환불

최종: holdCash -= 90,000, availableCash += 60,000
```

### 시나리오 5: 관리자 수동 충전/차감

```
[관리자가 박기성에게 200만원 수동 충전]

1. 포인트 통합관리 → 사용자 목록 → 박기성 → 충전관리
2. 충전 탭 → 금액: 2,000,000 → 사유: "이벤트 보상"
3. "충전하기" 클릭

처리:
├── adminManualCharge("user-001", 2000000, adminId, "관리자", "이벤트 보상")
├── 트랜잭션: charge +2,000,000
└── 관리자 로그: AdminChargeLog (manual_charge)

최종: totalCash += 2,000,000, availableCash += 2,000,000
```

---

## 사용자 화면별 포인트 표시

### 충전 화면

```
┌──────────────────────────────────┐
│ < 충전                           │
│                                  │
│ 전체포인트      1,339,000 P      │
│ 홀드포인트         30,000 P      │
│ 사용가능 포인트 1,309,000 P      │
│                                  │
│ 가상계좌번호                      │
│ 우리 2827-5252-618285 [복사]     │
│                                  │
│ 포인트 내역                       │
│ (충전완료/출금완료 로그)           │
└──────────────────────────────────┘
```

### 출금 화면

```
┌──────────────────────────────────┐
│ < 출금                           │
│                                  │
│ 총 충전금         1,339,000 P    │
│ 홀드 충전금          30,000 P    │
│ 출금가능 충전금   1,309,000 P    │
│                                  │
│ * 홀드 금액은 출금 불가           │
└──────────────────────────────────┘
```

### 사용내역 화면

```
┌──────────────────────────────────────────┐
│ < 사용내역                                │
│                                          │
│ 사용가능 충전금 1,309,000P  충전금 1,339,000P│
│ 수주홀드 30,000P           발주홀드 0P      │
│                                          │
│ 일시      분류    적립/사용  충전금  상세내용 │
│ 25-11-10  CMS     0         188,000      │
│ 25-06-02  수급완료 -40,000   188,000      │
│ 25-05-15  충전    100,000   228,000      │
│ 25-04-20  출금    -50,000   128,000      │
│ 25-03-10  획득    20,000    178,000      │
└──────────────────────────────────────────┘
```

---

## 파일 구조 및 코드 참조

### 코드 파일 목록

| 파일 | 역할 | 주요 함수/타입 |
|------|------|-------------|
| `lib/types/cash.ts` | 타입 정의 | `CashTransaction`, `HeldCash`, `UserCash`, `CashStatistics` |
| `lib/cash-store.ts` | Zustand 스토어 | `chargePoints`, `withdrawPoints`, `holdCashForMatching`, `releaseHeldCash`, `partialRefundHeldCash`, `useFeeForMatching`, `adminManualCharge` 등 |
| `lib/services/cash-service.ts` | 서비스 레이어 | `CashService.charge()`, `.withdraw()`, `.holdForMatching()`, `.refund()`, `.partialRefund()` |
| `lib/policies/matching-policy.ts` | 정책 상수/수수료 계산 | `FeePolicy`, `calculateScheduleAddFee()` |
| `lib/services/price-service.ts` | 가격/수수료 계산 | `PriceService.calculateSkyFee()`, `.calculateLadderFee()` |
| `components/profile/profile-tab.tsx` | 관리자 UI | 포인트 통합관리 (통계/사용자목록/거래내역/홀드관리) |
| `components/schedule/schedule-tab.tsx` | 작업 수정 UI | 수수료 변동 계산/차감/환불 |
| `components/order/order-tab.tsx` | 발주 UI | 결제 팝업 수수료 산출 내역 |
| `components/home/home-tab.tsx` | 메인 화면 | 가용 포인트 표시 |

### 데이터 흐름 아키텍처

```
[UI 컴포넌트]
    ↓ 호출
[CashService] (서비스 레이어 - 유효성 검사, 비즈니스 로직)
    ↓ 호출
[CashApi] (API 레이어 - 백엔드 연동 시 교체)
    ↓ 현재는 직접 호출
[useCashStore] (Zustand 스토어 - 상태 관리)
    ↓ 백엔드 연동 시
[REST API] → [DB]
```

---

## 백엔드 연동 가이드

### 필요한 DB 테이블

```sql
-- 사용자 포인트 정보
CREATE TABLE user_cash (
  user_id VARCHAR(50) PRIMARY KEY,
  total_cash BIGINT NOT NULL DEFAULT 0,
  available_cash BIGINT NOT NULL DEFAULT 0,
  hold_cash BIGINT NOT NULL DEFAULT 0,
  virtual_account_bank VARCHAR(20),
  virtual_account_number VARCHAR(30),
  virtual_account_holder VARCHAR(50),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 거래 내역
CREATE TABLE cash_transactions (
  id VARCHAR(50) PRIMARY KEY,
  user_id VARCHAR(50) NOT NULL REFERENCES user_cash(user_id),
  date TIMESTAMP NOT NULL DEFAULT NOW(),
  type VARCHAR(30) NOT NULL,  -- CashTransactionType
  amount BIGINT NOT NULL,      -- 양수: 입금, 음수: 출금
  balance BIGINT NOT NULL,     -- 거래 후 잔액
  status VARCHAR(20) NOT NULL, -- CashTransactionStatus
  description TEXT,
  related_order_id VARCHAR(50),
  related_match_id VARCHAR(50),
  day_index INT,
  total_days INT,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 홀드 내역
CREATE TABLE held_cash (
  id VARCHAR(50) PRIMARY KEY,
  user_id VARCHAR(50) NOT NULL REFERENCES user_cash(user_id),
  order_id VARCHAR(50) NOT NULL,
  match_id VARCHAR(50) NOT NULL,
  amount BIGINT NOT NULL,
  per_day_amount BIGINT NOT NULL,
  total_days INT NOT NULL,
  completed_days INT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL,  -- HeldCashStatus
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 입금 확인 요청
CREATE TABLE deposit_requests (
  id VARCHAR(50) PRIMARY KEY,
  user_id VARCHAR(50) NOT NULL REFERENCES user_cash(user_id),
  user_name VARCHAR(50),
  amount BIGINT NOT NULL,
  deposit_date DATE,
  status VARCHAR(20) NOT NULL,  -- DepositRequestStatus
  approved_at TIMESTAMP,
  approved_by VARCHAR(50),
  rejected_at TIMESTAMP,
  rejected_by VARCHAR(50),
  rejected_reason TEXT,
  note TEXT,
  requested_at TIMESTAMP DEFAULT NOW()
);

-- 관리자 충전 로그
CREATE TABLE admin_charge_logs (
  id VARCHAR(50) PRIMARY KEY,
  admin_id VARCHAR(50) NOT NULL,
  admin_name VARCHAR(50),
  user_id VARCHAR(50) NOT NULL,
  user_name VARCHAR(50),
  type VARCHAR(30) NOT NULL,   -- AdminChargeType
  amount BIGINT NOT NULL,
  deposit_date DATE,
  deposit_request_id VARCHAR(50),
  reason TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 인덱스
CREATE INDEX idx_cash_tx_user ON cash_transactions(user_id, date DESC);
CREATE INDEX idx_cash_tx_type ON cash_transactions(type);
CREATE INDEX idx_cash_tx_order ON cash_transactions(related_order_id);
CREATE INDEX idx_held_cash_user ON held_cash(user_id, status);
CREATE INDEX idx_held_cash_order ON held_cash(order_id);
CREATE INDEX idx_deposit_req_status ON deposit_requests(status);
```

### API 엔드포인트

```
# 사용자 포인트
GET    /api/cash/:userId                  # 포인트 정보 조회
POST   /api/cash/:userId/charge           # 충전
POST   /api/cash/:userId/withdraw         # 출금

# 매칭 관련
POST   /api/cash/hold                     # 매칭 홀드
POST   /api/cash/hold/:holdId/release     # 홀드 해제 (작업 완료)
POST   /api/cash/hold/:holdId/refund      # 전체 환불
POST   /api/cash/hold/:holdId/partial     # 부분 환불
PUT    /api/cash/hold/:holdId/day/:dayIdx # 일차 완료 마킹

# 수주 수수료
POST   /api/cash/:userId/fee              # 수주 수수료 차감

# 거래 내역
GET    /api/cash/:userId/transactions     # 거래 내역 조회

# 관리자
GET    /api/admin/cash/statistics         # 통계
GET    /api/admin/cash/users              # 전체 사용자 캐시
GET    /api/admin/cash/deposits/pending   # 대기중 입금 요청
POST   /api/admin/cash/deposits/:id/approve  # 입금 승인
POST   /api/admin/cash/deposits/:id/reject   # 입금 거절
POST   /api/admin/cash/:userId/charge     # 수동 충전
POST   /api/admin/cash/:userId/deduct     # 수동 차감
GET    /api/admin/cash/logs               # 관리자 충전 로그
```

### 연동 시 교체 포인트

`lib/services/cash-service.ts`의 `CashApi` 클래스 메서드만 실제 API 호출로 교체:

```typescript
// 현재 (로컬 스토어)
class CashApi {
  static async charge(request) {
    const transaction = useCashStore.getState().chargePoints(...)
    return { success: !!transaction, data: transaction }
  }
}

// 백엔드 연동 후
class CashApi {
  static async charge(request) {
    const response = await fetch(`/api/cash/${request.userId}/charge`, {
      method: 'POST',
      body: JSON.stringify(request)
    })
    return response.json()
  }
}
```

### 트랜잭션 안전성

포인트 거래는 반드시 DB 트랜잭션으로 처리해야 합니다:

```typescript
// 수주 수수료 차감 (트랜잭션 필수)
BEGIN TRANSACTION;
  -- 1. 가용 포인트 확인
  SELECT available_cash FROM user_cash WHERE user_id = ? FOR UPDATE;
  
  -- 2. 포인트 차감
  UPDATE user_cash 
  SET available_cash = available_cash - ?,
      total_cash = total_cash - ?,
      updated_at = NOW()
  WHERE user_id = ? AND available_cash >= ?;
  
  -- 3. 거래 내역 기록
  INSERT INTO cash_transactions (...) VALUES (...);
COMMIT;
```

---

## 변경 이력

| 날짜 | 내용 |
|------|------|
| 2026-02-07 | 포인트 시스템 통합 문서 최초 작성 |
| - | 포인트 플러스/마이너스 요인 정의 |
| - | 발주-수주-작업 포인트 흐름도 작성 |
| - | 홀드 시스템 상세 (발생/해제/부분취소) |
| - | 수수료 계산 공식 (FeePolicy 기반) |
| - | 포인트 통합관리 관리자 기능 정리 |
| - | 백엔드 연동 DB 스키마 및 API 설계 |
