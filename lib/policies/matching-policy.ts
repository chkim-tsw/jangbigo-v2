/**
 * 매칭 및 취소 정책 중앙 관리 모듈
 * 
 * 모든 매칭, 취소, 환불 관련 정책을 한 곳에서 관리합니다.
 * 정책 변경 시 이 파일만 수정하면 전체 앱에 적용됩니다.
 */

// ==================== 수수료 정책 ====================

export const FeePolicy = {
  // 기본 수수료율 (10%)
  BASE_RATE: 0.1,
  
  // 스카이 단가 등급별 추가 수수료
  SKY_TIER_FEE: {
    new: 20000,    // 신단가 (1-2등급)
    mid: 10000,    // 중단가 (3등급)
    old: 0,        // 구단가 (4-5등급)
  } as const,
  
  // 스카이 유형별 추가 수수료
  SKY_TYPE_FEE: {
    onsite: 5000,      // 현장: +5천원
    loading: 3000,     // 상차: +3천원
    unloading: 3000,   // 하차: +3천원
    loadUnload: 6000,  // 상하차: +6천원
  } as const,
  
  // 사다리 유형별 추가 수수료
  LADDER_TYPE_FEE: {
    moving: 3000,   // 이삿짐: +3천원
    onsite: 5000,   // 현장: +5천원
  } as const,
} as const

// ==================== 취소 유형 정의 ====================

export type CancelType = 
  | "direct_cancel"           // 직접 취소 (수주자가 수수료 포기하고 취소)
  | "orderer_request_cancel"  // 발주자 요청 취소 (발주자가 취소 요청)
  | "mutual_cancel"           // 합의 취소 (수주자 요청 -> 발주자 승인)
  | "partial_cancel"          // 부분 취소 (일부 완료 후 취소)
  | "schedule_delete"         // 작업일정 삭제 (추가된 일정만)

// ==================== 환불 정책 ====================

export const RefundPolicy = {
  /**
   * 직접 취소 (수주자가 일방적으로 취소)
   * - 수주자: 수수료 100% 몰수 (환불 없음)
   * - 발주자: 홀드된 수수료 100% 돌려받음
   */
  DIRECT_CANCEL: {
    contractorRefundRate: 0,    // 수주자 환불율: 0%
    ordererRefundRate: 1,       // 발주자 환불율: 100%
    description: "수주자 수수료 포기 - 발주자에게 전액 환불",
  },
  
  /**
   * 발주자 요청 취소 (발주자가 일방적으로 취소)
   * - 수주자: 수수료 100% 환불
   * - 발주자: 환불 없음 (이미 지불한 상태 아님)
   */
  ORDERER_REQUEST_CANCEL: {
    contractorRefundRate: 1,    // 수주자 환불율: 100%
    ordererRefundRate: 0,       // 발주자 환불율: 0% (해당 없음)
    description: "발주자 요청 취소 - 수주자에게 전액 환불",
  },
  
  /**
   * 합의 취소 (수주자 요청 -> 발주자 승인)
   * - 수주자: 수수료 100% 환불
   * - 발주자: 재발주 진행
   */
  MUTUAL_CANCEL: {
    contractorRefundRate: 1,    // 수주자 환불율: 100%
    ordererRefundRate: 0,       // 발주자 환불율: 0% (재발주로 처리)
    description: "상호 합의 취소 - 수주자 전액 환불, 재발주 진행",
  },
  
  /**
   * 부분 취소 (일부 작업 완료 후 취소)
   * - 완료된 일차: 수수료 사용 처리
   * - 미완료 일차: 환불 처리
   */
  PARTIAL_CANCEL: {
    completedDayRate: 1,        // 완료 일차 사용율: 100%
    remainingDayRefundRate: 1,  // 미완료 일차 환불율: 100%
    description: "부분 취소 - 완료분 사용, 미완료분 환불",
  },
  
  /**
   * 작업일정 삭제 (추가된 일정만 삭제 가능)
   * - 1일차(원본): 삭제 불가, 수정만 가능
   * - 2일차 이상(추가분): 패널티 없이 전액 환불
   */
  SCHEDULE_DELETE: {
    refundRate: 1,              // 환불율: 100%
    hasPenalty: false,          // 패널티 없음
    allowFirstDay: false,       // 1일차 삭제 불가
    description: "추가 작업일정 삭제 - 패널티 없이 전액 환불",
  },
} as const

// ==================== 정책 계산 함수 ====================

/**
 * 수수료 계산 함수
 */
