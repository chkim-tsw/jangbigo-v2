import { eq, and } from "drizzle-orm"
import { db } from "@/lib/db"
import {
  orders,
  workDays,
  workConfirmations,
  workPhotos,
  cashTransactions,
  heldCash,
  activityLogs,
} from "@/lib/db/schema"
import { calculateScheduleAddFee, calculateRefund } from "./fee-service"
import { addNotification } from "./order-service"

// ==================== 헬퍼 ====================

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

// ==================== 작업일 수정 ====================

/**
 * updateWorkDay: 작업일 정보(작업내용, 시간, 야간연장 등) 수정
 */
export async function updateWorkDay(
  workDayId: string,
  input: {
    workContent?: string
    workTime?: string
    unitPrice?: number
    nightExtension?: number
    date?: string
    status?: string
    workRecord?: string
  }
) {
  const [day] = await db.select().from(workDays).where(eq(workDays.id, workDayId))
  if (!day) throw new Error("작업일을 찾을 수 없습니다")

  const [updated] = await db
    .update(workDays)
    .set(input)
    .where(eq(workDays.id, workDayId))
    .returning()

  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId: day.orderId,
    type: "workday_updated",
    message: `${day.dayNumber}일차 작업일 수정`,
    details: JSON.stringify(input),
  })

  return updated
}

// ==================== 작업일 추가 ====================

/**
 * addWorkDay: 작업일 추가 (다일 작업 연장)
 * - 수수료 자동 계산 (calculateScheduleAddFee)
 * - 캐시 차감 + 홀드 업데이트
 * - workDays에 새 일차 추가
 */
export async function addWorkDay(params: {
  orderId: string
  contractorId: string
  unitPrice: number       // 만원
  nightExtension?: number // 만원
  date?: string
  workContent?: string
}) {
  const { orderId, contractorId, unitPrice, nightExtension = 0, date, workContent } = params

  // 1. 발주 조회
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!order) throw new Error("발주를 찾을 수 없습니다")

  // 2. 기존 workDays 조회하여 다음 일차 번호 결정
  const existingDays = await db.select().from(workDays).where(eq(workDays.orderId, orderId))
  const nextDayNumber = existingDays.length + 1

  // 3. 수수료 계산
  const fee = await calculateScheduleAddFee(unitPrice, nightExtension, {
    type: order.equipmentType as "sky" | "ladder",
    subType: order.equipmentSubType ?? undefined,
  })

  // 4. 수주자 캐시 차감
  const txId = generateId("tx")
  await db.insert(cashTransactions).values({
    id: txId,
    userId: contractorId,
    type: "matching_use",
    amount: BigInt(-fee) as unknown as number,
    balance: 0,
    status: "completed",
    description: `작업일 추가 수수료 (${nextDayNumber}일차, ${fee.toLocaleString()}원)`,
    relatedOrderId: orderId,
    dayIndex: nextDayNumber,
  })

  // 5. 홀드 업데이트 (totalDays 증가)
  const holds = await db
    .select()
    .from(heldCash)
    .where(and(eq(heldCash.orderId, orderId), eq(heldCash.holdType, "contractor")))

  if (holds[0]) {
    const hold = holds[0]
    const newTotalDays = (hold.totalDays ?? 0) + 1
    const newAmount = Number(hold.amount) + fee
    await db
      .update(heldCash)
      .set({
        totalDays: newTotalDays,
        amount: BigInt(newAmount) as unknown as number,
      })
      .where(eq(heldCash.id, hold.id))
  }

  // 6. workDay 생성
  const workDayId = generateId("wd")
  const [newDay] = await db
    .insert(workDays)
    .values({
      id: workDayId,
      orderId,
      dayNumber: nextDayNumber,
      date: date ?? order.workDate,
      workContent: workContent ?? order.workContent ?? "",
      status: "pending",
      unitPrice,
      nightExtension,
    })
    .returning()

  // 7. 활동 로그
  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "workday_added",
    message: `${nextDayNumber}일차 추가 (수수료: ${fee.toLocaleString()}원)`,
    details: `단가: ${unitPrice}만원, 야간연장: ${nightExtension}만원`,
  })

  // 8. 발주자 알림
  await addNotification({
    recipientId: order.ordererId,
    type: "schedule_added",
    title: "작업일정 추가",
    message: `${nextDayNumber}일차 작업일정이 추가되었습니다.`,
    orderId,
  })

  return { workDay: newDay, fee, dayNumber: nextDayNumber }
}

