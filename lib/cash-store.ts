import { create } from "zustand"
import { persist } from "zustand/middleware"
import { generateId as generateUtilId, getCurrentDateTime as getUtilDateTime } from "@/lib/utils"

// ==================== 타입 정의 ====================

/**
 * 캐시 거래 유형
 */
export type CashTransactionType = 
  | "charge"          // 충전
  | "withdraw"        // 출금
  | "matching_hold"   // 매칭 시 홀드 (발주자: 수수료 홀드)
  | "matching_use"    // 매칭 사용 (수주자: 수수료 차감)
  | "matching_release"// 매칭 완료 (작업종료 후 홀드 해제)
  | "matching_refund" // 매칭 취소 환불
  | "partial_refund"  // 부분 환불 (일부 일차 취소)
  | "fee_received"    // 수수료 수령 (플랫폼)

/**
 * 캐시 거래 상태
 */
export type CashTransactionStatus = 
  | "pending"    // 대기중
  | "completed"  // 완료
  | "cancelled"  // 취소됨
  | "held"       // 홀드중

/**
 * 캐시 거래 내역
 */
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

/**
 * 입금 확인 요청 상태
 */
export type DepositRequestStatus = 
  | "pending"    // 확인 대기중
  | "approved"   // 승인됨
  | "rejected"   // 거절됨

/**
 * 입금 확인 요청
 */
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

/**
 * 관리자 충전 로그
 */
export interface AdminChargeLog {
  id: string
  adminId: string
  adminName: string
  userId: string
  userName: string
  type: "deposit_approve" | "manual_charge" | "manual_deduct" | "deposit_reject"
  amount: number
  depositDate?: string     // 입금일 (입금 확인 시)
  depositRequestId?: string // 관련 입금 요청 ID
  reason?: string          // 사유
  createdAt: string
}

/**
 * 홀드된 캐시 정보
 */
export interface HeldCash {
  id: string
  orderId: string
  matchId: string
  amount: number            // 홀드된 금액
  perDayAmount: number      // 일당 금액 (다일 작업 시)
  totalDays: number         // 전체 작업 일수
  completedDays: number     // 완료된 일수
  createdAt: string
  status: "held" | "partially_released" | "fully_released" | "refunded"
}

/**
 * 사용자 캐시 정보
 */
export interface UserCash {
  userId: string
  totalCash: number         // 전체 캐시 (사용가능 + 홀드)
  availableCash: number     // 사용 가능한 캐시
  holdCash: number          // 홀드된 캐시
  heldItems: HeldCash[]     // 홀드 상세 내역
  transactions: CashTransaction[]  // 거래 내역
  depositRequests: DepositRequest[] // 입금 확인 요청 목록
  virtualAccount: {
    bank: string
    accountNumber: string
    accountHolder: string
  }
}

// ==================== 유틸리티 함수 ====================

// ID 생성 및 현재 시간은 lib/utils.ts에서 가져옴
const generateId = generateUtilId
const getCurrentDateTime = getUtilDateTime

/**
 * 날짜 포맷팅 (표시용)
 */
export function formatTransactionDate(isoDate: string): string {
  const date = new Date(isoDate)
  const yy = String(date.getFullYear()).slice(2)
  const mm = String(date.getMonth() + 1).padStart(2, "0")
  const dd = String(date.getDate()).padStart(2, "0")
  const hh = String(date.getHours()).padStart(2, "0")
  const min = String(date.getMinutes()).padStart(2, "0")
  return `${yy}-${mm}-${dd} ${hh}:${min}`
}

/**
 * 거래 유형 라벨
 */
export function getTransactionTypeLabel(type: CashTransactionType): string {
  const labels: Record<CashTransactionType, string> = {
    charge: "충전완료",
    withdraw: "출금완료",
    matching_hold: "매칭홀드",
    matching_use: "매칭사용",
    matching_release: "매칭완료",
    matching_refund: "매칭취소환불",
    partial_refund: "부분환불",
    fee_received: "수수료수령"
  }
  return labels[type]
}

