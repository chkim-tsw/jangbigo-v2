/**
 * CashService - 캐시/결제 서비스 모듈
 * 
 * 담당 기능:
 * - 포인트 충전/차감/환불
 * - 거래내역 관리
 * - 홀드/정산 처리
 * - 관리자 기능
 * 
 * 백엔드 연동 시:
 * - CashApi 클래스의 메서드를 실제 API 호출로 교체
 * - 실제 결제 시스템(PG) 연동
 */

import type {
  CashTransaction,
  CashTransactionType,
  UserCash,
  HeldCash,
  DepositRequest,
  CashStatistics,
  ChargeRequest,
  WithdrawRequest,
  HoldRequest,
  RefundRequest,
} from "@/lib/types/cash"
import { useCashStore } from "@/lib/cash-store"

// ==================== 설정 ====================

const CASH_CONFIG = {
  API_BASE_URL: "/api/cash",
  
  // 최소/최대 금액
  MIN_CHARGE_AMOUNT: 10000,    // 최소 충전 1만원
  MAX_CHARGE_AMOUNT: 10000000, // 최대 충전 1천만원
  MIN_WITHDRAW_AMOUNT: 10000,  // 최소 출금 1만원
  
  // 수수료
  WITHDRAW_FEE_RATE: 0,        // 출금 수수료율 (현재 0%)
  
  // 가상계좌 정보
  VIRTUAL_ACCOUNT: {
    bank: "우리",
    accountNumber: "2827-5252-618285",
    accountHolder: "(주)장비고",
  },
}

// ==================== API 클래스 ====================

/**
 * 캐시 API 호출 클래스
 * 백엔드 연동 시 이 클래스의 메서드만 수정하면 됨
 */
class CashApi {
  /**
   * 캐시 정보 조회
   */
  static async getCash(userId: string): Promise<{ success: boolean; data?: UserCash }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    // Store에서 직접 가져오기 (현재 로컬 상태 사용)
    const userCash = useCashStore.getState().userCash
    return { success: true, data: userCash || undefined }
  }
  
  /**
   * 캐시 충전
   */
  static async charge(request: ChargeRequest): Promise<{ success: boolean; data?: CashTransaction }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    const transaction = useCashStore.getState().chargePoints(
      request.amount, 
      request.description || "가상계좌 입금"
    )
    return { success: !!transaction, data: transaction || undefined }
  }
  
  /**
   * 캐시 출금
   */
  static async withdraw(request: WithdrawRequest): Promise<{ success: boolean; data?: CashTransaction }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    const description = `출금 (${request.bankName} ${request.accountNumber})`
    const transaction = useCashStore.getState().withdrawPoints(request.amount, description)
    return { success: !!transaction, data: transaction || undefined }
  }
  
  /**
   * 매칭 홀드
   */
  static async holdForMatching(request: HoldRequest): Promise<{ success: boolean; data?: HeldCash }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    const heldCash = useCashStore.getState().holdCashForMatching(
      request.orderId,
      request.matchId,
      request.totalAmount,
      request.totalDays,
      request.description
    )
    return { success: !!heldCash, data: heldCash || undefined }
  }
  
  /**
   * 매칭 취소 환불
   */
  static async refund(request: RefundRequest): Promise<{ success: boolean; data?: CashTransaction }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    if (request.isPartial && request.completedDays !== undefined) {
      const result = useCashStore.getState().partialRefundHeldCash(
        request.holdId,
        request.completedDays,
        request.reason
      )
      return { success: !!result, data: result?.refundTransaction || undefined }
    } else {
      const transaction = useCashStore.getState().refundHeldCash(request.holdId, request.reason)
      return { success: !!transaction, data: transaction || undefined }
    }
  }
  
  /**
   * 거래내역 조회
   */
  static async getTransactions(
    userId: string, 
    options?: { limit?: number; type?: CashTransactionType }
  ): Promise<{ success: boolean; data?: CashTransaction[] }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    let transactions: CashTransaction[]
    
    if (options?.type) {
      transactions = useCashStore.getState().getTransactionsByType(options.type)
    } else {
      transactions = useCashStore.getState().getTransactions(options?.limit)
    }
    
    return { success: true, data: transactions }
  }
  
  /**
   * 입금 확인 요청 목록 조회 (관리자)
   */
  static async getPendingDeposits(): Promise<{ success: boolean; data?: DepositRequest[] }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    const requests = useCashStore.getState().getPendingDepositRequests()
    return { success: true, data: requests }
  }
  
  /**
   * 입금 확인 승인 (관리자)
   */
  static async approveDeposit(params: {
    requestId: string
    userId: string
    adminId: string
    adminName: string
    depositDate: string
  }): Promise<{ success: boolean }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    const result = useCashStore.getState().approveDepositRequest(
      params.requestId,
      params.userId,
      params.adminId,
      params.adminName,
      params.depositDate
    )
    return { success: !!result }
  }
  
  /**
   * 통계 조회 (관리자)
   */
  static async getStatistics(): Promise<{ success: boolean; data?: CashStatistics }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    const stats = useCashStore.getState().getCashStatistics()
    return { success: true, data: stats }
  }
}