// ==================== 작업일 삭제 ====================

/**
 * deleteWorkDay: 작업일 삭제
 * - 1일차는 삭제 불가
 * - 완료된 작업일은 삭제 불가
 * - 수수료 환불 처리 (schedule_delete: 패널티 없이 전액 환불)
 */
export async function deleteWorkDay(workDayId: string) {
  const [day] = await db.select().from(workDays).where(eq(workDays.id, workDayId))
  if (!day) throw new Error("작업일을 찾을 수 없습니다")
  if (day.dayNumber === 1) throw new Error("1일차는 삭제할 수 없습니다")
  if (day.status === "completed") throw new Error("완료된 작업일은 삭제할 수 없습니다")

  const [order] = await db.select().from(orders).where(eq(orders.id, day.orderId))
  if (!order || !order.contractorId) throw new Error("매칭된 발주를 찾을 수 없습니다")

  // 환불 계산 (schedule_delete → 전액 환불)
  const holds = await db
    .select()
    .from(heldCash)
    .where(and(eq(heldCash.orderId, day.orderId), eq(heldCash.holdType, "contractor")))

  if (holds[0]) {
    const hold = holds[0]
    const perDayAmount = Number(hold.perDayAmount ?? 0)

    const refund = calculateRefund({
      cancelType: "schedule_delete",
      totalFee: perDayAmount,
    })

    // 수주자에게 환불
    if (refund.contractorRefund > 0) {
      await db.insert(cashTransactions).values({
        id: generateId("tx"),
        userId: order.contractorId,
        type: "matching_refund",
        amount: BigInt(refund.contractorRefund) as unknown as number,
        balance: 0,
        status: "completed",
        description: `작업일 삭제 환불 (${day.dayNumber}일차, ${refund.contractorRefund.toLocaleString()}원)`,
        relatedOrderId: day.orderId,
        dayIndex: day.dayNumber,
      })
    }

    // 홀드 업데이트 (totalDays 감소, amount 감소)
    const newTotalDays = Math.max((hold.totalDays ?? 1) - 1, 1)
    const newAmount = Math.max(Number(hold.amount) - perDayAmount, 0)
    await db
      .update(heldCash)
      .set({
        totalDays: newTotalDays,
        amount: BigInt(newAmount) as unknown as number,
      })
      .where(eq(heldCash.id, hold.id))
  }

  // workDay 삭제
  await db.delete(workDays).where(eq(workDays.id, workDayId))

  // 남은 일차 번호 재정렬
  const remainingDays = await db
    .select()
    .from(workDays)
    .where(eq(workDays.orderId, day.orderId))

  const sorted = remainingDays.sort((a, b) => a.dayNumber - b.dayNumber)
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].dayNumber !== i + 1) {
      await db
        .update(workDays)
        .set({ dayNumber: i + 1 })
        .where(eq(workDays.id, sorted[i].id))
    }
  }

  // 활동 로그
  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId: day.orderId,
    type: "workday_deleted",
    message: `${day.dayNumber}일차 삭제 (환불 처리)`,
  })

  // 발주자 알림
  await addNotification({
    recipientId: order.ordererId,
    type: "schedule_deleted",
    title: "작업일정 삭제",
    message: `${day.dayNumber}일차 작업일정이 삭제되었습니다.`,
    orderId: day.orderId,
  })

  return { orderId: day.orderId, deletedDayNumber: day.dayNumber }
}

// ==================== 전자작업확인서 ====================

/**
 * updateWorkDayConfirmation: 전자작업확인서 저장
 * - 서명 이미지, 업체명, 연락처 저장
 * - 해당 workDay를 completed로 변경
 * - 홀드 completedDays 증가
 * - 발주자에게 알림 발송
 */