/**
 * 거래 유형별 색상
 */
export function getTransactionTypeColor(type: CashTransactionType): string {
  const colors: Record<CashTransactionType, string> = {
    charge: "text-green-600",
    withdraw: "text-red-600",
    matching_hold: "text-amber-600",
    matching_use: "text-blue-600",
    matching_release: "text-green-600",
    matching_refund: "text-purple-600",
    partial_refund: "text-purple-600",
    fee_received: "text-green-600"
  }
  return colors[type]
}

// ==================== 스토어 인터페이스 ====================

interface CashStore {
  // 상태
  userCash: UserCash | null
  isLoading: boolean
  error: string | null
  
  // 초기화
  initializeUserCash: (userId: string) => void
  
  // 캐시 충전
  chargePoints: (amount: number, description?: string) => CashTransaction | null
  
  // 캐시 출금
  withdrawPoints: (amount: number, description?: string) => CashTransaction | null
  
  // 매칭 시 홀드 (발주 수주 시)
  holdCashForMatching: (
    orderId: string,
    matchId: string,
    totalAmount: number,
    totalDays: number,
    description: string
  ) => HeldCash | null
  
  // 발주자 홀드 추가 (매칭 완료 시 작업 완료 후 받을 수수료)
  addOrdererHold: (
    orderId: string,
    matchId: string,
    feeAmount: number,
    totalDays: number,
    description: string
  ) => HeldCash | null
  
  // 발주자 홀드 해제 (작업 완료 시 수수료 수령)
  releaseOrdererHold: (holdId: string) => CashTransaction | null
  
  // 일차별 작업 완료 (홀드 유지, 상태만 업데이트)
  markDayCompleted: (holdId: string, dayIndex: number) => boolean
  
  // 전체 작업 완료 (홀드 해제)
  releaseHeldCash: (holdId: string) => CashTransaction | null
  
  // 매칭 취소 환불 (전체)
  refundHeldCash: (holdId: string, reason: string) => CashTransaction | null
  
  // 부분 취소 환불 (일부 일차만)
  partialRefundHeldCash: (
    holdId: string, 
    completedDays: number, 
    reason: string
  ) => { refundTransaction: CashTransaction; usedTransaction: CashTransaction } | null
  
  // 수수료 사용 (수주자 측)
  useFeeForMatching: (
    orderId: string,
    matchId: string,
    amount: number,
    description: string
  ) => CashTransaction | null
  
  // 거래 내역 조회
  getTransactions: (limit?: number) => CashTransaction[]
  getTransactionsByType: (type: CashTransactionType) => CashTransaction[]
  getTransactionsByOrder: (orderId: string) => CashTransaction[]
  
  // 홀드 내역 조회
  getHeldItems: () => HeldCash[]
  getHeldItemByOrder: (orderId: string) => HeldCash | undefined
  
  // 캐시 정보 조���
  getTotalCash: () => number
  getAvailableCash: () => number
  getHoldCash: () => number
  
  // 관리자: 전체 사용자 캐시 조회
  getAllUsersCash: () => UserCash[]
  