export function calculateFee(params: {
  amount: number           // 금액 (원)
  equipmentType: "스카이" | "사다리"
  tier?: "new" | "mid" | "old"  // 스카이 단가 등급
  workType?: "onsite" | "moving" | "loading" | "unloading" | "loadUnload"  // 작업 유형
}): {
  baseFee: number
  additionalFee: number
  totalFee: number
} {
  const { amount, equipmentType, tier, workType } = params
  
  // 기본 수수료 (10%)
  const baseFee = Math.round(amount * FeePolicy.BASE_RATE)
  
  let additionalFee = 0
  
  if (equipmentType === "스카이") {
    // 단가 등급별 추가 수수료
    if (tier) {
      additionalFee += FeePolicy.SKY_TIER_FEE[tier]
    }
    // 유형별 추가 수수료
    if (workType && workType in FeePolicy.SKY_TYPE_FEE) {
      additionalFee += FeePolicy.SKY_TYPE_FEE[workType as keyof typeof FeePolicy.SKY_TYPE_FEE]
    }
  } else if (equipmentType === "사다리") {
    // 유형별 추가 수수료
    if (workType === "moving") {
      additionalFee += FeePolicy.LADDER_TYPE_FEE.moving
    } else if (workType === "onsite") {
      additionalFee += FeePolicy.LADDER_TYPE_FEE.onsite
    }
  }
  
  return {
    baseFee,
    additionalFee,
    totalFee: baseFee + additionalFee,
  }
}

/**
 * 작업일정 추가 수수료 계산 (금액의 10% + 장비 유형별 추가 수수료)
 * @param equipmentInfo - 장비 유형 정보 (선택). sky/ladder + 세부 유형
 */
export function calculateScheduleAddFee(
  unitPrice: number, 
  nightExtension: number = 0,
  equipmentInfo?: { type: "sky" | "ladder"; subType?: string }
): number {
  const totalAmount = (unitPrice + nightExtension) * 10000 // 만원 -> 원
  const baseFee = Math.round(totalAmount * FeePolicy.BASE_RATE)
  
  // 장비 유형별 추가 수수료
  let typeFee = 0
  if (equipmentInfo) {
    if (equipmentInfo.type === "ladder") {
      const sub = equipmentInfo.subType || "moving"
      typeFee = sub === "onSite" || sub === "현장" 
        ? FeePolicy.LADDER_TYPE_FEE.onsite 
        : FeePolicy.LADDER_TYPE_FEE.moving
    } else if (equipmentInfo.type === "sky") {
      // 스카이는 별도 calculateSkyFee 사용하므로 여기서는 추가 없음
      typeFee = 0
    }
  }
  
  return baseFee + typeFee
}

/**
 * 환불 금액 계산 함수
 */
