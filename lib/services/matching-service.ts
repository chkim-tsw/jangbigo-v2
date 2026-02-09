import { eq, and, lt } from "drizzle-orm"
import { db } from "@/lib/db"
import {
  orders,
  workDays,
  cashTransactions,
  heldCash,
  activityLogs,
} from "@/lib/db/schema"
import { calculateFee, calculateRefund, type CancelType } from "./fee-service"
import { addNotification } from "./order-service"

// ==================== 헬퍼 ====================

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * 수주자 캐시 차감 + 거래내역 기록 (트랜잭션 내)
 * 실제 잔액 관리 테이블(user_cash)은 추후 추가 가능
 */
async function deductFee(userId: string, orderId: string, feeAmount: number, matchId: string) {
  await db.insert(cashTransactions).values({
    id: generateId("tx"),
    userId,
    type: "matching_use",
    amount: BigInt(-feeAmount) as unknown as number,
    balance: 0, // 실제 잔액은 user_cash 테이블에서 관리
    status: "completed",
    description: `수주 수수료 차감 (${feeAmount.toLocaleString()}원)`,
    relatedOrderId: orderId,
    relatedMatchId: matchId,
  })
}

// ==================== 수주 승인 ====================

/**
 * approveMatching: 수주 처리
 * 1. 수수료 계산 → 캐시 차감
 * 2. orders 상태 변경 (pending → matched/working, contractorId 설정)
 * 3. 캐시 홀드 생성
 * 4. workDays 생성 (다일이면 복수, 아니면 1일)
 * 5. 알림 발송
 */
export async function approveMatching(params: {
  orderId: string
  contractorId: string
  contractorName?: string
}) {
  const { orderId, contractorId } = params

  // 1. 발주 조회
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new Error("발주를 찾을 수 없습니다")
  if (order.matchingStatus !== "pending") throw new Error("이미 매칭된 발주입니다")
  if (order.ordererId === contractorId) throw new Error("본인이 등록한 발주는 수주할 수 없습니다")

  // 2. 수수료 계산
  const priceInWon = order.price * 10000
  const workType = order.equipmentSubType === "moving" ? "moving" as const : "onsite" as const
  const feeResult = await calculateFee({
    amountInWon: priceInWon,
    equipmentType: order.equipmentType as "sky" | "ladder",
    workType,
  })

  const matchId = generateId("match")

  // 3. 캐시 차감
  await deductFee(contractorId, orderId, feeResult.totalFee, matchId)

  // 4. 발주 상태 업데이트
  const now = new Date()
  await db
    .update(orders)
    .set({
      contractorId,
      matchingStatus: "completed",
      status: "working",
      fee: feeResult.totalFee,
      acceptedAt: now,
    })
    .where(eq(orders.id, orderId))

  // 5. 캐시 홀드 생성
  const durationMatch = order.workDuration.match(/(\d+)\s*일/)
  const totalDays = durationMatch ? Math.max(parseInt(durationMatch[1], 10), 1) : 1
  const perDayAmount = Math.round(feeResult.totalFee / totalDays)

  await db.insert(heldCash).values({
    id: generateId("hold"),
    userId: contractorId,
    orderId,
    matchId,
    amount: BigInt(feeResult.totalFee) as unknown as number,
    perDayAmount: BigInt(perDayAmount) as unknown as number,
    totalDays,
    completedDays: 0,
    status: "held",
    holdType: "contractor",
  })

  // 6. workDays 생성
  for (let i = 1; i <= totalDays; i++) {
    await db.insert(workDays).values({
      id: generateId("wd"),
      orderId,
      dayNumber: i,
      date: order.workDate, // 실제로는 날짜 증분 필요
      workContent: order.workContent ?? "",
      status: "pending",
      unitPrice: order.price,
    })
  }

  // 7. 활동 로그
  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "matching_approved",
    message: "수주 확정",
    details: `수수료: ${feeResult.totalFee.toLocaleString()}원`,
  })

  // 8. 발주자 알림
  await addNotification({
    recipientId: order.ordererId,
    type: "matching_completed",
    title: "매칭 완료",
    message: "발주하신 건에 수주자가 배정되었습니다.",
    orderId,
  })

  return { orderId, matchId, fee: feeResult.totalFee, totalDays }
}

