import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { orders, activityLogs, notifications, groupMatchingRules } from "@/lib/db/schema"

// ==================== ID 생성 ====================

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

// ==================== 발주 등록 ====================

interface RegisterOrderInput {
  ordererId: string
  ordererName: string
  equipmentType: "sky" | "ladder"
  equipmentSubType?: "moving" | "site"
  tonnage: string
  length?: string
  workFloors?: string
  equipmentOptions?: string[]
  workDate: string
  workDay?: string
  arrivalTime: string
  workDuration: string
  workContent?: string
  location: string
  district?: string
  price: number          // 만원 단위
  priceTier: string      // 'premium' | 'standard' | 'economy'
  paymentType: string
  fee?: number           // 수수료 (원 단위)
  contactPhone?: string
  ordererPhone?: string
  sitePhone?: string
  notes?: string
  dispatchType: string   // 'advance' | 'urgent' | 'same_day'
  orderType?: string     // 'normal' | 'urgent' | 'designated'
  isDesignated?: boolean
  designatedTo?: string
  designatedUser?: string
  groupId?: string
  groupName?: string
  isGroupOrder?: boolean
  acceptDeadline?: number
}

/**
 * 발주 등록
 * - orderId 생성
 * - 모임방 발주 시 groupMatchingRules의 matchingTimeNormal 기반 데드라인 설정
 */
export async function registerOrder(input: RegisterOrderInput) {
  const orderId = generateId("order")

  // 모임방 발주 시 매칭 데드라인 계산
  let acceptDeadline = input.acceptDeadline
  if (input.isGroupOrder && input.groupId && !acceptDeadline) {
    const rules = await db
      .select()
      .from(groupMatchingRules)
      .where(eq(groupMatchingRules.groupId, input.groupId))
    if (rules[0]) {
      const isUrgent = input.dispatchType === "urgent" || input.orderType === "urgent"
      acceptDeadline = isUrgent
        ? (rules[0].matchingTimeUrgent ?? 1)
        : (rules[0].matchingTimeNormal ?? 3)
    }
  }

  const [order] = await db
    .insert(orders)
    .values({
      id: orderId,
      ordererId: input.ordererId,
      ordererName: input.ordererName,
      equipmentType: input.equipmentType,
      equipmentSubType: input.equipmentSubType,
      tonnage: input.tonnage,
      length: input.length,
      workFloors: input.workFloors,
      equipmentOptions: input.equipmentOptions,
      workDate: input.workDate,
      workDay: input.workDay,
      arrivalTime: input.arrivalTime,
      workDuration: input.workDuration,
      workContent: input.workContent,
      location: input.location,
      district: input.district,
      price: input.price,
      priceTier: input.priceTier,
      paymentType: input.paymentType,
      fee: input.fee,
      feeAmount: input.fee,
      contactPhone: input.contactPhone,
      ordererPhone: input.ordererPhone,
      sitePhone: input.sitePhone,
      notes: input.notes,
      dispatchType: input.dispatchType,
      orderType: input.orderType ?? "normal",
      isDesignated: input.isDesignated ?? false,
      designatedTo: input.designatedTo,
      designatedUser: input.designatedUser,
      groupId: input.groupId,
      groupName: input.groupName,
      isGroupOrder: input.isGroupOrder ?? false,
      matchingStatus: "pending",
      status: "pending",
      cancelRequestStatus: "none",
      acceptDeadline,
    })
    .returning()

  // 활동 로그
  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "order_registered",
    message: `발주 등록 (${input.equipmentType === "sky" ? "스카이" : "사다리"} ${input.tonnage})`,
    details: input.isGroupOrder ? `모임방: ${input.groupName}` : "전체발주",
  })

  return order
}

// ==================== 발주 수정 ====================

interface UpdateOrderInput {
  tonnage?: string
  length?: string
  workFloors?: string
  equipmentOptions?: string[]
  workDate?: string
  arrivalTime?: string
  workDuration?: string
  workContent?: string
  location?: string
  price?: number
  priceTier?: string
  fee?: number
  notes?: string
}

export async function updateOrder(orderId: string, input: UpdateOrderInput) {
  const [updated] = await db
    .update(orders)
    .set(input)
    .where(eq(orders.id, orderId))
    .returning()

  if (updated) {
    await db.insert(activityLogs).values({
      id: generateId("log"),
      orderId,
      type: "order_updated",
      message: "발주 정보 수정",
      details: JSON.stringify(input),
    })
  }

  return updated
}

// ==================== 발주 취소 (매칭 전) ====================

export async function cancelOrder(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new Error("발주를 찾을 수 없습니다")
  if (order.matchingStatus !== "pending") {
    throw new Error("매칭 전 발주만 취소할 수 있습니다")
  }

  const [cancelled] = await db
    .update(orders)
    .set({
      matchingStatus: "cancelled" as string,
      status: "cancelled",
    })
    .where(eq(orders.id, orderId))
    .returning()

  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "order_cancelled",
    message: "발주 취소",
  })

  return cancelled
}

// ==================== 알림 헬퍼 ====================

export async function addNotification(params: {
  recipientId: string
  type: string
  title: string
  message: string
  details?: string
  orderId?: string
  priority?: string
}) {
  await db.insert(notifications).values({
    id: generateId("noti"),
    recipientId: params.recipientId,
    type: params.type,
    title: params.title,
    message: params.message,
    details: params.details,
    orderId: params.orderId,
    priority: params.priority ?? "normal",
  })
}
