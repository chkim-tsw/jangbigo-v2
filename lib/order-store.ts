// 발주-수주 전역 상태 관리 Store
import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Job } from "@/components/home/job-card"
import { useCashStore } from "@/lib/cash-store"
import { useAuthStore } from "@/lib/auth-store"
import { parseWorkDays } from "@/lib/services/order-service"
import { calculateRefund, getCancelNotificationMessage, type CancelType } from "@/lib/policies/matching-policy"
import { NotificationService, useNotificationStore, connectOrderStore } from "@/lib/services/notification-service"

export type OrderStatus =
  | "pending" // 수주 대기
  | "matched" // 매칭 대기 (수주자가 수주한 상태)
  | "working" // 작업중
  | "completed" // 작업 완료
  | "cancelled" // 취소됨
  | "partial_cancelled" // 부분 취소됨 (일부 일차 완료 후 취소)

// 한글 날짜 형식("오늘 2/10(월)", "내일 2/11(화)", "2/12(수)", "긴급 2/10(월)")을 Date로 변환
function parseKoreanDateString(dateStr: string): Date {
  if (!dateStr) return new Date()
  
  // "오늘", "내일", "긴급" 등 접두어 제거
  const cleaned = dateStr.replace(/^(오늘|내일|긴급)\s*/, "").trim()
  
  // "2/10(월)" 또는 "2/10" 형태에서 월/일 추출
  const match = cleaned.match(/(\d{1,2})\/(\d{1,2})/)
  if (match) {
    const month = parseInt(match[1], 10)
    const day = parseInt(match[2], 10)
    const now = new Date()
    let year = now.getFullYear()
    // 현재 월보다 작은 월이면 내년으로 판단 (예: 현재 12월인데 1/5 선택)
    if (month < now.getMonth() + 1 - 6) {
      year += 1
    }
    return new Date(year, month - 1, day)
  }
  
  // ISO 형식 "2025-02-10" 처리
  const isoMatch = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) {
    return new Date(parseInt(isoMatch[1]), parseInt(isoMatch[2]) - 1, parseInt(isoMatch[3]))
  }
  
  // 그 외는 기본 파싱 시도, 실패 시 오늘 날짜
  const parsed = new Date(dateStr)
  if (isNaN(parsed.getTime())) return new Date()
  // 연도가 2010 이전이면 올해로 보정
  if (parsed.getFullYear() < 2010) {
    parsed.setFullYear(new Date().getFullYear())
  }
  return parsed
}

// 작업 시작일과 일수로 workDays 배열 생성
function generateWorkDays(startDate: string, duration: string, workContent: string, totalPrice?: number, workTime?: string): WorkDay[] {
  const numDays = parseWorkDays(duration)
  const workDays: WorkDay[] = []
  
  const start = parseKoreanDateString(startDate)
  // 일차별 금액 계산 (총액을 일수로 나눔)
  const pricePerDay = totalPrice ? Math.round(totalPrice / numDays) : undefined
  
  for (let i = 0; i < numDays; i++) {
    const currentDate = new Date(start)
    currentDate.setDate(start.getDate() + i)
    const dateStr = currentDate.toISOString().split('T')[0]
    
    workDays.push({
      id: `wd-${Date.now()}-${i}`,
      day: i + 1,
      dayNumber: i + 1,
      date: dateStr,
      workContent: workContent || "",
      workRecord: "",
      status: "pending",
      unitPrice: pricePerDay,
      workTime: workTime || duration || "",
    })
  }
  
  return workDays.length > 0 ? workDays : [{
    id: `wd-${Date.now()}`,
    day: 1,
    dayNumber: 1,
    date: start.toISOString().split('T')[0],
    workContent: workContent || "",
    workRecord: "",
    status: "pending",
    unitPrice: totalPrice,
    workTime: workTime || duration || "",
  }]
}

export type CancelRequestStatus =
  | "none"
  | "requested" // 발주자에게 취소 요청 중
  | "approved" // 발주자가 승인
  | "rejected" // 발주자가 거절

export interface MyOrder extends Job {
  status: OrderStatus
  cancelRequestStatus: CancelRequestStatus
  workDays: WorkDay[]
  ordererPhone: string
  siteAddress: string
  sitePhone: string
  fee: number
  feeReceived: number
  acceptedAt?: string // 수주 시간 (ISO string)
  ordererId: string // 발주자 ID (알림 전송용)
  activityLogs?: ActivityLog[] // 활동 로그
}

export interface WorkDay {
  id: string
  dayNumber: number
  day?: number
  date: string
  workContent: string
  workRecord: string
  status: "pending" | "completed"
  workTime?: string
  unitPrice?: number
  nightExtension?: number
  // 전자작업확인서 관련
  workConfirmation?: {
    signatureImage: string
    payerInfo: { companyName: string; phone: string }
    signedAt: string
  }
}

// 활동 로그 타입
export type ActivityLogType = 
  | "arrival" // 현장도착
  | "work_complete" // 작업완료
  | "work_edit" // 작업일정 수정
  | "work_add" // 작업일정 추가
  | "work_delete" // 작업일정 삭제
  | "cancel_request" // 취소요청
  | "matching_accepted" // 수주 승인