// ==================== 직접 취소 (수수료 몰수) ====================

/**
 * directCancel: 수주자가 수수료를 포기하고 직접 취소
 * - 수주자: 수수료 100% 몰수 (이미 차감됨)
 * - 발주자: 홀드된 수수료 100% 환불
 * - 부분 완료 시: partial_cancelled 처리
 */
export async function directCancel(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order || !order.contractorId) throw new Error("매칭된 발주를 찾을 수 없습니다")

  // 완료된 workDays 수 확인
  const days = await db.select().from(workDays).where(eq(workDays.orderId, orderId))
  const completedDays = days.filter((d) => d.status === "completed").length
  const isPartial = completedDays > 0

  // 홀드 해제
  const holds = await db
    .select()
    .from(heldCash)
    .where(and(eq(heldCash.orderId, orderId), eq(heldCash.holdType, "contractor")))

  for (const hold of holds) {
    if (isPartial) {
      // 부분 취소: 완료분 정산, 미완료분은 환불 없음 (직접취소이므로 몰수)
      const refund = calculateRefund({
        cancelType: "direct_cancel",
        totalFee: Number(hold.amount),
      })

      await db
        .update(heldCash)
        .set({ status: "fully_released", completedDays })
        .where(eq(heldCash.id, hold.id))

      // 발주자에게 환불
      if (refund.ordererRefund > 0) {
        await db.insert(cashTransactions).values({
          id: generateId("tx"),
          userId: order.ordererId,
          type: "matching_refund",
          amount: BigInt(refund.ordererRefund) as unknown as number,
          balance: 0,
          status: "completed",
          description: "직접 취소 - 발주자 환불",
          relatedOrderId: orderId,
        })
      }
    } else {
      await db.update(heldCash).set({ status: "refunded" }).where(eq(heldCash.id, hold.id))

      // 발주자에게 환불
      await db.insert(cashTransactions).values({
        id: generateId("tx"),
        userId: order.ordererId,
        type: "matching_refund",
        amount: BigInt(Number(hold.amount)) as unknown as number,
        balance: 0,
        status: "completed",
        description: "직접 취소 - 발주자 전액 환불",
        relatedOrderId: orderId,
      })
    }
  }

  // 발주 상태 업데이트
  await db
    .update(orders)
    .set({
      status: isPartial ? "partial_cancelled" : "cancelled",
      cancelRequestStatus: "approved",
    })
    .where(eq(orders.id, orderId))

  // 활동 로그
  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "direct_cancel",
    message: isPartial ? "부분 취소 (수수료 포기)" : "직접 취소 (수수료 포기)",
  })

  // 발주자 알림 (재발주 옵션 포함)
  await addNotification({
    recipientId: order.ordererId,
    type: "order_cancelled",
    title: "수주 취소 알림",
    message: `수주자가 수수료를 포기하고 취소하였습니다.\n재발주 하시겠습니까?`,
    orderId,
    priority: "high",
  })

  return { orderId, isPartial, completedDays }
}

// ==================== 발주자에게 취소 요청 ====================

export async function requestCancelToOrderer(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order || !order.contractorId) throw new Error("매칭된 발주를 찾을 수 없습니다")

  await db
    .update(orders)
    .set({ cancelRequestStatus: "requested" })
    .where(eq(orders.id, orderId))

  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "cancel_requested",
    message: "수주자가 취소를 요청했습니다",
  })

  await addNotification({
    recipientId: order.ordererId,
    type: "cancel_request",
    title: "취소 요청",
    message: "수주자가 작업 취소를 요청했습니다. 승인/거절해주세요.",
    orderId,
    priority: "high",
  })

  return { orderId }
}

// ==================== 발주자 응답 ====================

