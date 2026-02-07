/**
 * 발주/수주 비즈니스 로직 서비스
 * 
 * 이 파일은 발주/수주의 복잡한 비즈니스 로직을 모듈화합니다.
 * 컴포넌트에서는 이 서비스를 통해 발주/수주 관련 로직을 호출합니다.
 * 
 * 구조:
 * - OrderService: 발주 등록, 수정, 취소
 * - MatchingService: 수주, 매칭 처리
 * - WorkService: 작업 관리
 * - PriceService: 가격 계산
 */

import type {
  CreateOrderRequest,
  RegisteredOrder,
  MyOrder,
  WorkDay,
  EquipmentType,
  LadderSubType,
  OrderType,
} from "@/lib/types/order"
import { api } from "@/lib/api/order-api"

// =====================================================
// 가격 계산 서비스
// =====================================================

export const PriceService = {
  /**
   * 스카이 장비 가격 계산
   */
  calculateSkyPrice(params: {
    tonnage: string
    length: string
    duration: string
    district?: string
  }): number {
    // TODO: 실제 가격표 로직 적용
    // 현재는 임시 가격 반환
    const basePrice = 500000
    
    // 톤수에 따른 가격 조정
    const tonnageMultiplier = parseFloat(params.tonnage) >= 5 ? 1.5 : 1.0
    
    // 길이에 따른 가격 조정
    const lengthNum = parseFloat(params.length?.replace(/[^0-9.]/g, "") || "17")
    const lengthMultiplier = lengthNum >= 50 ? 2.0 : lengthNum >= 30 ? 1.5 : 1.0
    
    // 작업시간에 따른 가격 조정
    let durationMultiplier = 1.0
    if (params.duration.includes("하루")) durationMultiplier = 2.0
    else if (params.duration.includes("반나절")) durationMultiplier = 1.5
    
    return Math.round(basePrice * tonnageMultiplier * lengthMultiplier * durationMultiplier / 10000) * 10000
  },

  /**
   * 사다리 장비 가격 계산
   */
  calculateLadderPrice(params: {
    type: "moving" | "site"
    floor?: string
    tonnage?: string
    workType?: string
  }): number {
    // TODO: 실제 가격표 로직 적용
    if (params.type === "moving") {
      const basePrice = 100000
      const tonnageMultiplier = params.tonnage?.includes("5톤") ? 2.0 : 1.0
      return Math.round(basePrice * tonnageMultiplier / 10000) * 10000
    } else {
      const basePrice = 150000
      const floorNum = parseInt(params.floor || "2")
      const floorMultiplier = floorNum >= 10 ? 2.0 : floorNum >= 5 ? 1.5 : 1.0
      return Math.round(basePrice * floorMultiplier / 10000) * 10000
    }
  },

  /**
   * 수수료 계산
   */
  calculateFee(price: number, feeRate = 0.03): number {
    return Math.round(price * feeRate / 1000) * 1000
  },

  /**
   * 재발주 시 가격 계산 (남은 일수 기준)
   */
  calculateReorderPrice(originalPrice: number, totalDays: number, remainingDays: number): number {
    const pricePerDay = originalPrice / totalDays
    return Math.round(pricePerDay * remainingDays / 10000) * 10000
  },
}

// =====================================================
// 발주 서비스
// =====================================================