export interface ActivityLog {
  id: string
  type: ActivityLogType
  message: string
  timestamp: string
  dayNumber?: number // 관련 일차 (있는 경우)
  details?: string // 추가 세부사항
}

export interface Notification {
  id: string
  type:
    | "cancel_request"
    | "cancel_rejected"
    | "cancel_approved"
    | "direct_cancel"
    | "already_matched"
    | "orderer_cancel_request"
    | "auto_reorder"
    | "work_confirmation_request" // 전자작업확인서 서명 요청 (발주자에게)
    | "work_confirmation_signed" // 전자작업확인서 서명 완료 (수주자에게)
    | "designated_order" // 지정발주 알림 (지정받은 사람에게)
    | "matching_completed" // 매칭 완료 알림 (발주자에게)
    | "work_edited" // 작업 내용 수정 알림 (발주자에게)
    | "arrival_photo" // 현장도착 사진 알림
    | "work_photo" // 작업사진 알림
    | "work_complete" // 작업완료 알림
    | "signature_completed" // 전자작업확인서 서명 완료 알림
    | "signature_request" // 전자작업확인서 서명 요청
  title: string
  message: string
  orderId: string
  timestamp: string
  actions?: { label: string; action: "close" | "reorder" | "reject" | "approve" | "approve_reorder" | "sign_confirmation" }[]
  isRead?: boolean
  orderData?: MyOrder // 직접 취소 시 주문 정보 저장 (재발주용)
  targetUserId?: string // 특정 사용자에게만 표시할 알림
  photos?: string[] // 현장도착/작업사진
  arrivalTime?: string // 도착/완료 시간
  // 전자작업확인서 관련 데이터
  workConfirmationData?: {
    workDayId: string
    dayIndex: number
    totalPrice: number
    payerInfo: { companyName: string; phone: string }
    workDayDate: string
    workTime: string
    unitPrice: number
    nightExtension: number
    signatureImage?: string // 서명된 경우
    contractorId?: string // 수주자 ID (서명 완료 알림용)
    operator?: string // 작업자 이름
    vehicleNumber?: string // 차량번호
    equipment?: string // 장비 정보
    address?: string // 현장 주소
    workRecord?: string // 작업 내용
  }
}

// 발주 등록 데이터 타입
export interface RegisteredOrder extends Job {
  registeredAt: string
  ordererId: string
  ordererVehicleId?: string // 발주자의 차량 ID (점수 귀속용)
  feeAmount: number // 결제 팝업에서 설정한 수수료
  designatedUser?: string // 지정발주 대상자 이름
  }

// 사진 저장 타입 (orderId -> workDayId -> { arrival, work })
export type SavedPhotos = Record<string, Record<string, { arrival: string[], work: string[] }>>

interface OrderStore {
  myOrders: MyOrder[]
  registeredOrders: RegisteredOrder[] // 발주 등록된 오더 목록
  notifications: Notification[]
  userCashPoints: number
  savedPhotos: SavedPhotos // 주문별 사진 저장

  // 발주 등록
  registerOrder: (order: Omit<RegisteredOrder, "id" | "registeredAt">) => string
  
  // 발주 수정
  updateOrder: (orderId: string, updates: Partial<RegisteredOrder>) => boolean
  
  // 발주 취소
  cancelOrder: (orderId: string) => boolean

  // 매칭 승인 (발주 목록에서 수주하기)
  approveMatching: (orderId: string, jobData?: Partial<RegisteredOrder>) => { success: boolean; error?: string }

  // 수주 취소 요청 (발주자에게)
  requestCancelToOrderer: (orderId: string) => void

  // 직접 취소 (수수료 포기)
  directCancel: (orderId: string) => void

  // 작업 완료 (모든 작업일 완료 시)
  completeOrder: (orderId: string) => void

  // 작업일 업데이트
  updateWorkDays: (orderId: string, workDays: WorkDay[]) => void
  
  // 전자작업확인서 저장
  updateWorkDayConfirmation: (orderId: string, workDayId: string, confirmation: WorkDay['workConfirmation']) => void
  
  // 사진 저장
  savePhotos: (orderId: string, workDayId: string, type: 'arrival' | 'work', photos: string[]) => void
  
  // 활동 로그 추가
  addActivityLog: (orderId: string, log: Omit<ActivityLog, "id" | "timestamp">) => void

  // 발주자 응답 (취소 요청에 대해)
  ordererResponse: (orderId: string, response: "approve" | "reject" | "auto_reorder") => void

  // 알림 추가
  addNotification: (notification: Omit<Notification, "id" | "timestamp">) => void

  // 알림 삭제
  removeNotification: (id: string) => void

// 포인트 차감/충전
  deductPoints: (amount: number) => boolean
  chargePoints: (amount: number) => void
  syncCashFromStore: () => void  // useCashStore와 동기화
  
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  
  // 모임방 발주 전용
  checkGroupMatchingTimeout: () => void                // 매칭 타임아웃 체크
  expandToPublicOrder: (orderId: string) => boolean    // 전체발주 전환
  forwardToAllianceGroup: (orderId: string) => boolean // 연합모임방 전파
  
