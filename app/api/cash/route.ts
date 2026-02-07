import { NextRequest, NextResponse } from "next/server"
import type { 
  CashTransactionType, 
  CashTransaction, 
  HeldCash,
  UserCash 
} from "@/lib/cash-store"

// ==================== API 전용 타입 ====================

export interface UserCashSummary extends Omit<UserCash, 'transactions' | 'depositRequests'> {
  recentTransactions: CashTransaction[]
}

interface ApiUserCashSummary {
  userId: string
  totalCash: number
  availableCash: number
  holdCash: number
  heldItems: HeldCash[]
  recentTransactions: CashTransaction[]
  virtualAccount: {
    bank: string
    accountNumber: string
    accountHolder: string
  }
}

// ==================== 인메모리 데이터 (실제는 DB) ====================

// 전체 사용자 캐시 데이터 (관리자용)
const allUsersCash: Map<string, UserCashSummary> = new Map()

// 초기 테스트 데이터
allUsersCash.set("user-001", {
  userId: "user-001",
  totalCash: 388000,
  availableCash: 358000,
  holdCash: 30000,
  heldItems: [
    {
      id: "hold-001",
      orderId: "order-123",
      matchId: "match-456",
      amount: 30000,
      perDayAmount: 10000,
      totalDays: 3,
      completedDays: 0,
      createdAt: "2026-01-28T10:00:00Z",
      status: "held"
    }
  ],
  recentTransactions: [
    {
      id: "tx-001",
      userId: "user-001",
      date: "2026-02-01T10:30:00Z",
      type: "charge",
      amount: 1000000,
      balance: 1388000,
      status: "completed",
      description: "가상계좌 입금"
    },
    {
      id: "tx-002",
      userId: "user-001",
      date: "2026-01-28T14:20:00Z",
      type: "matching_hold",
      amount: -30000,
      balance: 1358000,
      status: "held",
      description: "5톤 스카이 외벽작업 - 3일",
      relatedOrderId: "order-123",
      totalDays: 3
    }
  ],
  virtualAccount: {
    bank: "우리",
    accountNumber: "2827-5252-618285",
    accountHolder: "김철형(장비고)"
  }
})

// ==================== API 핸들러 ====================