export const OrderService = {
  /**
   * 발주 데이터 생성 (폼 데이터 → API 요청 데이터)
   */
  buildOrderRequest(formData: {
    equipmentType: EquipmentType
    equipmentSubType?: LadderSubType
    tonnage: string
    length?: string
    equipmentOptions?: string[]
    workDate: string
    arrivalTime: string
    workDuration: string
    workFloors?: string
    workContent?: string
    location: string
    price: number
    paymentType: string
    feeAmount?: number
    contactPhone?: string
    notes?: string
    orderType: OrderType
    groupId?: string
    groupName?: string
    designatedUserId?: string
    designatedUserName?: string
  }): CreateOrderRequest {
    return {
      equipmentType: formData.equipmentType,
      equipmentSubType: formData.equipmentSubType,
      tonnage: formData.tonnage,
      length: formData.length,
      equipmentOptions: formData.equipmentOptions || [],
      workDate: formData.workDate,
      arrivalTime: formData.arrivalTime,
      workDuration: formData.workDuration,
      workFloors: formData.workFloors,
      workContent: formData.workContent,
      location: formData.location,
      price: formData.price,
      paymentType: formData.paymentType as any,
      feeAmount: formData.feeAmount || PriceService.calculateFee(formData.price),
      contactPhone: formData.contactPhone,
      notes: formData.notes,
      orderType: formData.orderType,
      groupId: formData.groupId,
      groupName: formData.groupName,
      designatedUserId: formData.designatedUserId,
      designatedUserName: formData.designatedUserName,
    }
  },

  /**
   * 발주 등록
   */
  async createOrder(request: CreateOrderRequest) {
    return api.order.createOrder(request)
  },

  /**
   * 발주 수정
   */
  async updateOrder(orderId: string, updates: Partial<CreateOrderRequest>) {
    return api.order.updateOrder({ orderId, updates })
  },

  /**
   * 발주 취소
   */
  async cancelOrder(orderId: string) {
    return api.order.cancelOrder(orderId)
  },

  /**
   * 발주 목록 조회
   */
  async getOrders(filter?: Parameters<typeof api.order.getOrders>[0]) {
    return api.order.getOrders(filter)
  },

  /**
   * 지정발주 여부 확인
   */
  isDesignatedOrder(order: RegisteredOrder): boolean {
    return order.orderType === "designated" || !!order.isDesignated
  },

  /**
   * 그룹 발주 여부 확인
   */
  isGroupOrder(order: RegisteredOrder): boolean {
    return order.orderType === "group" || !!order.isGroupOrder
  },

  /**
   * 발주 만료 여부 확인 (수주자 없이 작업일 경과)
   */
  isExpired(order: RegisteredOrder): boolean {
    if (order.matchingStatus === "expired") return true
    
    const workDate = new Date(order.workDate)
    const now = new Date()
    return workDate < now && order.matchingStatus === "pending"
  },
}

// =====================================================
// 매칭 서비스
// =====================================================

export const MatchingService = {
  /**
   * 매칭 승인 (수주하기)
   */
  async approveMatching(orderId: string, contractorId: string, contractorName: string) {
    return api.matching.approveMatching({ orderId, contractorId, contractorName })
  },

  /**
   * 지정발주 수락
   */
  async acceptDesignatedOrder(orderId: string, notificationId: string) {
    return api.matching.respondToDesignatedOrder({
      orderId,
      notificationId,
      response: "accept",
    })
  },

  /**
   * 지정발주 거절
   */
  async rejectDesignatedOrder(orderId: string, notificationId: string) {
    return api.matching.respondToDesignatedOrder({
      orderId,
      notificationId,
      response: "reject",
    })
  },

  /**
   * 지정발주 → 전체발주 전환
   */
  async convertToNormalOrder(orderId: string, notificationId: string) {
    return api.matching.respondToDesignatedOrder({
      orderId,
      notificationId,
      response: "convert_to_normal",
    })
  },

  /**
   * 매칭 가능 여부 확인
   */
  canMatch(order: RegisteredOrder, currentUserId: string): { canMatch: boolean; reason?: string } {
    // 이미 매칭 완료
    if (order.matchingStatus === "completed") {
      return { canMatch: false, reason: "이미 매칭이 완료되었습니다." }
    }

    // 만료된 발주
    if (order.matchingStatus === "expired") {
      return { canMatch: false, reason: "만료된 발주입니다." }
    }

    // 지정발주인데 지정된 사람이 아닌 경우
    if (OrderService.isDesignatedOrder(order)) {
      // TODO: designatedUserId와 currentUserId 비교
      return { canMatch: false, reason: "지정발주는 지정된 기사만 수주할 수 있습니다." }
    }

    // 내가 등록한 발주
    if (order.ordererId === currentUserId) {
      return { canMatch: false, reason: "본인이 등록한 발주는 수주할 수 없습니다." }
    }

    return { canMatch: true }
  },

  /**
   * 내 작업 목록 조회
   */
  async getMyOrders() {
    return api.matching.getMyOrders()
  },
}