  // 관리자: 캐시 통계
  getCashStatistics: () => {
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
  
  // 관리자: 입금 확인 요청 목록 조회
  getPendingDepositRequests: () => DepositRequest[]
  
  // 관리자: 입금 확인 승인
  approveDepositRequest: (
    requestId: string,
    userId: string,
    adminId: string,
    adminName: string,
    depositDate: string
  ) => { transaction: CashTransaction; log: AdminChargeLog } | null
  
  // 관리자: 입금 확인 거절
  rejectDepositRequest: (
    requestId: string,
    userId: string,
    adminId: string,
    adminName: string,
    reason: string
  ) => AdminChargeLog | null
  
  // 관리자: 강제 캐시 충전
  adminManualCharge: (
    userId: string,
    amount: number,
    adminId: string,
    adminName: string,
    reason: string
  ) => { transaction: CashTransaction; log: AdminChargeLog } | null
  
  // 관리자: 강제 캐시 차감
  adminManualDeduct: (
    userId: string,
    amount: number,
    adminId: string,
    adminName: string,
    reason: string
  ) => { transaction: CashTransaction; log: AdminChargeLog } | null
  
  // 관리자 충전 로그 저장소
  adminChargeLogs: AdminChargeLog[]
}

// ==================== 스토어 구현 ====================

export const useCashStore = create<CashStore>()(
  persist(
    (set, get) => ({
      userCash: null,
      isLoading: false,
      error: null,
      adminChargeLogs: [],
      
      initializeUserCash: (userId: string) => {
        const existing = get().userCash
        if (existing && existing.userId === userId) return
        
        // user-001 (김철형) 테스트 데이터
        if (userId === "user-001") {
          set({
            userCash: {
              userId,
              totalCash: 388000,
              availableCash: 358000,
              holdCash: 30000,
              heldItems: [],
              transactions: [
                {
                  id: generateId("tx"),
                  userId,
                  date: "2026-02-01T10:30:00Z",
                  type: "charge",
                  amount: 1000000,
                  balance: 1388000,
                  status: "completed",
                  description: "가상계좌 입금"
                },
                {
                  id: generateId("tx"),
                  userId,
                  date: "2026-01-28T14:20:00Z",
                  type: "matching_use",
                  amount: -30000,
                  balance: 1358000,
                  status: "completed",
                  description: "5톤 크레인 외벽작업",
                  relatedOrderId: "order-001"
                },
                {
                  id: generateId("tx"),
                  userId,
                  date: "2026-01-25T09:15:00Z",
                  type: "matching_refund",
                  amount: 30000,
                  balance: 1388000,
                  status: "completed",
                  description: "발주취소로 인한 환불",
                  relatedOrderId: "order-002"
                }
              ],
              depositRequests: [
                {
                  id: "dep-req-001",
                  userId,
                  userName: "김철형",
                  amount: 500000,
                  depositDate: "2026-02-05",
                  requestedAt: "2026-02-05T09:30:00Z",
                  status: "pending",
                  note: "우리은행 입금 완료"
                }
              ],
              virtualAccount: {
                bank: "우리",
                accountNumber: "2827-5252-618285",
                accountHolder: "김철형(장비고)"
              }
            }
          })
          return
        }
        
        // 신규 사용자: 캐시 0원으로 초기화
        set({
          userCash: {
            userId,
            totalCash: 0,
            availableCash: 0,
            holdCash: 0,
            heldItems: [],
            transactions: [],
            depositRequests: [],
            virtualAccount: {
              bank: "우리",
              accountNumber: `${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(100000 + Math.random() * 900000)}`,
              accountHolder: `(장비고)`
            }
          }
        })
      },
      
      chargePoints: (amount: number, description = "가상계좌 입금") => {
        const { userCash } = get()
        if (!userCash || amount <= 0) return null
        
        const newBalance = userCash.availableCash + amount
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "charge",
          amount,
          balance: newBalance,
          status: "completed",
          description
        }
        
        set({
          userCash: {
            ...userCash,
            totalCash: userCash.totalCash + amount,
            availableCash: newBalance,
            transactions: [transaction, ...userCash.transactions]
          }
        })
        
        return transaction
      },
      
      withdrawPoints: (amount: number, description = "출금 신청") => {
        const { userCash } = get()
        if (!userCash || amount <= 0 || amount > userCash.availableCash) return null
        
        const newBalance = userCash.availableCash - amount
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "withdraw",
          amount: -amount,
          balance: newBalance,
          status: "completed",
          description
        }
        
        set({
          userCash: {
            ...userCash,
            totalCash: userCash.totalCash - amount,
            availableCash: newBalance,
            transactions: [transaction, ...userCash.transactions]
          }
        })
        
        return transaction
      },
      
      holdCashForMatching: (orderId, matchId, totalAmount, totalDays, description) => {
        const { userCash } = get()
        if (!userCash || totalAmount <= 0 || totalAmount > userCash.availableCash) return null
        
        const perDayAmount = Math.round(totalAmount / totalDays)
        const heldCash: HeldCash = {
          id: generateId("hold"),
          orderId,
          matchId,
          amount: totalAmount,
          perDayAmount,
          totalDays,
          completedDays: 0,
          createdAt: getCurrentDateTime(),
          status: "held",
          holdType: "contractor"
        }
        
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "matching_hold",
          amount: -totalAmount,
          balance: userCash.availableCash - totalAmount,
          status: "held",
          description,
          relatedOrderId: orderId,
          relatedMatchId: matchId,
          totalDays
        }
        
        set({
          userCash: {
            ...userCash,
            availableCash: userCash.availableCash - totalAmount,
            holdCash: userCash.holdCash + totalAmount,
            heldItems: [...userCash.heldItems, heldCash],
            transactions: [transaction, ...userCash.transactions]
          }
        })
        
        return heldCash
      },
      
      addOrdererHold: (orderId, matchId, feeAmount, totalDays, description) => {
        const { userCash } = get()
        if (!userCash || feeAmount <= 0) return null
        
        const perDayAmount = Math.round(feeAmount / totalDays)
        const heldCash: HeldCash = {
          id: generateId("ohold"),
          orderId,
          matchId,
          amount: feeAmount,
          perDayAmount,
          totalDays,
          completedDays: 0,
          createdAt: getCurrentDateTime(),
          status: "held",
          holdType: "orderer"
        }
        
        // 발주홀드는 availableCash/holdCash에 영향 없음
        // 작업 완료 시 받을 예정 수수료만 기록
        set({
          userCash: {
            ...userCash,
            heldItems: [...userCash.heldItems, heldCash],
          }
        })
        
        return heldCash
      },
      
      releaseOrdererHold: (holdId) => {
        const { userCash } = get()
        if (!userCash) return null
        
        const heldItem = userCash.heldItems.find(h => h.id === holdId && h.holdType === "orderer")
        if (!heldItem || heldItem.status !== "held") return null
        
        const updatedHeldItems = userCash.heldItems.map(h => 
          h.id === holdId ? { ...h, status: "fully_released" as const } : h
        )
        
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "fee_received",
          amount: heldItem.amount,
          balance: userCash.availableCash + heldItem.amount,
          status: "completed",
          description: `작업 완료 수수료 수령`,
          relatedOrderId: heldItem.orderId,
          relatedMatchId: heldItem.matchId,
        }
        
        set({
          userCash: {
            ...userCash,
            totalCash: userCash.totalCash + heldItem.amount,
            availableCash: userCash.availableCash + heldItem.amount,
            heldItems: updatedHeldItems,
            transactions: [transaction, ...userCash.transactions]
          }
        })
        
        return transaction
      },
      