/**
 * GET /api/cash
 * - ?userId=xxx : 특정 사용자 캐시 조회
 * - ?admin=true : 전체 사용자 캐시 조회 (관리자)
 * - ?summary=true : 전체 통계 요약 (관리자)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get("userId")
  const isAdmin = searchParams.get("admin") === "true"
  const isSummary = searchParams.get("summary") === "true"
  
  // 관리자: 전체 통계 요약
  if (isAdmin && isSummary) {
    let totalCashAll = 0
    let totalHoldAll = 0
    let totalAvailableAll = 0
    let totalUsers = 0
    
    allUsersCash.forEach((user) => {
      totalCashAll += user.totalCash
      totalHoldAll += user.holdCash
      totalAvailableAll += user.availableCash
      totalUsers++
    })
    
    return NextResponse.json({
      success: true,
      data: {
        totalUsers,
        totalCashAll,
        totalHoldAll,
        totalAvailableAll,
        updatedAt: new Date().toISOString()
      }
    })
  }
  
  // 관리자: 전체 사용자 목록
  if (isAdmin) {
    const users: UserCashSummary[] = []
    allUsersCash.forEach((user) => users.push(user))
    
    return NextResponse.json({
      success: true,
      data: users
    })
  }
  
  // 특정 사용자 조회
  if (userId) {
    const userCash = allUsersCash.get(userId)
    if (!userCash) {
      return NextResponse.json({
        success: false,
        error: "User not found"
      }, { status: 404 })
    }
    
    return NextResponse.json({
      success: true,
      data: userCash
    })
  }
  
  return NextResponse.json({
    success: false,
    error: "userId or admin parameter required"
  }, { status: 400 })
}

/**
 * POST /api/cash
 * 캐시 작업 수행
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, userId, ...params } = body
    
    if (!userId) {
      return NextResponse.json({
        success: false,
        error: "userId is required"
      }, { status: 400 })
    }
    
    // 사용자 데이터 가져오기 (없으면 생성)
    let userCash = allUsersCash.get(userId)
    if (!userCash) {
      userCash = {
        userId,
        totalCash: 0,
        availableCash: 0,
        holdCash: 0,
        heldItems: [],
        recentTransactions: [],
        virtualAccount: {
          bank: "우리",
          accountNumber: generateVirtualAccount(),
          accountHolder: `${userId}(장비고)`
        }
      }
      allUsersCash.set(userId, userCash)
    }
    
    switch (action) {
      case "charge": {
        // 캐시 충전
        const { amount, description = "가상계좌 입금" } = params
        if (!amount || amount <= 0) {
          return NextResponse.json({ success: false, error: "Invalid amount" }, { status: 400 })
        }
        
        const newBalance = userCash.availableCash + amount
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId,
          date: new Date().toISOString(),
          type: "charge",
          amount,
          balance: newBalance,
          status: "completed",
          description
        }
        
        userCash.totalCash += amount
        userCash.availableCash = newBalance
        userCash.recentTransactions.unshift(transaction)
        
        return NextResponse.json({ success: true, data: { transaction, userCash } })
      }
      
      case "withdraw": {
        // 캐시 출금
        const { amount, description = "출금 신청" } = params
        if (!amount || amount <= 0 || amount > userCash.availableCash) {
          return NextResponse.json({ success: false, error: "Invalid or insufficient amount" }, { status: 400 })
        }
        
        const newBalance = userCash.availableCash - amount
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId,
          date: new Date().toISOString(),
          type: "withdraw",
          amount: -amount,
          balance: newBalance,
          status: "completed",
          description
        }
        
        userCash.totalCash -= amount
        userCash.availableCash = newBalance
        userCash.recentTransactions.unshift(transaction)
        
        return NextResponse.json({ success: true, data: { transaction, userCash } })
      }
      
      case "hold": {
        // 매칭 시 홀드
        const { orderId, matchId, amount, totalDays, description } = params
        if (!orderId || !matchId || !amount || !totalDays) {
          return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 })
        }
        if (amount > userCash.availableCash) {
          return NextResponse.json({ success: false, error: "Insufficient balance" }, { status: 400 })
        }
        
        const perDayAmount = Math.round(amount / totalDays)
        const heldCash: HeldCash = {
          id: generateId("hold"),
          orderId,
          matchId,
          amount,
          perDayAmount,
          totalDays,
          completedDays: 0,
          createdAt: new Date().toISOString(),
          status: "held"
        }
        
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId,
          date: new Date().toISOString(),
          type: "matching_hold",
          amount: -amount,
          balance: userCash.availableCash - amount,
          status: "held",
          description: description || `${totalDays}일 작업 수수료 홀드`,
          relatedOrderId: orderId,
          relatedMatchId: matchId,
          totalDays
        }
        
        userCash.availableCash -= amount
        userCash.holdCash += amount
        userCash.heldItems.push(heldCash)
        userCash.recentTransactions.unshift(transaction)
        
        return NextResponse.json({ success: true, data: { heldCash, transaction, userCash } })
      }
      
      case "release": {
        // 전체 작업 완료 - 홀드 해제
        const { holdId } = params
        const heldItem = userCash.heldItems.find(h => h.id === holdId)
        if (!heldItem || heldItem.status !== "held") {
          return NextResponse.json({ success: false, error: "Hold not found or already released" }, { status: 400 })
        }
        
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId,
          date: new Date().toISOString(),
          type: "matching_release",
          amount: 0,
          balance: userCash.availableCash,
          status: "completed",
          description: `작업 완료 - 수수료 ${heldItem.amount.toLocaleString()}원 정산`,
          relatedOrderId: heldItem.orderId,
          relatedMatchId: heldItem.matchId,
          totalDays: heldItem.totalDays
        }
        
        heldItem.status = "fully_released"
        heldItem.completedDays = heldItem.totalDays
        userCash.holdCash -= heldItem.amount
        userCash.totalCash -= heldItem.amount // 플랫폼으로 수수료 이전
        userCash.recentTransactions.unshift(transaction)
        
        return NextResponse.json({ success: true, data: { transaction, userCash } })
      }
      
      case "refund": {
        // 전체 취소 환불
        const { holdId, reason } = params
        const heldItem = userCash.heldItems.find(h => h.id === holdId)
        if (!heldItem || heldItem.status === "fully_released" || heldItem.status === "refunded") {
          return NextResponse.json({ success: false, error: "Cannot refund this hold" }, { status: 400 })
        }
        
        const refundAmount = heldItem.amount
        const transaction: CashTransaction = {
          id: generateId("tx"),
          userId,
          date: new Date().toISOString(),
          type: "matching_refund",
          amount: refundAmount,
          balance: userCash.availableCash + refundAmount,
          status: "completed",
          description: reason || "매칭 취소로 인한 환불",
          relatedOrderId: heldItem.orderId,
          relatedMatchId: heldItem.matchId
        }
        
        heldItem.status = "refunded"
        userCash.availableCash += refundAmount
        userCash.holdCash -= refundAmount
        userCash.recentTransactions.unshift(transaction)
        
        return NextResponse.json({ success: true, data: { transaction, userCash } })
      }
      
      case "partial_refund": {
        // 부분 취소 환불 (3일 중 2일 완료, 1일 취소)
        const { holdId, completedDays, reason } = params
        const heldItem = userCash.heldItems.find(h => h.id === holdId)
        if (!heldItem || completedDays >= heldItem.totalDays) {
          return NextResponse.json({ success: false, error: "Invalid partial refund" }, { status: 400 })
        }
        
        const usedAmount = heldItem.perDayAmount * completedDays
        const refundAmount = heldItem.amount - usedAmount
        const cancelledDays = heldItem.totalDays - completedDays
        
        // 사용 거래
        const usedTransaction: CashTransaction = {
          id: generateId("tx"),
          userId,
          date: new Date().toISOString(),
          type: "matching_use",
          amount: 0,
          balance: userCash.availableCash,
          status: "completed",
          description: `${completedDays}일 작업 완료 - 수수료 ${usedAmount.toLocaleString()}원`,
          relatedOrderId: heldItem.orderId,
          dayIndex: completedDays,
          totalDays: heldItem.totalDays
        }
        
        // 환불 거래
        const refundTransaction: CashTransaction = {
          id: generateId("tx"),
          userId,
          date: new Date().toISOString(),
          type: "partial_refund",
          amount: refundAmount,
          balance: userCash.availableCash + refundAmount,
          status: "completed",
          description: `${reason || "합의 취소"} - ${cancelledDays}일분 환불 ${refundAmount.toLocaleString()}원`,
          relatedOrderId: heldItem.orderId,
          dayIndex: cancelledDays,
          totalDays: heldItem.totalDays
        }
        
        heldItem.status = "partially_released"
        heldItem.completedDays = completedDays
        userCash.availableCash += refundAmount
        userCash.holdCash -= heldItem.amount
        userCash.totalCash -= usedAmount // 사용된 수수료는 플랫폼으로
        userCash.recentTransactions.unshift(refundTransaction)
        userCash.recentTransactions.unshift(usedTransaction)
        
        return NextResponse.json({ 
          success: true, 
          data: { 
            usedTransaction, 
            refundTransaction, 
            usedAmount,
            refundAmount,
            userCash 
          } 
        })
      }
      
      default:
        return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 })
    }
  } catch (error) {
    console.error("Cash API error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

// ==================== 유틸리티 ====================

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

function generateVirtualAccount(): string {
  const prefix = "2827"
  const middle = Math.floor(1000 + Math.random() * 9000).toString()
  const suffix = Math.floor(100000 + Math.random() * 900000).toString()
  return `${prefix}-${middle}-${suffix}`
}