// =====================================================
// 취소 서비스
// =====================================================

export const CancelService = {
  /**
   * 취소 요청 (발주자에게)
   */
  async requestCancel(orderId: string, reason?: string) {
    return api.cancel.requestCancel({
      orderId,
      cancelType: "request",
      reason,
    })
  },

  /**
   * 직접 취소 (수수료 포기)
   */
  async directCancel(orderId: string, reason?: string) {
    return api.cancel.requestCancel({
      orderId,
      cancelType: "direct",
      reason,
    })
  },

  /**
   * 취소 승인 (발주자)
   */
  async approveCancel(orderId: string) {
    return api.cancel.respondToCancel({ orderId, response: "approve" })
  },

  /**
   * 취소 승인 및 재발주 (발주자)
   */
  async approveCancelWithReorder(orderId: string) {
    return api.cancel.respondToCancel({ orderId, response: "approve_reorder" })
  },

  /**
   * 취소 거절 (발주자)
   */
  async rejectCancel(orderId: string) {
    return api.cancel.respondToCancel({ orderId, response: "reject" })
  },

  /**
   * 취소 가능 여부 확인
   */
  canCancel(order: MyOrder): { canCancel: boolean; reason?: string } {
    // 이미 완료된 작업
    if (order.status === "completed") {
      return { canCancel: false, reason: "완료된 작업은 취소할 수 없습니다." }
    }

    // 이미 취소 요청 중
    if (order.cancelRequestStatus === "requested") {
      return { canCancel: false, reason: "이미 취소 요청이 진행 중입니다." }
    }

    return { canCancel: true }
  },
}

// =====================================================
// 작업 서비스
// =====================================================

export const WorkService = {
  /**
   * 작업일 업데이트
   */
  async updateWorkDays(orderId: string, workDays: WorkDay[]) {
    return api.work.updateWorkDays({ orderId, workDays })
  },

  /**
   * 작업일 완료 처리
   */
  async completeWorkDay(orderId: string, workDays: WorkDay[], workDayId: string) {
    const updatedWorkDays = workDays.map(wd =>
      wd.id === workDayId ? { ...wd, status: "completed" as const } : wd
    )
    return api.work.updateWorkDays({ orderId, workDays: updatedWorkDays })
  },

  /**
   * 작업확인서 저장
   */
  async saveWorkConfirmation(
    orderId: string,
    workDayId: string,
    confirmation: WorkDay["workConfirmation"]
  ) {
    if (!confirmation) return { success: false, error: "확인서 정보가 없습니다." }
    return api.work.saveWorkConfirmation({ orderId, workDayId, confirmation })
  },

  /**
   * 전체 작업 완료
   */
  async completeOrder(orderId: string) {
    return api.work.completeOrder(orderId)
  },

  /**
   * 사진 저장
   */
  async savePhotos(orderId: string, workDayId: string, type: "arrival" | "work", photos: string[]) {
    return api.work.savePhotos(orderId, workDayId, type, photos)
  },

  /**
   * 작업일 추가
   */
  addWorkDay(workDays: WorkDay[], newWorkDay: Omit<WorkDay, "id">): WorkDay[] {
    const newId = `wd-${Date.now()}-${workDays.length + 1}`
    return [...workDays, { ...newWorkDay, id: newId }]
  },

  /**
   * 작업일 삭제
   */
  removeWorkDay(workDays: WorkDay[], workDayId: string): WorkDay[] {
    return workDays
      .filter(wd => wd.id !== workDayId)
      .map((wd, idx) => ({ ...wd, dayNumber: idx + 1, day: idx + 1 }))
  },

  /**
   * 모든 작업일 완료 여부 확인
   */
  isAllWorkDaysCompleted(workDays: WorkDay[]): boolean {
    return workDays.length > 0 && workDays.every(wd => wd.status === "completed")
  },

  /**
   * 완료된 작업일 수
   */
  getCompletedWorkDaysCount(workDays: WorkDay[]): number {
    return workDays.filter(wd => wd.status === "completed").length
  },

  /**
   * 남은 작업일 수
   */
  getRemainingWorkDaysCount(workDays: WorkDay[]): number {
    return workDays.filter(wd => wd.status !== "completed").length
  },
}