      markDayCompleted: (holdId, dayIndex) => {
        const { userCash } = get()
        if (!userCash) return false
        
        const heldItem = userCash.heldItems.find(h => h.id === holdId)
        if (!heldItem || dayIndex > heldItem.totalDays) return false
        
        const updatedHeldItems = userCash.heldItems.map(h => {
          if (h.id === holdId) {
            return {
              ...h,
              completedDays: dayIndex,
              status: "held" as const // 홀드 유지 (전체 완료 시에도 releaseHeldCash로 별도 해제)
            }
          }
          return h
        })
        
        set({
          userCash: {
            ...userCash,
            heldItems: updatedHeldItems
          }
        })
        
        return true
      },
      
      releaseHeldCash: (holdId) => {
        const { userCash } = get()
        if (!userCash) return null
        
        const heldItem = userCash.heldItems.find(h => h.id === holdId)
        if (!heldItem || heldItem.status === "fully_released") return null
        
        // 홀드 해제: 플랫폼에 수수료 전달 (실제로는 서버에서 처리)
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "matching_release",
          amount: 0, // 홀드 해제, 금액 변동 없음 (이미 홀드 시 차감됨)
          balance: userCash.availableCash,
          status: "completed",
          description: `작업 완료 - 수수료 ${heldItem.amount.toLocaleString()}원 정산`,
          relatedOrderId: heldItem.orderId,
          relatedMatchId: heldItem.matchId,
          totalDays: heldItem.totalDays
        }
        