export async function ordererResponse(
  orderId: string,
  response: "approve" | "reject" | "auto_reorder"
) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new Error("발주를 찾을 수 없습니다")

  if (response === "approve" || response === "auto_reorder") {
    // 취소 승인 → 수주자 수수료 전액 환불
    const holds = await db
      .select()
      .from(heldCash)
      .where(and(eq(heldCash.orderId, orderId), eq(heldCash.holdType, "contractor")))

    for (const hold of holds) {
      await db.update(heldCash).set({ status: "refunded" }).where(eq(heldCash.id, hold.id))

      // 수주자 환불
      await db.insert(cashTransactions).values({
        id: generateId("tx"),
        userId: hold.userId,
        type: "matching_refund",
        amount: BigInt(Number(hold.amount)) as unknown as number,
        balance: 0,
        status: "completed",
        description: "합의 취소 - 수주자 전액 환불",
        relatedOrderId: orderId,
      })
    }

    await db
      .update(orders)
      .set({
        status: "cancelled",
        cancelRequestStatus: "approved",
        contractorId: null,
        matchingStatus: response === "auto_reorder" ? "pending" : ("cancelled" as string),
      })
      .where(eq(orders.id, orderId))

    // 수주자 알림
    if (order.contractorId) {
      await addNotification({
        recipientId: order.contractorId,
        type: "cancel_approved",
        title: "취소 승인",
        message: "발주자가 취소를 승인했습니다. 수수료가 전액 환불됩니다.",
        orderId,
      })
    }

    await db.insert(activityLogs).values({
      id: generateId("log"),
      orderId,
      type: "cancel_approved",
      message: response === "auto_reorder" ? "취소 승인 + 재발주" : "취소 승인",
    })
  } else {
    // 거절
    await db
      .update(orders)
      .set({ cancelRequestStatus: "rejected" })
      .where(eq(orders.id, orderId))

    if (order.contractorId) {
      await addNotification({
        recipientId: order.contractorId,
        type: "cancel_rejected",
        title: "취소 거절",
        message: "발주자가 취소 요청을 거절했습니다. 작업을 계속 진행해주세요.",
        orderId,
      })
    }

    await db.insert(activityLogs).values({
      id: generateId("log"),
      orderId,
      type: "cancel_rejected",
      message: "취소 거절",
    })
  }

  return { orderId, response }
}

// ==================== 모임방 → 전체발주 전환 ====================

export async function expandToPublicOrder(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new Error("발주를 찾을 수 없습니다")

  await db
    .update(orders)
    .set({
      isGroupOrder: false,
      groupId: null,
      groupName: null,
      matchingStatus: "pending",
    })
    .where(eq(orders.id, orderId))

  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "expand_to_public",
    message: `모임방(${order.groupName}) → 전체발주 전환`,
  })

  return { orderId }
}

// ==================== 연합모임방 전파 ====================

export async function forwardToAllianceGroup(orderId: string, targetGroupId: string, targetGroupName: string) {
  // 기존 발주 복제 → 새 모임방에 발주 등록
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new Error("발주를 찾을 수 없습니다")

  await db
    .update(orders)
    .set({
      groupId: targetGroupId,
      groupName: targetGroupName,
      matchingStatus: "pending",
    })
    .where(eq(orders.id, orderId))

  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "forward_to_alliance",
    message: `연합모임방 전파: ${targetGroupName}`,
  })

  return { orderId, targetGroupId }
}

// ==================== 매칭 타임아웃 처리 ====================

/**
 * 모임방 매칭 타임아웃 자동 처리
 * - 매칭 데드라인이 지난 모임방 발주를 전체발주로 전환
 */
export async function checkGroupMatchingTimeout() {
  // acceptDeadline(분) 기준으로 초과된 모임방 발주 조회
  const pendingGroupOrders = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.matchingStatus, "pending"),
        eq(orders.isGroupOrder, true)
      )
    )

  const now = Date.now()
  const expanded: string[] = []

  for (const order of pendingGroupOrders) {
    if (!order.acceptDeadline || !order.registeredAt) continue
    const deadlineMs = order.registeredAt.getTime() + order.acceptDeadline * 60 * 1000
    if (now > deadlineMs) {
      await expandToPublicOrder(order.id)
      expanded.push(order.id)
    }
  }

  return { expandedCount: expanded.length, expandedOrderIds: expanded }
}
