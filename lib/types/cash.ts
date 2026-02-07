/**
 * 캐시/결제 관련 타입 정의
 * 백엔드 연동 시 API 응답 타입과 일치시켜야 함
 */

// ==================== 거래 타입 ====================

export type CashTransactionType = 
  | "charge"          // 충전
  | "withdraw"        // 출금
  | "matching_hold"   // 매칭 시 홀드 (발주자: 수수료 홀드)
  | "matching_use"    // 매칭 사용 (수주자: 수수료 차감)
  | "matching_release"// 매칭 완료 (작업종료 후 홀드 해제)
  | "matching_refund" // 매칭 취소 환불
  | "partial_refund"  // 부분 환불 (일부 일차 취소)
  | "fee_received"    // 수수료 수령 (플랫폼)

export type CashTransactionStatus = 
  | "pending"    // 대기중
  | "completed"  // 완료
  | "cancelled"  // 취소됨
  | "held"       // 홀드중

// ==================== 거래 내역 ====================

export interface CashTransaction {
  id: string
  userId: string
  date: string              // ISO 날짜 문자열
  type: CashTransactionType
  amount: number            // 양수: 입금, 음수: 출금/사용
  balance: number           // 거래 후 잔액
  status: CashTransactionStatus
  description: string       // 거래 설명
  relatedOrderId?: string   // 관련 발주 ID
  relatedMatchId?: string   // 관련 매칭 ID
  dayIndex?: number         // 다일 작업 시 일차 (1, 2, 3...)
  totalDays?: number        // 전체 작업 일수
  metadata?: Record<string, unknown>
}

// ==================== 홀드 관련 ====================

export type HeldCashStatus = "held" | "partially_released" | "fully_released" | "refunded"

export type HeldCashHoldType = "contractor" | "orderer"
// contractor: 수주홀드 (수주자가 수수료로 차감당한 금액, 작업 완료 시 플랫폼 정산)
// orderer: 발주홀드 (발주자가 작업 완료 시 받을 수수료 예정 금액)

export interface HeldCash {
  id: string
  orderId: string
  matchId: string
  amount: number            // 홀드된 금액
  perDayAmount: number      // 일당 금액 (다일 작업 시)
  totalDays: number         // 전체 작업 일수
  completedDays: number     // 완료된 일수
  createdAt: string
  status: HeldCashStatus
  holdType: HeldCashHoldType // 홀드 유형: 수주홀드 vs 발주홀드
}

// ==================== 입금 요청 ====================

export type DepositRequestStatus = 
  | "pending"    // 확인 대기중
  | "approved"   // 승인됨
  | "rejected"   // 거절됨

export interface DepositRequest {
  id: string
  userId: string
  userName: string
  amount: number           // 요청 금액
  depositDate: string      // 입금일
  requestedAt: string      // 요청일시
  status: DepositRequestStatus
  approvedAt?: string      // 승인일시
  approvedBy?: string      // 승인 관리자
  rejectedAt?: string      // 거절일시
  rejectedBy?: string      // 거절 관리자
  rejectedReason?: string  // 거절 사유
  note?: string            // 메모
}

// ==================== 사용자 캐시 정보 ====================

export interface VirtualAccount {
  bank: string
  accountNumber: string
  accountHolder: string
}

export interface UserCash {
  userId: string
  totalCash: number         // 전체 캐시 (사용가능 + 홀드)
  availableCash: number     // 사용 가능한 캐시
  holdCash: number          // 홀드된 캐시
  heldItems: HeldCash[]     // 홀드 상세 내역
  transactions: CashTransaction[]  // 거래 내역
  depositRequests: DepositRequest[] // 입금 확인 요청 목록
  virtualAccount: VirtualAccount
}

// ==================== 관리자 관련 ====================

export type AdminChargeType = 
  | "deposit_approve"  // 입금 확인 승인
  | "manual_charge"    // 수동 충전
  | "manual_deduct"    // 수동 차감
  | "deposit_reject"   // 입금 확인 거절

export interface AdminChargeLog {
  id: string
  adminId: string
  adminName: string
  userId: string
  userName: string
  type: AdminChargeType
  amount: number
  depositDate?: string     // 입금일 (입금 확인 시)
  depositRequestId?: string // 관련 입금 요청 ID
  reason?: string          // 사유
  createdAt: string
}

// ==================== 통계 ====================

export interface CashStatistics {
  totalUsers: number
  totalCashSum: number
  totalHoldSum: number
  totalAvailableSum: number
  todayChargeCount: number
  todayChargeAmount: number
  todayUsageCount: number
  todayUsageAmount: number
  activeHoldsCount: number
  pendingDepositCount: number
  pendingDepositAmount: number
}

// ==================== API 요청/응답 ====================

export interface ChargeRequest {
  userId: string
  amount: number
  description?: string
}

export interface WithdrawRequest {
  userId: string
  amount: number
  bankName: string
  accountNumber: string
  accountHolder: string
}

export interface HoldRequest {
  userId: string
  orderId: string
  matchId: string
  totalAmount: number
  totalDays: number
  description: string
}

export interface RefundRequest {
  holdId: string
  reason: string
  isPartial?: boolean
  completedDays?: number
}

export interface CashApiResponse<T> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
  }
}

export type GetCashResponse = CashApiResponse<UserCash>
export type ChargeResponse = CashApiResponse<CashTransaction>
export type WithdrawResponse = CashApiResponse<CashTransaction>
export type HoldResponse = CashApiResponse<HeldCash>
export type RefundResponse = CashApiResponse<CashTransaction>