// ==================== 메인 서비스 ====================

/**
 * 캐시 서비스
 * 앱 전역에서 사용하는 캐시/결제 관련 헬퍼 함수 모음
 */
export const CashService = {
  config: CASH_CONFIG,
  
  /**
   * 캐시 정보 조회
   */
  async getCash(userId: string): Promise<UserCash | null> {
    const response = await CashApi.getCash(userId)
    return response.success ? response.data || null : null
  },
  
  /**
   * 사용 가능 캐시 조회
   */
  getAvailableCash(): number {
    return useCashStore.getState().getAvailableCash()
  },
  
  /**
   * 홀드 캐시 조회
   */
  getHoldCash(): number {
    return useCashStore.getState().getHoldCash()
  },
  
  /**
   * 캐시 충전
   */
  async charge(userId: string, amount: number, description?: string): Promise<CashTransaction | null> {
    // 유효성 검사
    if (amount < CASH_CONFIG.MIN_CHARGE_AMOUNT) {
      throw new Error(`최소 충전 금액은 ${CASH_CONFIG.MIN_CHARGE_AMOUNT.toLocaleString()}원입니다.`)
    }
    if (amount > CASH_CONFIG.MAX_CHARGE_AMOUNT) {
      throw new Error(`최대 충전 금액은 ${CASH_CONFIG.MAX_CHARGE_AMOUNT.toLocaleString()}원입니다.`)
    }
    
    const response = await CashApi.charge({ userId, amount, description })
    return response.success ? response.data || null : null
  },
  
  /**
   * 캐시 출금
   */
  async withdraw(
    userId: string, 
    amount: number, 
    bankInfo: { bankName: string; accountNumber: string; accountHolder: string }
  ): Promise<CashTransaction | null> {
    // 유효성 검사
    if (amount < CASH_CONFIG.MIN_WITHDRAW_AMOUNT) {
      throw new Error(`최소 출금 금액은 ${CASH_CONFIG.MIN_WITHDRAW_AMOUNT.toLocaleString()}원입니다.`)
    }
    
    const availableCash = this.getAvailableCash()
    if (amount > availableCash) {
      throw new Error("사용 가능한 캐시가 부족합니다.")
    }
    
    const response = await CashApi.withdraw({
      userId,
      amount,
      ...bankInfo,
    })
    return response.success ? response.data || null : null
  },
  
  /**
   * 매칭 수수료 차감 (수주자)
   */
  async useFeeForMatching(
    orderId: string,
    matchId: string,
    amount: number,
    description: string
  ): Promise<CashTransaction | null> {
    const availableCash = this.getAvailableCash()
    if (amount > availableCash) {
      throw new Error("캐시가 부족합니다. 충전 후 다시 시도해주세요.")
    }
    
    const transaction = useCashStore.getState().useFeeForMatching(
      orderId,
      matchId,
      amount,
      description
    )
    return transaction
  },
  
  /**
   * 매칭 홀드 (발주자)
   */
  async holdForMatching(params: HoldRequest): Promise<HeldCash | null> {
    const availableCash = this.getAvailableCash()
    if (params.totalAmount > availableCash) {
      throw new Error("캐시가 부족합니다. 충전 후 다시 시도해주세요.")
    }
    
    const response = await CashApi.holdForMatching(params)
    return response.success ? response.data || null : null
  },
  
  /**
   * 매칭 취소 환불
   */
  async refund(holdId: string, reason: string): Promise<CashTransaction | null> {
    const response = await CashApi.refund({ holdId, reason })
    return response.success ? response.data || null : null
  },
  
  /**
   * 부분 취소 환불
   */
  async partialRefund(
    holdId: string, 
    completedDays: number, 
    reason: string
  ): Promise<CashTransaction | null> {
    const response = await CashApi.refund({ 
      holdId, 
      reason, 
      isPartial: true, 
      completedDays 
    })
    return response.success ? response.data || null : null
  },
  
  /**
   * 거래내역 조회
   */
  async getTransactions(userId: string, limit?: number): Promise<CashTransaction[]> {
    const response = await CashApi.getTransactions(userId, { limit })
    return response.success ? response.data || [] : []
  },
  
  /**
   * 거래내역 필터링
   */
  async getTransactionsByType(
    userId: string, 
    type: CashTransactionType
  ): Promise<CashTransaction[]> {
    const response = await CashApi.getTransactions(userId, { type })
    return response.success ? response.data || [] : []
  },
  
  /**
   * 홀드 내역 조회
   */
  getHeldItems(): HeldCash[] {
    return useCashStore.getState().getHeldItems()
  },
  
  /**
   * 주문별 홀드 내역 조회
   */
  getHeldItemByOrder(orderId: string): HeldCash | undefined {
    return useCashStore.getState().getHeldItemByOrder(orderId)
  },
  
  // ==================== 포맷팅 유틸 ====================
  
  /**
   * 금액 포맷팅
   */
  formatAmount(amount: number): string {
    return amount.toLocaleString() + "원"
  },
  
  /**
   * 만원 단위 금액 포맷팅
   */
  formatAmountInManwon(amount: number): string {
    const manwon = amount / 10000
    if (Number.isInteger(manwon)) {
      return manwon.toLocaleString() + "만원"
    }
    return amount.toLocaleString() + "원"
  },
  
  /**
   * 거래 유형 라벨
   */
  getTransactionTypeLabel(type: CashTransactionType): string {
    const labels: Record<CashTransactionType, string> = {
      charge: "충전완료",
      withdraw: "출금완료",
      matching_hold: "매칭홀드",
      matching_use: "매칭사용",
      matching_release: "매칭완료",
      matching_refund: "매칭취소환불",
      partial_refund: "부분환불",
      fee_received: "수수료수령",
    }
    return labels[type]
  },
  
  /**
   * 거래 유형별 색상
   */
  getTransactionTypeColor(type: CashTransactionType): string {
    const colors: Record<CashTransactionType, string> = {
      charge: "text-green-600",
      withdraw: "text-red-600",
      matching_hold: "text-amber-600",
      matching_use: "text-blue-600",
      matching_release: "text-green-600",
      matching_refund: "text-purple-600",
      partial_refund: "text-purple-600",
      fee_received: "text-green-600",
    }
    return colors[type]
  },
  
  // ==================== 관리자 기능 ====================
  
  /**
   * 입금 확인 요청 목록 (관리자)
   */
  async getPendingDeposits(): Promise<DepositRequest[]> {
    const response = await CashApi.getPendingDeposits()
    return response.success ? response.data || [] : []
  },
  
  /**
   * 입금 확인 승인 (관리자)
   */
  async approveDeposit(params: {
    requestId: string
    userId: string
    adminId: string
    adminName: string
    depositDate: string
  }): Promise<boolean> {
    const response = await CashApi.approveDeposit(params)
    return response.success
  },
  
  /**
   * 통계 조회 (관리자)
   */
  async getStatistics(): Promise<CashStatistics | null> {
    const response = await CashApi.getStatistics()
    return response.success ? response.data || null : null
  },
}

export default CashService