export function calculateRefund(params: {
  cancelType: CancelType
  totalFee: number          // 총 수수료
  completedDays?: number    // 완료된 일수
  totalDays?: number        // 전체 일수
  perDayFee?: number        // 일당 수수료
}): {
  contractorRefund: number  // 수주자 환불 금액
  ordererRefund: number     // 발주자 환불 금액
  platformFee: number       // 플랫폼 수수료 (사용됨)
  description: string
} {
  const { cancelType, totalFee, completedDays = 0, totalDays = 1, perDayFee } = params
  
  switch (cancelType) {
    case "direct_cancel": {
      // 직접 취소: 수주자 0%, 발주자 100%
      const policy = RefundPolicy.DIRECT_CANCEL
      return {
        contractorRefund: 0,
        ordererRefund: totalFee,
        platformFee: 0,
        description: policy.description,
      }
    }
    
    case "orderer_request_cancel": {
      // 발주자 요청 취소: 수주자 100%
      const policy = RefundPolicy.ORDERER_REQUEST_CANCEL
      return {
        contractorRefund: totalFee,
        ordererRefund: 0,
        platformFee: 0,
        description: policy.description,
      }
    }
    
    case "mutual_cancel": {
      // 합의 취소: 수주자 100%
      const policy = RefundPolicy.MUTUAL_CANCEL
      return {
        contractorRefund: totalFee,
        ordererRefund: 0,
        platformFee: 0,
        description: policy.description,
      }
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
    
    case "schedule_delete": {
      // 작업일정 삭제: 전액 환불
      const policy = RefundPolicy.SCHEDULE_DELETE
      return {
        contractorRefund: totalFee,
        ordererRefund: 0,
        platformFee: 0,
        description: policy.description,
      }
    }
    
    default:
      return {
        contractorRefund: 0,
        ordererRefund: 0,
        platformFee: 0,
        description: "알 수 없는 취소 유형",
      }
  }
}

/**
 * 1일차 삭제 가능 여부 체크
 */
export function canDeleteWorkDay(dayNumber: number): boolean {
  return dayNumber !== 1 && RefundPolicy.SCHEDULE_DELETE.allowFirstDay === false
}

/**
 * 환불 메시지 생성
 */
export function getRefundMessage(params: {
  cancelType: CancelType
  amount: number
  completedDays?: number
  totalDays?: number
}): string {
  const { cancelType, amount, completedDays, totalDays } = params
  
  switch (cancelType) {
    case "direct_cancel":
      return `수주자가 수수료를 포기하고 취소하였습니다.\n(발주자에게 ${amount.toLocaleString()}원 환불)`
      
    case "orderer_request_cancel":
      return `발주자가 작업을 취소하였습니다.\n(수주자에게 ${amount.toLocaleString()}원 환불)`
      
    case "mutual_cancel":
      return `상호 합의로 취소되었습니다.\n(수주자에게 ${amount.toLocaleString()}원 환불)`
      
    case "partial_cancel":
      return `부분 취소 처리되었습니다.\n(${totalDays}일 중 ${completedDays}일 완료, ${amount.toLocaleString()}원 환불)`
      
    case "schedule_delete":
      return `작업일정이 삭제되었습니다.\n(${amount.toLocaleString()}원 환불)`
      
    default:
      return "취소 처리되었습니다."
  }
}

/**
 * 알림 메시지 생성 (발주자/수주자용)
 */
export function getCancelNotificationMessage(params: {
  cancelType: CancelType
  isOrderer: boolean        // 발주자 여부
  amount: number
  completedDays?: number
  totalDays?: number
}): { title: string; message: string } {
  const { cancelType, isOrderer, amount, completedDays, totalDays } = params
  
  if (cancelType === "direct_cancel") {
    if (isOrderer) {
      return {
        title: "수주 취소 알림",
        message: `수주자가 수수료를 포기하고 취소하였습니다.\n(${amount.toLocaleString()}원이 환불됩니다)\n재발주 하시겠습니까?`,
      }
    } else {
      return {
        title: "취소 완료",
        message: `직접 취소가 완료되었습니다.\n(수수료 ${amount.toLocaleString()}원이 차감되었습니다)`,
      }
    }
  }
  
  if (cancelType === "orderer_request_cancel") {
    if (isOrderer) {
      return {
        title: "취소 완료",
        message: "작업이 취소되었습니다.",
      }
    } else {
      return {
        title: "발주 취소 알림",
        message: `발주자가 작업을 취소하였습니다.\n(${amount.toLocaleString()}원이 환불됩니다)`,
      }
    }
  }
  
  if (cancelType === "mutual_cancel") {
    return {
      title: "합의 취소 완료",
      message: `상호 합의로 취소가 완료되었습니다.\n${isOrderer ? "재발주를 진행해주세요." : `(${amount.toLocaleString()}원이 환불됩니다)`}`,
    }
  }
  
  if (cancelType === "partial_cancel") {
    const remainingDays = (totalDays || 1) - (completedDays || 0)
    return {
      title: "부분 취소 완료",
      message: `${totalDays}일 중 ${completedDays}일 완료, ${remainingDays}일 취소되었습니다.\n${isOrderer ? "미완료분에 대해 재발주가 가능합니다." : `(${amount.toLocaleString()}원이 환불됩니다)`}`,
    }
  }
  
  return {
    title: "취소 완료",
    message: "취소가 완료되었습니다.",
  }
}

// ==================== 정책 요약 (관리자/문서용) ====================

export const PolicySummary = {
  fees: {
    description: "수수료 정책",
    baseRate: `기본 ${FeePolicy.BASE_RATE * 100}%`,
    skyTierFee: {
      new: `신단가(1-2등급): +${FeePolicy.SKY_TIER_FEE.new.toLocaleString()}원`,
      mid: `중단가(3등급): +${FeePolicy.SKY_TIER_FEE.mid.toLocaleString()}원`,
      old: `구단가(4-5등급): +${FeePolicy.SKY_TIER_FEE.old.toLocaleString()}원`,
    },
    ladderTypeFee: {
      moving: `이삿짐: +${FeePolicy.LADDER_TYPE_FEE.moving.toLocaleString()}원`,
      onsite: `현장: +${FeePolicy.LADDER_TYPE_FEE.onsite.toLocaleString()}원`,
    },
  },
  refunds: {
    directCancel: RefundPolicy.DIRECT_CANCEL.description,
    ordererRequestCancel: RefundPolicy.ORDERER_REQUEST_CANCEL.description,
    mutualCancel: RefundPolicy.MUTUAL_CANCEL.description,
    partialCancel: RefundPolicy.PARTIAL_CANCEL.description,
    scheduleDelete: RefundPolicy.SCHEDULE_DELETE.description,
  },
}