export async function updateWorkDayConfirmation(params: {
  workDayId: string
  signatureImage: string
  companyName: string
  phone: string
}) {
  const { workDayId, signatureImage, companyName, phone } = params

  const [day] = await db.select().from(workDays).where(eq(workDays.id, workDayId))
  if (!day) throw new Error("작업일을 찾을 수 없습니다")

  const [order] = await db.select().from(orders).where(eq(orders.id, day.orderId))
  if (!order) throw new Error("발주를 찾을 수 없습니다")

  // 1. 작업확인서 저장 (upsert)
  const existing = await db
    .select()
    .from(workConfirmations)
    .where(eq(workConfirmations.workDayId, workDayId))

  if (existing[0]) {
    await db
      .update(workConfirmations)
      .set({ signatureImage, companyName, phone, signedAt: new Date() })
      .where(eq(workConfirmations.id, existing[0].id))
  } else {
    await db.insert(workConfirmations).values({
      id: generateId("wc"),
      orderId: day.orderId,
      workDayId,
      signatureImage,
      companyName,
      phone,
    })
  }

  // 2. workDay 상태를 completed로 변경
  await db
    .update(workDays)
    .set({ status: "completed" })
    .where(eq(workDays.id, workDayId))

  // 3. 홀드 completedDays 증가
  const holds = await db
    .select()
    .from(heldCash)
    .where(and(eq(heldCash.orderId, day.orderId), eq(heldCash.holdType, "contractor")))

  if (holds[0]) {
    const hold = holds[0]
    const newCompleted = (hold.completedDays ?? 0) + 1
    const isFullyCompleted = newCompleted >= (hold.totalDays ?? 1)

    await db
      .update(heldCash)
      .set({
        completedDays: newCompleted,
        status: isFullyCompleted ? "fully_released" : "partially_released",
      })
      .where(eq(heldCash.id, hold.id))

    // 전체 완료 시 발주 상태 업데이트
    if (isFullyCompleted) {
      await db
        .update(orders)
        .set({ status: "completed" })
        .where(eq(orders.id, day.orderId))
    }
  }

  // 4. 활동 로그
  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId: day.orderId,
    type: "work_confirmed",
    message: `${day.dayNumber}일차 작업확인서 서명 완료`,
  })

  // 5. 발주자 알림
  await addNotification({
    recipientId: order.ordererId,
    type: "work_confirmed",
    title: "작업 확인",
    message: `${day.dayNumber}일차 작업이 확인되었습니다.`,
    orderId: day.orderId,
  })

  // 6. 수주자 알림
  if (order.contractorId) {
    await addNotification({
      recipientId: order.contractorId,
      type: "work_confirmed",
      title: "작업 확인 완료",
      message: `${day.dayNumber}일차 작업확인서가 저장되었습니다.`,
      orderId: day.orderId,
    })
  }

  return { workDayId, orderId: day.orderId, dayNumber: day.dayNumber }
}

// ==================== 작업 사진 저장 ====================

/**
 * savePhotos: 작업 사진 저장 (도착사진, 작업사진)
 */
export async function savePhotos(params: {
  orderId: string
  workDayId: string
  photos: Array<{
    type: "arrival" | "work"
    url: string
  }>
}) {
  const { orderId, workDayId, photos } = params

  const [day] = await db.select().from(workDays).where(eq(workDays.id, workDayId))
  if (!day) throw new Error("작업일을 찾을 수 없습니다")

  const inserted = []
  for (const photo of photos) {
    const [row] = await db
      .insert(workPhotos)
      .values({
        id: generateId("photo"),
        orderId,
        workDayId,
        type: photo.type,
        url: photo.url,
      })
      .returning()
    inserted.push(row)
  }

  await db.insert(activityLogs).values({
    id: generateId("log"),
    orderId,
    type: "photos_uploaded",
    message: `${day.dayNumber}일차 사진 ${photos.length}장 업로드`,
    details: photos.map((p) => p.type).join(", "),
  })

  return { orderId, workDayId, count: inserted.length }
}