        const updatedHeldItems = userCash.heldItems.map(h => {
          if (h.id === holdId) {
            return { ...h, status: "fully_released" as const, completedDays: h.totalDays }
          }
          return h
        })
        
        set({
          userCash: {
            ...userCash,
            totalCash: userCash.totalCash - heldItem.amount, // 홀드 해제 → 플랫폼 정산 (사용자 전체 캐시 감소)
            holdCash: userCash.holdCash - heldItem.amount,
            heldItems: updatedHeldItems,
            transactions: [transaction, ...userCash.transactions]
          }
        })
        
        return transaction
      },
      
      refundHeldCash: (holdId, reason) => {
        const { userCash } = get()
        if (!userCash) return null
        
        const heldItem = userCash.heldItems.find(h => h.id === holdId)
        if (!heldItem || heldItem.status === "fully_released" || heldItem.status === "refunded") return null
        
        const refundAmount = heldItem.amount
        const newAvailable = userCash.availableCash + refundAmount
        
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "matching_refund",
          amount: refundAmount,
          balance: newAvailable,
          status: "completed",
          description: reason,
          relatedOrderId: heldItem.orderId,
          relatedMatchId: heldItem.matchId
        }
        
        const updatedHeldItems = userCash.heldItems.map(h => {
          if (h.id === holdId) {
            return { ...h, status: "refunded" as const }
          }
          return h
        })
        
        set({
          userCash: {
            ...userCash,
            availableCash: newAvailable,
            holdCash: userCash.holdCash - refundAmount,
            heldItems: updatedHeldItems,
            transactions: [transaction, ...userCash.transactions]
          }
        })
        
        return transaction
      },
      
      partialRefundHeldCash: (holdId, completedDays, reason) => {
        const { userCash } = get()
        if (!userCash) return null
        
        const heldItem = userCash.heldItems.find(h => h.id === holdId)
        if (!heldItem || completedDays >= heldItem.totalDays) return null
        
        const usedAmount = heldItem.perDayAmount * completedDays      // 사용된 금액 (완료 일수)
        const refundAmount = heldItem.amount - usedAmount             // 환불 금액 (미완료 일수)
        const cancelledDays = heldItem.totalDays - completedDays
        
        const newAvailable = userCash.availableCash + refundAmount
        
        // 사용 거래 (완료된 일수만큼)
        const usedTransaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "matching_use",
          amount: 0, // 이미 홀드에서 차감됨, 상태 변경만
          balance: userCash.availableCash,
          status: "completed",
          description: `${completedDays}일 작업 완료 - 수수료 ${usedAmount.toLocaleString()}원`,
          relatedOrderId: heldItem.orderId,
          relatedMatchId: heldItem.matchId,
          dayIndex: completedDays,
          totalDays: heldItem.totalDays
        }
        
        // 환불 거래 (취소된 일수만큼)
        const refundTransaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "partial_refund",
          amount: refundAmount,
          balance: newAvailable,
          status: "completed",
          description: `${reason} - ${cancelledDays}일분 환불 ${refundAmount.toLocaleString()}원`,
          relatedOrderId: heldItem.orderId,
          relatedMatchId: heldItem.matchId,
          dayIndex: cancelledDays,
          totalDays: heldItem.totalDays
        }
        
        const updatedHeldItems = userCash.heldItems.map(h => {
          if (h.id === holdId) {
            return { 
              ...h, 
              status: "partially_released" as const,
              completedDays
            }
          }
          return h
        })
        
        set({
          userCash: {
            ...userCash,
            totalCash: userCash.totalCash - usedAmount, // 완료분만 플랫폼 정산 (사용자 전체 캐시 감소)
            availableCash: newAvailable,
            holdCash: userCash.holdCash - heldItem.amount,
            heldItems: updatedHeldItems,
            transactions: [refundTransaction, usedTransaction, ...userCash.transactions]
          }
        })
        
        return { refundTransaction, usedTransaction }
      },
      
      useFeeForMatching: (orderId, matchId, amount, description) => {
        const { userCash } = get()
        if (!userCash || amount <= 0 || amount > userCash.availableCash) return null
        
        const newBalance = userCash.availableCash - amount
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "matching_use",
          amount: -amount,
          balance: newBalance,
          status: "completed",
          description,
          relatedOrderId: orderId,
          relatedMatchId: matchId
        }
        
        set({
          userCash: {
            ...userCash,
            totalCash: userCash.totalCash - amount,
            availableCash: newBalance,
            transactions: [transaction, ...userCash.transactions]
          }
        })
        
        return transaction
      },
      
      getTransactions: (limit) => {
        const { userCash } = get()
        if (!userCash) return []
        return limit ? userCash.transactions.slice(0, limit) : userCash.transactions
      },
      
      getTransactionsByType: (type) => {
        const { userCash } = get()
        if (!userCash) return []
        return userCash.transactions.filter(t => t.type === type)
      },
      
      getTransactionsByOrder: (orderId) => {
        const { userCash } = get()
        if (!userCash) return []
        return userCash.transactions.filter(t => t.relatedOrderId === orderId)
      },
      
      getHeldItems: () => {
        const { userCash } = get()
        if (!userCash) return []
        return userCash.heldItems.filter(h => h.status === "held" || h.status === "partially_released")
      },
      
      getHeldItemByOrder: (orderId) => {
        const { userCash } = get()
        if (!userCash) return undefined
        return userCash.heldItems.find(h => h.orderId === orderId)
      },
      
      getTotalCash: () => get().userCash?.totalCash ?? 0,
      getAvailableCash: () => get().userCash?.availableCash ?? 0,
      getHoldCash: () => get().userCash?.holdCash ?? 0,
      
      // 관리자: 전체 사용자 캐시 조회 (현재는 현재 사용자만 반환, 실제로는 API 호출)
      getAllUsersCash: () => {
        const { userCash } = get()
        if (!userCash) return []
        
        // 테스트용 더미 데이터 추가
        return [
          userCash,
          {
            userId: "user-002",
            totalCash: 520000,
            availableCash: 520000,
            holdCash: 0,
            heldItems: [],
            transactions: [
              {
                id: "tx-demo-1",
                userId: "user-002",
                date: "2026-02-03T14:00:00Z",
                type: "charge" as CashTransactionType,
                amount: 500000,
                balance: 500000,
                status: "completed" as CashTransactionStatus,
                description: "가상계좌 입금"
              }
            ],
            depositRequests: [
              {
                id: "dep-req-002",
                userId: "user-002",
                userName: "김철수",
                amount: 300000,
                depositDate: "2026-02-04",
                requestedAt: "2026-02-04T15:00:00Z",
                status: "pending" as DepositRequestStatus,
                note: "국민은행 입금"
              }
            ],
            virtualAccount: {
              bank: "국민",
              accountNumber: "123-456-789012",
              accountHolder: "김철수(장비고)"
            }
          },
          {
            userId: "user-003",
            totalCash: 150000,
            availableCash: 100000,
            holdCash: 50000,
            heldItems: [
              {
                id: "hold-demo-1",
                orderId: "order-demo-001",
                matchId: "match-demo-001",
                amount: 50000,
                perDayAmount: 25000,
                totalDays: 2,
                completedDays: 1,
                createdAt: "2026-02-04T09:00:00Z",
                status: "held" as const
              }
            ],
            transactions: [],
            depositRequests: [],
            virtualAccount: {
              bank: "신한",
              accountNumber: "110-123-456789",
              accountHolder: "이영희(장비고)"
            }
          }
        ]
      },
      
      // 관리자: 캐시 통계
      getCashStatistics: () => {
        const allUsers = get().getAllUsersCash()
        const today = new Date().toDateString()
        
        const todayTransactions = allUsers.flatMap(u => 
          u.transactions.filter(t => new Date(t.date).toDateString() === today)
        )
        
        const todayCharges = todayTransactions.filter(t => t.type === "charge")
        const todayUsages = todayTransactions.filter(t => 
          t.type === "matching_use" || t.type === "withdraw"
        )
        
        const pendingDeposits = allUsers.flatMap(u => 
          (u.depositRequests || []).filter(d => d.status === "pending")
        )
        
        return {
          totalUsers: allUsers.length,
          totalCashSum: allUsers.reduce((sum, u) => sum + u.totalCash, 0),
          totalHoldSum: allUsers.reduce((sum, u) => sum + u.holdCash, 0),
          totalAvailableSum: allUsers.reduce((sum, u) => sum + u.availableCash, 0),
          todayChargeCount: todayCharges.length,
          todayChargeAmount: todayCharges.reduce((sum, t) => sum + t.amount, 0),
          todayUsageCount: todayUsages.length,
          todayUsageAmount: Math.abs(todayUsages.reduce((sum, t) => sum + t.amount, 0)),
          activeHoldsCount: allUsers.flatMap(u => u.heldItems.filter(h => h.status === "held")).length,
          pendingDepositCount: pendingDeposits.length,
          pendingDepositAmount: pendingDeposits.reduce((sum, d) => sum + d.amount, 0)
        }
      },
      
      // 관리자: 입금 확인 요청 목록 조회
      getPendingDepositRequests: () => {
        const allUsers = get().getAllUsersCash()
        return allUsers.flatMap(u => 
          (u.depositRequests || []).filter(d => d.status === "pending")
        )
      },
      
      // 관리자: 입금 확인 승인
      approveDepositRequest: (requestId, userId, adminId, adminName, depositDate) => {
        const { userCash, adminChargeLogs } = get()
        if (!userCash) return null
        
        // 현재는 단일 사용자만 지원 (실제로는 userId로 조회)
        const request = userCash.depositRequests?.find(r => r.id === requestId)
        if (!request || request.status !== "pending") return null
        
        const newBalance = userCash.availableCash + request.amount
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "charge",
          amount: request.amount,
          balance: newBalance,
          status: "completed",
          description: `입금 확인 (${depositDate})`
        }
        
        const log: AdminChargeLog = {
          id: generateId("log"),
          adminId,
          adminName,
          userId: userCash.userId,
          userName: request.userName,
          type: "deposit_approve",
          amount: request.amount,
          depositDate,
          depositRequestId: requestId,
          createdAt: getCurrentDateTime()
        }
        
        set({
          userCash: {
            ...userCash,
            totalCash: userCash.totalCash + request.amount,
            availableCash: newBalance,
            transactions: [transaction, ...userCash.transactions],
            depositRequests: userCash.depositRequests?.map(r => 
              r.id === requestId 
                ? { ...r, status: "approved" as DepositRequestStatus, approvedAt: getCurrentDateTime(), approvedBy: adminName }
                : r
            )
          },
          adminChargeLogs: [log, ...adminChargeLogs]
        })
        
        return { transaction, log }
      },
      
      // 관리자: 입금 확인 거절
      rejectDepositRequest: (requestId, userId, adminId, adminName, reason) => {
        const { userCash, adminChargeLogs } = get()
        if (!userCash) return null
        
        const request = userCash.depositRequests?.find(r => r.id === requestId)
        if (!request || request.status !== "pending") return null
        
        const log: AdminChargeLog = {
          id: generateId("log"),
          adminId,
          adminName,
          userId: userCash.userId,
          userName: request.userName,
          type: "deposit_reject",
          amount: request.amount,
          depositRequestId: requestId,
          reason,
          createdAt: getCurrentDateTime()
        }
        
        set({
          userCash: {
            ...userCash,
            depositRequests: userCash.depositRequests?.map(r => 
              r.id === requestId 
                ? { ...r, status: "rejected" as DepositRequestStatus, rejectedAt: getCurrentDateTime(), rejectedBy: adminName, rejectedReason: reason }
                : r
            )
          },
          adminChargeLogs: [log, ...adminChargeLogs]
        })
        
        return log
      },
      
      // 관리자: 강제 캐시 충전
      adminManualCharge: (userId, amount, adminId, adminName, reason) => {
        const { userCash, adminChargeLogs } = get()
        if (!userCash || amount <= 0) return null
        
        const newBalance = userCash.availableCash + amount
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "charge",
          amount,
          balance: newBalance,
          status: "completed",
          description: `관리자 수동 충전: ${reason}`
        }
        
        const log: AdminChargeLog = {
          id: generateId("log"),
          adminId,
          adminName,
          userId: userCash.userId,
          userName: userCash.virtualAccount.accountHolder,
          type: "manual_charge",
          amount,
          reason,
          createdAt: getCurrentDateTime()
        }
        
        set({
          userCash: {
            ...userCash,
            totalCash: userCash.totalCash + amount,
            availableCash: newBalance,
            transactions: [transaction, ...userCash.transactions]
          },
          adminChargeLogs: [log, ...adminChargeLogs]
        })
        
        return { transaction, log }
      },
      
      // 관리자: 강제 캐시 차감
      adminManualDeduct: (userId, amount, adminId, adminName, reason) => {
        const { userCash, adminChargeLogs } = get()
        if (!userCash || amount <= 0 || userCash.availableCash < amount) return null
        
        const newBalance = userCash.availableCash - amount
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId: userCash.userId,
          date: getCurrentDateTime(),
          type: "withdraw",
          amount: -amount,
          balance: newBalance,
          status: "completed",
          description: `관리자 수동 차감: ${reason}`
        }
        
        const log: AdminChargeLog = {
          id: generateId("log"),
          adminId,
          adminName,
          userId: userCash.userId,
          userName: userCash.virtualAccount.accountHolder,
          type: "manual_deduct",
          amount: -amount,
          reason,
          createdAt: getCurrentDateTime()
        }
        
        set({
          userCash: {
            ...userCash,
            totalCash: userCash.totalCash - amount,
            availableCash: newBalance,
            transactions: [transaction, ...userCash.transactions]
          },
          adminChargeLogs: [log, ...adminChargeLogs]
        })
        
        return { transaction, log }
      },
      
      // 관리자: 충전 로그 조회
      getAdminChargeLogs: (userId) => {
        const { adminChargeLogs } = get()
        if (userId) {
          return adminChargeLogs.filter(log => log.userId === userId)
        }
        return adminChargeLogs
      },
      
      // 사용자: 입금 확인 요청
      requestDepositConfirmation: (amount, depositDate, note) => {
        const { userCash } = get()
        if (!userCash || amount <= 0) return null
        
        const request: DepositRequest = {
          id: generateId("dep-req"),
          userId: userCash.userId,
          userName: userCash.virtualAccount.accountHolder.split("(")[0],
          amount,
          depositDate,
          requestedAt: getCurrentDateTime(),
          status: "pending",
          note
        }
        
        set({
          userCash: {
            ...userCash,
            depositRequests: [request, ...(userCash.depositRequests || [])]
          }
        })
        
        return request
      }
    }),
    {
      name: "cash-storage"
    }
  )
)