// =====================================================
// 알림 서비스
// =====================================================

export const NotificationService = {
  /**
   * 알림 목록 조회
   */
  async getNotifications() {
    return api.notification.getNotifications()
  },

  /**
   * 알림 읽음 처리
   */
  async markAsRead(id: string) {
    return api.notification.markAsRead(id)
  },

  /**
   * 모든 알림 읽음 처리
   */
  async markAllAsRead() {
    return api.notification.markAllAsRead()
  },

  /**
   * 알림 삭제
   */
  async removeNotification(id: string) {
    return api.notification.removeNotification(id)
  },
}

// =====================================================
// 포인트 서비스
// =====================================================

export const PointService = {
  /**
   * 포인트 조회
   */
  async getPoints() {
    return api.point.getPoints()
  },

  /**
   * 포인트 차감
   */
  async deductPoints(amount: number) {
    return api.point.deductPoints(amount)
  },

  /**
   * 포인트 충전
   */
  async chargePoints(amount: number) {
    return api.point.chargePoints(amount)
  },

  /**
   * 포인트 충분 여부 확인
   */
  async hasEnoughPoints(requiredAmount: number): Promise<boolean> {
    const currentPoints = await api.point.getPoints()
    return currentPoints >= requiredAmount
  },
}

// =====================================================
// 유틸리티 함수
// =====================================================

/**
 * workDuration에서 작업 일수 파싱
 */
export function parseWorkDays(workDuration: string): number {
  if (!workDuration) return 1
  const dayMatch = workDuration.match(/(\d+)\s*일/)
  if (dayMatch) return parseInt(dayMatch[1], 10)
  if (workDuration.includes("하루")) return 1
  return 1
}

/**
 * 작업 시작일과 일수로 workDays 배열 생성
 */
export function generateWorkDays(
  startDate: string,
  duration: string,
  workContent: string
): WorkDay[] {
  const numDays = parseWorkDays(duration)
  const workDays: WorkDay[] = []
  
  const start = startDate ? new Date(startDate) : new Date()
  
  for (let i = 0; i < numDays; i++) {
    const currentDate = new Date(start)
    currentDate.setDate(start.getDate() + i)
    const dateStr = currentDate.toISOString().split("T")[0]
    
    workDays.push({
      id: `wd-${Date.now()}-${i}`,
      day: i + 1,
      dayNumber: i + 1,
      date: dateStr,
      workContent: workContent || "",
      workRecord: "",
      status: "pending",
    })
  }
  
  return workDays.length > 0
    ? workDays
    : [
        {
          id: `wd-${Date.now()}`,
          day: 1,
          dayNumber: 1,
          date: startDate || "",
          workContent: workContent || "",
          workRecord: "",
          status: "pending",
        },
      ]
}

// =====================================================
// 통합 서비스 객체
// =====================================================

export const services = {
  price: PriceService,
  order: OrderService,
  matching: MatchingService,
  cancel: CancelService,
  work: WorkService,
  notification: NotificationService,
  point: PointService,
}

export default services