  // 데이터 초기화 (테스트용)
  resetStore: () => void
}

const useCashStoreState = useCashStore.getState;

export const useOrderStore = create<OrderStore>()(
  persist(
    (set, get) => ({
      userCashPoints: 1000000, // 100만원
      savedPhotos: {}, // 주문별 사진 저장
  
      registeredOrders: [], // 발주 등록된 오더 목록 (비워둠)

      myOrders: [], // 수주한 작업 목록 (비워둠)

      notifications: [],

// 발주 등록
  registerOrder: (orderData) => {
  const orderId = `order-${Date.now()}`
  
  // 모임방 발주 시 매칭 마감 시간 설정 (기본 30분)
  let groupMatchingDeadline: string | undefined
  if (orderData.isGroupOrder && orderData.sourceGroupId) {
    const { useGroupStore } = require("@/lib/group-store")
    const groupStore = useGroupStore.getState()
    const rule = groupStore.getMatchingRule(orderData.sourceGroupId)
    const timeoutMinutes = rule?.publicFallbackTimeMinutes ?? 30
    const deadline = new Date(Date.now() + timeoutMinutes * 60 * 1000)
    groupMatchingDeadline = deadline.toISOString()
  }
  
  const newOrder: RegisteredOrder = {
  ...orderData,
  id: orderId,
  registeredAt: new Date().toISOString(),
  ...(groupMatchingDeadline ? { groupMatchingDeadline } : {}),
  }
  
  // 지정발주인 경우 알림 추가
  const newNotifications: Notification[] = []
  if (orderData.isDesignated && orderData.designatedUser) {
  newNotifications.push({
  id: `notif-designated-${Date.now()}`,
  type: "designated_order",
  title: "지정발주 도착",
  message: `${orderData.ordererName || "발주자"}님이 회원님을 지정하여 발주하였습니다.`,
  timestamp: new Date().toISOString(),
  isRead: false,
  orderId: orderId,
  })
  }
  
  set((state) => ({
  registeredOrders: [...state.registeredOrders, newOrder],
  notifications: [...state.notifications, ...newNotifications],
  }))
  
  return orderId
  },
  
      // 발주 수정
      updateOrder: (orderId: string, updates: Partial<RegisteredOrder>) => {
        const state = get()
        const order = state.registeredOrders.find((o) => o.id === orderId)
        
        if (!order) {
          return false
        }
        
        // 매칭 완료된 발주는 작업 수정 관련 필드만 허용
        const workEditFields = ["equipmentOptions", "tonnage", "workFloors", "fee", "workDays"]
        if (order.matchingStatus === "completed") {
          const updateKeys = Object.keys(updates)
          const hasOnlyWorkEditFields = updateKeys.every(k => workEditFields.includes(k))
          if (!hasOnlyWorkEditFields) {
            return false
          }
        }
        
        // 지정발주로 변경되는 경우 알림 추가
        const newNotifications: Notification[] = []
        if (updates.isDesignated && updates.designatedUser && !order.isDesignated) {
          newNotifications.push({
            id: `notif-designated-${Date.now()}`,
            type: "designated_order",
            title: "지정발주 도착",
            message: `${updates.ordererName || order.ordererName || "발주자"}님이 회원님을 지정하여 발주하였습니다.`,
            timestamp: new Date().toISOString(),
            isRead: false,
            orderId: orderId,
          })
        }
        
        const updatedOrder = { ...order, ...updates }
        
        set((state) => ({
          registeredOrders: state.registeredOrders.map((o) =>
            o.id === orderId ? updatedOrder : o
          ),
          notifications: [...state.notifications, ...newNotifications],
        }))
        
        return true
      },
  
      // 발주 취소
      cancelOrder: (orderId: string) => {
        const state = get()
        const order = state.registeredOrders.find((o) => o.id === orderId)
        
        // 매칭 완료된 발주는 취소 불가
        if (!order || order.matchingStatus === "completed") {
          return false
        }
        
        set((state) => ({
          registeredOrders: state.registeredOrders.filter((o) => o.id !== orderId),
        }))
        
        return true
      },

      approveMatching: (orderId: string, jobData?: Partial<RegisteredOrder>) => {
        const state = get()
        // registeredOrders에서 먼저 찾고, 없으면 myOrders에서 찾기
        const registeredOrder = state.registeredOrders.find((o) => o.id === orderId)
        const myOrder = state.myOrders.find((o) => o.id === orderId)
        const order = registeredOrder || myOrder

        // mockJobs에서 온 데이터는 jobData로 전달됨
        if (!order && !jobData) return { success: false, error: "주문을 찾을 수 없습니다." }

        // 이미 매칭된 상태인지 확인
        const checkOrder = order || jobData
        if (checkOrder?.matchingStatus === "completed") {
          get().addNotification({
            type: "already_matched",
            title: "매칭 실패",
            message: "이미 매칭이 완료 되었습니다.",
            orderId,
          })
          return { success: false, error: "이미 매칭이 완료 되었습니다." }
        }

        // 포인트 차감 (발주 시 설정한 수수료)
        const fee = registeredOrder?.feeAmount || (myOrder as MyOrder)?.fee || jobData?.feeAmount || 30000
        const cashStore = useCashStoreState()
        const availableCash = cashStore.getAvailableCash()
        
        if (availableCash < fee) {
          return { success: false, error: "캐시 포인트가 부족합니다." }
        }
        
        // useCashStore에서 차감 (withdrawPoints 사용)
        cashStore.withdrawPoints(fee, "매칭 수수료")
        
        // 로컬 상태 동기화
        set({ userCashPoints: cashStore.getAvailableCash() })
        
        // 발주자의 홀드캐시에 수수료 추가 (전체 작업 완료 전까지 홀드)
        const ordererId = registeredOrder?.ordererId || jobData?.ordererId || "unknown"
        const totalDays = parseWorkDays(registeredOrder?.workDuration || jobData?.workDuration || "1일")
        
        // Cash Store를 통해 발주자의 홀드캐시에 추가
        try {
          useCashStoreState().holdCash(
            fee,
            orderId,
            `match-${orderId}-${Date.now()}`,
            totalDays
          )
        } catch (_e) {
          // Silent fail - cash hold is non-blocking
        }

        // mockJobs에서 온 데이터 처리 (registeredOrders에 없는 경우)
        if (!order && jobData) {
          const currentUserForAssign = useAuthStore.getState().user
          const newMyOrder: MyOrder = {
            id: orderId,
            orderNumber: jobData.orderNumber || "",
            ordererName: jobData.ordererName || "",
            ordererId: jobData.ordererId || "unknown-orderer", // 발주자 ID 추가
            equipmentType: jobData.equipmentType || "sky",
            equipmentSubType: jobData.equipmentSubType,
            assignedTo: currentUserForAssign?.name || "수주자",
            status: "working",
            matchingStatus: "completed",
            cancelRequestStatus: "none",
            fee: jobData.feeAmount || 30000,
            feeReceived: 0,
            ordererPhone: jobData.contactPhone || "010-0000-0000",
            siteAddress: jobData.location || "",
            sitePhone: jobData.contactPhone || "010-0000-0000",
            acceptedAt: new Date().toISOString(),
            workDate: jobData.workDate || "",
            arrivalTime: jobData.arrivalTime || "",
            workDuration: jobData.workDuration || "",
            tonnage: jobData.tonnage || "",
            length: jobData.length,
            workFloors: jobData.workFloors,
            workContent: jobData.workContent || "",
            location: jobData.location || "",
            price: jobData.price || 0,
            priceTier: jobData.priceTier || "standard",
            paymentType: jobData.paymentType || "직수",
            notes: jobData.notes || "",
            equipmentOptions: jobData.equipmentOptions || [],
            orderType: jobData.orderType || "normal",
            groupId: jobData.groupId,
            groupName: jobData.groupName,
            workDays: generateWorkDays(jobData.workDate || "", jobData.workDuration || "", jobData.workContent || "", jobData.price, jobData.workDuration),
          }
          
          set((state) => ({
            myOrders: [...state.myOrders, newMyOrder],
          }))
          
          // 발주자에게 매칭 알림 전송 (새 알림 서비스 사용)
          const currentUser = useAuthStore.getState().user
          const ordererId = jobData.ordererId || "orderer-default"
          
          NotificationService.sendMatchingCompleted(
            ordererId,
            {
              id: currentUser?.id || "user-001",
              name: currentUser?.name || "회원",
              phone: currentUser?.phone || "010-0000-0000",
            },
            {
              id: orderId,
              equipmentType: jobData.equipmentType || "장비",
              workDate: jobData.workDate || "",
              price: jobData.price || 0,
              fee: jobData.feeAmount || 0,
            }
          )
          
          // 발주자 홀드 추가 (작업 완료 시 받을 수수료)
          if (jobData.feeAmount && jobData.feeAmount > 0) {
            const workDays = jobData.workDuration ? parseInt(jobData.workDuration) || 1 : 1
            useCashStore.getState().addOrdererHold(
              orderId,
              `match-${orderId}-${Date.now()}`,
              jobData.feeAmount,
              workDays,
              `발주 매칭 수수료 홀드 (${jobData.equipmentType || "장비"})`
            )
          }
          
          return { success: true }
        }

        if (registeredOrder) {
          // registeredOrders에서 myOrders로 이동
          const currentUserForAssign2 = useAuthStore.getState().user
          const newMyOrder: MyOrder = {
            ...registeredOrder,
            assignedTo: currentUserForAssign2?.name || "수주자",
            status: "working",
            matchingStatus: "completed",
            cancelRequestStatus: "none",
            fee: registeredOrder.feeAmount,
            feeReceived: 0,
            ordererPhone: registeredOrder.contactPhone || registeredOrder.sitePhone || "010-0000-0000",
            siteAddress: registeredOrder.location || "",
            sitePhone: registeredOrder.sitePhone || registeredOrder.contactPhone || "010-0000-0000",
            acceptedAt: new Date().toISOString(), // 수주 시간 기록
            workDays: generateWorkDays(registeredOrder.workDate || "", registeredOrder.workDuration || "", registeredOrder.workContent || "", registeredOrder.price, registeredOrder.workDuration),
            // 실제 발주 데이터 유지
            notes: registeredOrder.notes || "",
            workContent: registeredOrder.workContent || "",
            price: registeredOrder.price || 0,
            paymentType: registeredOrder.paymentType || "",
          }
          
          set((state) => ({
            registeredOrders: state.registeredOrders.map((o) =>
              o.id === orderId ? { ...o, matchingStatus: "completed" } : o
            ),
            myOrders: [...state.myOrders, newMyOrder],
          }))
          
          // 발주자에게 매칭 알림 전송 (새 알림 서비스 사용)
          const currentUser = useAuthStore.getState().user
          
          NotificationService.sendMatchingCompleted(
            registeredOrder.ordererId || "orderer-default",
            {
              id: currentUser?.id || "user-001",
              name: currentUser?.name || "회원",
              phone: currentUser?.phone || "010-0000-0000",
            },
            {
              id: orderId,
              equipmentType: registeredOrder.equipmentType || "장비",
              workDate: registeredOrder.workDate || "",
              price: registeredOrder.price || 0,
              fee: registeredOrder.feeAmount || 0,
            }
          )
          
          // 발주자 홀드 추가 (작업 완료 시 받을 수수료)
          if (registeredOrder.feeAmount && registeredOrder.feeAmount > 0) {
            const workDays = registeredOrder.workDuration ? parseInt(registeredOrder.workDuration) || 1 : 1
            useCashStore.getState().addOrdererHold(
              orderId,
              `match-${orderId}-${Date.now()}`,
              registeredOrder.feeAmount,
              workDays,
              `발주 매칭 수수료 홀드 (${registeredOrder.equipmentType || "장비"})`
            )
          }
        } else {
          // 기존 myOrders 업데이트
          set((state) => ({
            myOrders: state.myOrders.map((o) =>
              o.id === orderId ? { ...o, status: "working", matchingStatus: "completed" } : o,
            ),
          }))
        }

        return { success: true }
      },

      requestCancelToOrderer: (orderId: string) => {
        set((state) => ({
          myOrders: state.myOrders.map((o) => (o.id === orderId ? { ...o, cancelRequestStatus: "requested" } : o)),
        }))

        get().addNotification({
          type: "orderer_cancel_request",
          title: "수주 취소 요청",
          message: "수주자가 수주 취소 요청을 하였습니다. 요청을 수락하고 재발주 하시겠습니까?\n(1분 경과 후 자동 거절)",
          orderId,
          actions: [
            { label: "거절", action: "reject" },
            { label: "예", action: "approve" },
            { label: "예(자동재발주)", action: "approve_reorder" },
          ],
        })

        // 1분 후 자동 거절 시뮬레이션
        setTimeout(() => {
          const state = get()
          const order = state.myOrders.find((o) => o.id === orderId)
          if (order && order.cancelRequestStatus === "requested") {
            get().ordererResponse(orderId, "reject")
          }
        }, 60000)
      },

      directCancel: (orderId: string) => {
        const state = get()
        const order = state.myOrders.find((o) => o.id === orderId)

        if (!order) return

        // 완료된 작업일 확인
        const workDays = order.workDays || []
        const completedDays = workDays.filter(wd => wd.status === "completed")
        const hasCompletedWork = completedDays.length > 0
        const remainingDays = workDays.filter(wd => wd.status !== "completed")

        // 주문 정보 복사 (재발주용) - deep copy
        const orderCopy = JSON.parse(JSON.stringify(order))
        // 재발주용 데이터에는 미완료 일차만 포함
        orderCopy.workDays = remainingDays

        // 알림에 주문 정보 저장 (재발주 시 사용)
        // targetUserId: 해당 발주자에게만 알림 표시
        const notifId = `notif-${Date.now()}`
        const messageText = hasCompletedWork
          ? `수주자가 수수료를 포기하고 수주를 취소하였습니다.\n(${workDays.length}일 중 ${completedDays.length}일 완료, ${remainingDays.length}일 미완료)\n재발주 하시겠습니까?\n(장비GO에게 보관되었던 수수료 발주자에게 지급)`
          : "수주자가 수수료를 포기하고 수주를 취소하였습니다.\n재발주 하시겠습니까?\n(장비GO에게 보관되었던 수수료 발주자에게 지급)"
        
        const newNotification = {
          id: notifId,
          type: "direct_cancel",
          title: "발주 취소 알림",
          message: messageText,
          orderId,
          targetUserId: order.ordererId, // 발주자 ID - 해당 발주자에게만 표시
          timestamp: new Date().toISOString(),
          actions: remainingDays.length > 0 
            ? [
                { label: "종료", action: "close" },
                { label: hasCompletedWork ? `재발주 (${remainingDays.length}일)` : "재발주", action: "reorder" },
              ]
            : [{ label: "확인", action: "close" }], // 모든 작업 완료 시 재발주 버튼 없음
          orderData: orderCopy,
        }

        // 일부 작업이 완료된 경우: 삭제하지 않고 상태만 변경하여 완료된 기록 유지
        if (hasCompletedWork) {
          set((state) => ({
            myOrders: state.myOrders.map((o) => 
              o.id === orderId 
                ? { 
                    ...o, 
                    status: "partial_cancelled", // 부분 취소 상태
                    cancelRequestStatus: undefined,
                    // 완료된 작업일만 유지
                    workDays: completedDays,
                  } 
                : o
            ),
            registeredOrders: state.registeredOrders.map((o) =>
              o.id === orderId
                ? { ...o, matchingStatus: "cancelled", status: "cancelled", contractorName: undefined, contractorId: undefined }
                : o
            ),
            notifications: [...state.notifications, newNotification],
          }))
        } else {
          // 완료된 작업이 없으면 기존처럼 완전히 삭제
          set((state) => ({
            myOrders: state.myOrders.filter((o) => o.id !== orderId),
            registeredOrders: state.registeredOrders.map((o) =>
              o.id === orderId
                ? { ...o, matchingStatus: "cancelled", status: "cancelled", contractorName: undefined, contractorId: undefined }
                : o
            ),
            notifications: [...state.notifications, newNotification],
          }))
        }
      },

      completeOrder: (orderId: string) => {
        set((state) => ({
          myOrders: state.myOrders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: "completed",
                  // workDays의 모든 작업도 completed로 변경
                  workDays: o.workDays?.map((wd) => ({ ...wd, status: "completed" })),
                }
              : o,
          ),
        }))
      },

      updateWorkDays: (orderId: string, workDays: WorkDay[]) => {
        set((state) => ({
          myOrders: state.myOrders.map((o) =>
            o.id === orderId
              ? { ...o, workDays }
              : o,
          ),
        }))
      },

      updateWorkDayConfirmation: (orderId: string, workDayId: string, confirmation: WorkDay['workConfirmation']) => {
        set((state) => ({
          myOrders: state.myOrders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  workDays: o.workDays?.map((wd) =>
                    wd.id === workDayId
                      ? { ...wd, workConfirmation: confirmation }
                      : wd,
                  ),
                }
              : o,
          ),
        }))
      },

      savePhotos: (orderId: string, workDayId: string, type: 'arrival' | 'work', photos: string[]) => {
        set((state) => {
          const orderPhotos = state.savedPhotos[orderId] || {}
          const workDayPhotos = orderPhotos[workDayId] || { arrival: [], work: [] }
          
          return {
            savedPhotos: {
              ...state.savedPhotos,
              [orderId]: {
                ...orderPhotos,
                [workDayId]: {
                  ...workDayPhotos,
                  [type]: photos,
                },
              },
            },
          }
        })
      },

      addActivityLog: (orderId: string, log: Omit<ActivityLog, "id" | "timestamp">) => {
        const newLog: ActivityLog = {
          ...log,
          id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date().toISOString(),
        }
        
        set((state) => ({
          myOrders: state.myOrders.map((o) =>
            o.id === orderId
              ? { ...o, activityLogs: [...(o.activityLogs || []), newLog] }
              : o,
          ),
        }))
      },

      ordererResponse: (orderId: string, response: "approve" | "reject" | "auto_reorder") => {
        const state = get()
        const canceledOrder = state.myOrders.find((o) => o.id === orderId)
        
        // 취소할 주문이 없으면 리턴
        if (!canceledOrder && (response === "approve" || response === "auto_reorder")) {
          return
        }
        
        if (response === "approve" || response === "auto_reorder") {
          // 자동 재발주를 위해 주문 정보 복사
          const orderToReorder = canceledOrder ? { ...canceledOrder } : null
          
          // 완료된 작업일이 있는지 확인
          const allWorkDays = canceledOrder?.workDays || []
          const completedWorkDays = allWorkDays.filter(wd => wd.status === "completed")
          const hasPartialCompletion = completedWorkDays.length > 0 && completedWorkDays.length < allWorkDays.length
          
          if (hasPartialCompletion) {
            // 부분 완료: 완료된 일차만 남기고 상태를 partial_cancelled로 변경
            set((state) => ({
              myOrders: state.myOrders.map((o) =>
                o.id === orderId
                  ? {
                      ...o,
                      status: "partial_cancelled" as const,
                      workDays: completedWorkDays.map((wd, idx) => ({
                        ...wd,
                        dayNumber: idx + 1,
                        day: idx + 1,
                      })),
                      cancelRequestStatus: "approved" as const,
                    }
                  : o,
              ),
            }))
          } else if (completedWorkDays.length === allWorkDays.length) {
            // 모두 완료된 경우: 완료 상태로 유지
            set((state) => ({
              myOrders: state.myOrders.map((o) =>
                o.id === orderId
                  ? { ...o, status: "completed" as const, cancelRequestStatus: "approved" as const }
                  : o,
              ),
            }))
          } else {
            // 완료된 작업일 없음: 기존대로 삭제
            set((state) => ({
              myOrders: state.myOrders.filter((o) => o.id !== orderId),
            }))
          }

          if (response === "auto_reorder" && orderToReorder) {
            // 작업일 중 완료되지 않은 일차만 추출
            const allWorkDays = orderToReorder.workDays || []
            const remainingWorkDays = allWorkDays.filter(wd => wd.status !== "completed")
            const completedDays = allWorkDays.length - remainingWorkDays.length
            
            // 재발주할 작업일이 없��면 (모두 완료됨) 재발주 안함
            if (remainingWorkDays.length === 0) {
              get().addNotification({
                type: "cancel_approved",
                title: "취소 승인",
                message: "모든 작업이 완료되어 재발주 없이 취소되었습니다.",
                orderId,
                actions: [{ label: "확인", action: "close" }],
              })
              return
            }
            
            // 자동 재발주: registeredOrders에 새로운 발주로 추가
            const newOrderId = `order-${Date.now()}`
            
            // 첫 번째 미완료 작업일의 날짜를 작업일로 설정
            const firstRemainingDay = remainingWorkDays[0]
            
            // 재발주용 workDays 생성 (미완료 일차만, dayNumber 재정렬)
            const reorderWorkDays = remainingWorkDays.map((wd, idx) => ({
              ...wd,
              id: `wd-${newOrderId}-${idx + 1}-${Date.now()}`,
              dayNumber: idx + 1,
              day: idx + 1,
              status: "pending" as const,
              workConfirmation: undefined, // 재발주 시 확인서는 초기화
            }))
            
            // 재발주 시 가격 계산 (남은 일수 기준)
            const pricePerDay = (orderToReorder.price || 0) / (allWorkDays.length || 1)
            const reorderPrice = Math.round(pricePerDay * remainingWorkDays.length)
            
            const reOrder: RegisteredOrder = {
              id: newOrderId,
              orderNumber: String(Date.now()).slice(-5),
              ordererName: orderToReorder.ordererName || "나",
              ordererId: orderToReorder.ordererId || "guest", // 원래 발주자 ID 유지
              equipmentType: orderToReorder.equipmentType || "sky",
              equipmentSubType: orderToReorder.equipmentSubType,
              postedAt: new Date().toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }),
              workDate: firstRemainingDay?.date || orderToReorder.workDate || "",
              workDay: new Date().toLocaleDateString("ko-KR", { weekday: "short" }),
              relativeDays: "오늘",
              arrivalTime: orderToReorder.arrivalTime || "",
              workDuration: `${remainingWorkDays.length}일`, // 남은 일수로 업데이트
              tonnage: orderToReorder.tonnage || "",
              length: orderToReorder.length,
              workFloors: orderToReorder.workFloors,
              workContent: firstRemainingDay?.workContent || orderToReorder.workContent || "",
              location: orderToReorder.siteAddress || orderToReorder.location || "",
              district: (orderToReorder.siteAddress || orderToReorder.location || "").split(" ")[0] || "",
              price: reorderPrice, // 남은 일수 기준 가격
              priceTier: orderToReorder.priceTier || "standard",
              paymentType: orderToReorder.paymentType || "",
              contactPhone: orderToReorder.sitePhone || (orderToReorder as any).contactPhone || "", // 현장담당자 연락처
              notes: completedDays > 0 
                ? `${orderToReorder.notes || ""} [재발주: 기존 ${allWorkDays.length}일 중 ${completedDays}일 완료 후 ${remainingWorkDays.length}일 재등록]`.trim()
                : orderToReorder.notes || "",
              equipmentOptions: orderToReorder.equipmentOptions || [],
              dispatchType: "advance",
              distanceFromGarage: orderToReorder.distanceFromGarage || 0,
              isMyEquipment: true,
              matchingStatus: "pending",
              hasEnoughPoints: true,
              registeredAt: new Date().toISOString(),
              feeAmount: orderToReorder.fee || 30000,
              fee: orderToReorder.fee || 30000, // fee 필드도 함께 저장
              workDays: reorderWorkDays, // 남은 작업일만 포함
              // 그룹 정보 유지
              groupId: orderToReorder.groupId,
              groupName: orderToReorder.groupName,
              isGroupOrder: orderToReorder.isGroupOrder,
            }
            
            set((state) => ({
              registeredOrders: [...state.registeredOrders, reOrder],
            }))
            
            // 일부 완료 후 재발주인 경우 별도 알림
            if (completedDays > 0) {
              get().addNotification({
                type: "auto_reorder",
                title: "부분 재발주 완료",
                message: `${completedDays}일 완료, 나머지 ${remainingWorkDays.length}일이 재발주되었습니다.`,
                orderId: newOrderId,
                actions: [{ label: "확인", action: "close" }],
              })
            }
          } else {
            get().addNotification({
              type: "cancel_approved",
              title: "취소 승인",
              message: "발주자가 작업을 취소했습니다.",
              orderId,
              actions: [{ label: "확인", action: "close" }],
            })
          }
        } else {
          // 취소 거절
          set((state) => ({
            myOrders: state.myOrders.map((o) => (o.id === orderId ? { ...o, cancelRequestStatus: "rejected" } : o)),
          }))

          get().addNotification({
            type: "cancel_rejected",
            title: "취소 거절",
            message: "발주자가 수주 취소 요청을 거절하였습니다.",
            orderId,
            actions: [{ label: "확인", action: "close" }],
          })
        }

        set((state) => ({
          notifications: state.notifications.filter((n) => !(n.orderId === orderId && n.type === "orderer_cancel_request")),
        }))
      },

      addNotification: (notification) => {
        set((state) => ({
          notifications: [
            ...state.notifications,
            {
              ...notification,
              id: `notif-${Date.now()}`,
              timestamp: new Date().toISOString(),
              isRead: false,
            },
          ],
        }))
      },

      removeNotification: (id: string) => {
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        }))
      },

      deductPoints: (amount: number) => {
        // useCashStore와 동기화
        const cashStore = useCashStoreState()
        const availableCash = cashStore.getAvailableCash()
        
        if (availableCash < amount) return false

        // useCashStore에서 차감 (withdrawPoints 사용)
        cashStore.withdrawPoints(amount, "매칭 수수료")
        
        // 로컬 상태도 동기화 (차감 후 잔액)
        set({ userCashPoints: cashStore.getAvailableCash() })
        return true
      },

      chargePoints: (amount: number) => {
        // useCashStore와 동기화
        useCashStoreState().chargePoints(amount, "캐시 충전")
        
        // 로컬 상태도 동기화
        set({ userCashPoints: useCashStoreState().getAvailableCash() })
      },
      
      // useCashStore와 동기화
      syncCashFromStore: () => {
        set({ userCashPoints: useCashStoreState().getAvailableCash() })
      },

      markNotificationRead: (id: string) => {
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, isRead: true } : n,
          ),
        }))
      },

      markAllNotificationsRead: () => {
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
        }))
      },
      
      // 모임방 매칭 타임아웃 체크 - 매칭 실패 시 연합/전체 전파
      checkGroupMatchingTimeout: () => {
        const state = get()
        const now = new Date()
        
        state.registeredOrders.forEach((order) => {
          if (!order.isGroupOrder || order.matchingStatus !== "pending" || order.expandedToPublic) return
          if (!order.groupMatchingDeadline) return
          
          const deadline = new Date(order.groupMatchingDeadline)
          if (now < deadline) return // 아직 마감 전
          
          // 1. 연합모임방 있으면 다음 연합으로 전파
          if (order.allianceGroupIds && order.allianceGroupIds.length > 0) {
            const currentPhase = order.alliancePhase ?? 0
            if (currentPhase < order.allianceGroupIds.length) {
              get().forwardToAllianceGroup(order.id)
              return
            }
          }
          
          // 2. 연합 모두 실패 또는 연합 없음 -> 전체발주 전환 체크
          if (order.expandToPublicChecked) {
            get().expandToPublicOrder(order.id)
          }
        })
      },

      // 모임방 발주 -> 전체발주 전환
      expandToPublicOrder: (orderId: string) => {
        const state = get()
        const order = state.registeredOrders.find((o) => o.id === orderId)
        if (!order || !order.isGroupOrder) return false
        
        set((state) => ({
          registeredOrders: state.registeredOrders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  expandedToPublic: true,
                  isGroupOrder: false,
                  orderType: "normal" as const,
                  currentGroupId: undefined,
                  alliancePhase: undefined,
                }
              : o
          ),
        }))
        
        // 전체발주 전환 알림
        get().addNotification({
          type: "auto_reorder",
          title: "전체발주 전환",
          message: `[${order.groupName || "모임방"}] 매칭 실패로 전체발주로 전환되었습니다.`,
          orderId,
        })
        
        return true
      },
      
      // 연합모임방 전파
      forwardToAllianceGroup: (orderId: string) => {
        const state = get()
        const order = state.registeredOrders.find((o) => o.id === orderId)
        if (!order || !order.allianceGroupIds || !order.allianceGroupIds.length) return false
        
        const currentPhase = order.alliancePhase ?? 0
        const nextPhase = currentPhase + 1
        
        if (nextPhase > order.allianceGroupIds.length) return false
        
        const nextGroupId = order.allianceGroupIds[nextPhase - 1]
        
        set((state) => ({
          registeredOrders: state.registeredOrders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  currentGroupId: nextGroupId,
                  alliancePhase: nextPhase,
                  // 수수료 규칙은 최초 모임방 것을 유지 (sourceGroupFeeTable)
                }
              : o
          ),
        }))
        
        return true
      },

      resetStore: () => {
        set({
          myOrders: [],
          registeredOrders: [],
          notifications: [],
          userCashPoints: 1000000,
          savedPhotos: {},
        })
      },
    }),
    {
      name: "order-store",
    }
  )
)

// NotificationService에 order-store의 addNotification 연결
// 브라우저 환경에서 store가 hydrate된 후 연결
if (typeof window !== "undefined") {
  // 약간의 지연을 두고 연결 (hydration 완료 대기)
  setTimeout(() => {
    const addNotification = useOrderStore.getState().addNotification
    if (addNotification) {
      connectOrderStore(addNotification)
    }
  }, 100)
}
