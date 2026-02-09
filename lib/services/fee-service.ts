import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { feeSettings, groupMatchingRules } from "@/lib/db/schema"
import { determineSkyPriceGrade } from "./price-service"

// ==================== 타입 ====================

export type CancelType =
  | "direct_cancel"           // 직접 취소 (수주자가 수수료 포기)
  | "orderer_request_cancel"  // 발주자 요청 취소
  | "mutual_cancel"           // 합의 취소
  | "partial_cancel"          // 부분 취소
  | "schedule_delete"         // 작업일정 삭제

interface FeeResult {
  baseFee: number        // 기본 수수료 (금액 * BASE_RATE)
  additionalFee: number  // 추가 수수료 (등급별 + 유형별)
  totalFee: number
}

interface RefundResult {
  contractorRefund: number
  ordererRefund: number
  platformFee: number
  description: string
}

// ==================== DB 조회 헬퍼 ====================

async function getFeeSetting(key: string): Promise<number> {
  const rows = await db.select().from(feeSettings).where(eq(feeSettings.key, key))
  return rows[0] ? Number(rows[0].value) : 0
}

// ==================== 전체발주 수수료 ====================

/**
 * 수수료 계산 (전체발주)
 * = 금액 * BASE_RATE(10%) + 등급별 추가(스카이) + 유형별 추가
 */
export async function calculateFee(params: {
  amountInWon: number
  equipmentType: "sky" | "ladder"
  tier?: "new" | "mid" | "old"
  workType?: "onsite" | "moving"
}): Promise<FeeResult> {
  const { amountInWon, equipmentType, tier, workType } = params

  const baseRate = await getFeeSetting("BASE_RATE")
  const baseFee = Math.round(amountInWon * (baseRate || 0.1))

  let additionalFee = 0

  if (equipmentType === "sky" && tier) {
    const tierKey = tier === "new" ? "SKY_NEW" : tier === "mid" ? "SKY_MID" : "SKY_OLD"
    additionalFee += await getFeeSetting(tierKey)
  }

  if (equipmentType === "ladder") {
    if (workType === "onsite") {
      additionalFee += await getFeeSetting("LADDER_ONSITE")
    } else if (workType === "moving") {
      additionalFee += await getFeeSetting("LADDER_MOVING")
    }
  }

  return { baseFee, additionalFee, totalFee: baseFee + additionalFee }
}

/**
 * 전체발주 수수료 미리보기 (스카이 등급 자동판정 포함)
 */
export async function calculatePublicFee(params: {
  amountInWon: number
  equipmentType: "sky" | "ladder"
  // 스카이 전용
  equipment?: string
  length?: number
  hours?: number
  arrivalTime?: string
  // 사다리 전용
  workType?: "onsite" | "moving"
}): Promise<FeeResult & { tier?: "new" | "mid" | "old" }> {
  const { amountInWon, equipmentType, equipment, length, hours, arrivalTime, workType } = params

  let tier: "new" | "mid" | "old" | undefined

  if (equipmentType === "sky" && equipment && length && hours) {
    const gradeResult = await determineSkyPriceGrade(equipment, length, hours, amountInWon, arrivalTime)
    if (gradeResult) tier = gradeResult.grade
  }

  const result = await calculateFee({ amountInWon, equipmentType, tier, workType })
  return { ...result, tier }
}

// ==================== 모임방 수수료 ====================

/**
 * 모임방 수수료 계산 (feeTable JSONB 기반)
 * feeTable 구조: { ratePercent: number, fixedAmount: number }
 */
export async function calculateGroupFee(params: {
  groupId: string
  amountInWon: number
}): Promise<FeeResult> {
  const { groupId, amountInWon } = params

  const rules = await db
    .select()
    .from(groupMatchingRules)
    .where(eq(groupMatchingRules.groupId, groupId))

  const feeTable = rules[0]?.feeTable as { ratePercent?: number; fixedAmount?: number } | null

  if (!feeTable) {
    // 기본: 전체발주와 동일하게 10%
    const baseRate = await getFeeSetting("BASE_RATE")
    const baseFee = Math.round(amountInWon * (baseRate || 0.1))
    return { baseFee, additionalFee: 0, totalFee: baseFee }
  }

  const rateFee = feeTable.ratePercent ? Math.round(amountInWon * (feeTable.ratePercent / 100)) : 0
  const fixedFee = feeTable.fixedAmount ?? 0

  return { baseFee: rateFee, additionalFee: fixedFee, totalFee: rateFee + fixedFee }
}

// ==================== 환불 계산 ====================

/**
 * 환불 금액 계산 (5가지 취소 유형)
 */
export function calculateRefund(params: {
  cancelType: CancelType
  totalFee: number
  completedDays?: number
  totalDays?: number
  perDayFee?: number
}): RefundResult {
  const { cancelType, totalFee, completedDays = 0, totalDays = 1, perDayFee } = params

  switch (cancelType) {
    case "direct_cancel":
      // 수주자 수수료 100% 몰수 → 발주자에게 전액 환불
      return {
        contractorRefund: 0,
        ordererRefund: totalFee,
        platformFee: 0,
        description: "수주자 수수료 포기 - 발주자에게 전액 환불",
      }

    case "orderer_request_cancel":
      // 수주자에게 전액 환불
      return {
        contractorRefund: totalFee,
        ordererRefund: 0,
        platformFee: 0,
        description: "발주자 요청 취소 - 수주자에게 전액 환불",
      }

    case "mutual_cancel":
      // 합의 취소: 수주자 전액 환불
      return {
        contractorRefund: totalFee,
        ordererRefund: 0,
        platformFee: 0,
        description: "상호 합의 취소 - 수주자 전액 환불, 재발주 진행",
      }

    case "partial_cancel": {
      // 부분 취소: 완료분 사용, 미완료분 환불
      const dailyFee = perDayFee || Math.round(totalFee / totalDays)
      const usedFee = dailyFee * completedDays
      const refundFee = totalFee - usedFee
      return {
        contractorRefund: refundFee,
        ordererRefund: 0,
        platformFee: usedFee,
        description: `${totalDays}일 중 ${completedDays}일 완료, ${totalDays - completedDays}일분 환불`,
      }
    }

    case "schedule_delete":
      // 작업일정 삭제: 전액 환불, 패널티 없음
      return {
        contractorRefund: totalFee,
        ordererRefund: 0,
        platformFee: 0,
        description: "추가 작업일정 삭제 - 패널티 없이 전액 환불",
      }
  }
}

// ==================== 작업일정 추가/수정 수수료 ====================

/**
 * 작업일정 추가 수수료 = (unitPrice + nightExtension) * 10000 * BASE_RATE + 유형별 추가
 */
export async function calculateScheduleAddFee(
  unitPrice: number,       // 만원
  nightExtension: number = 0, // 만원
  equipmentInfo?: { type: "sky" | "ladder"; subType?: string }
): Promise<number> {
  const totalAmountWon = (unitPrice + nightExtension) * 10000
  const baseRate = await getFeeSetting("BASE_RATE")
  const baseFee = Math.round(totalAmountWon * (baseRate || 0.1))

  let typeFee = 0
  if (equipmentInfo?.type === "ladder") {
    const sub = equipmentInfo.subType || "moving"
    typeFee = sub === "onSite" || sub === "현장"
      ? await getFeeSetting("LADDER_ONSITE")
      : await getFeeSetting("LADDER_MOVING")
  }

  return baseFee + typeFee
}
