/**
 * 발주/수주 시스템 타입 정의
 * 백엔드 API와 프론트엔드에서 공유하는 타입들
 */

// =====================================================
// 기본 Enum 타입들
// =====================================================

/** 발주 상태 */
export type OrderStatus =
  | "pending"           // 수주 대기
  | "matched"           // 매칭 대기 (수주자가 수주한 상태)
  | "working"           // 작업중
  | "completed"         // 작업 완료
  | "cancelled"         // 취소됨
  | "partial_cancelled" // 부분 취소됨 (일부 일차 완료 후 취소)
  | "expired"           // 만료됨 (수주자 없이 종료)

/** 매칭 상태 */
export type MatchingStatus = "pending" | "matched" | "completed" | "cancelled" | "expired"

/** 취소 요청 상태 */
export type CancelRequestStatus =
  | "none"
  | "requested"  // 발주자에게 취소 요청 중
  | "approved"   // 발주자가 승인
  | "rejected"   // 발주자가 거절

/** 발주 타입 */
export type OrderType = "normal" | "designated" | "group"

/** 장비 타입 */
export type EquipmentType = "sky" | "ladder"

/** 장비 서브타입 (사다리) */
export type LadderSubType = "moving" | "site"  // 이삿짐 | 현장

/** 가격 티어 */
export type PriceTier = "standard" | "premium" | "economy"

/** 결제 방식 */
export type PaymentType = "작수" | "현수" | "직수" | "싸인" | "카드"

/** 배차 타입 */
export type DispatchType = "advance" | "urgent" | "same_day"

/** 작업일 상태 */
export type WorkDayStatus = "pending" | "completed"

/** 활동 로그 타입 */
export type ActivityLogType =
  | "arrival"           // 현장도착
  | "work_complete"     // 작업완료
  | "work_edit"         // 작업일정 수정
  | "work_add"          // 작업일정 추가
  | "work_delete"       // 작업일정 삭제
  | "cancel_request"    // 취소요청
  | "matching_accepted" // 수주 승인

/** 알림 타입 */
export type NotificationType =
  | "cancel_request"
  | "cancel_rejected"
  | "cancel_approved"
  | "direct_cancel"
  | "already_matched"
  | "orderer_cancel_request"
  | "auto_reorder"
  | "work_confirmation_request"
  | "work_confirmation_signed"
  | "designated_order"

// =====================================================
// 기본 인터페이스
// =====================================================

/** 전자작업확인서 */
export interface WorkConfirmation {
  signatureImage: string
  payerInfo: {
    companyName: string
    phone: string
  }
  signedAt: string
}

/** 작업일 정보 */
export interface WorkDay {
  id: string
  dayNumber: number
  day?: number
  date: string
  workContent: string
  workRecord: string
  status: WorkDayStatus
  workTime?: string
  unitPrice?: number
  nightExtension?: number
  workConfirmation?: WorkConfirmation
}

/** 활동 로그 */
export interface ActivityLog {
  id: string
  type: ActivityLogType
  message: string
  timestamp: string
  dayNumber?: number
  details?: string
}

/** 알림 액션 */
export interface NotificationAction {
  label: string
  action: "close" | "reorder" | "reject" | "approve" | "approve_reorder" | "sign_confirmation"
}

// =====================================================
// 발주 관련 인터페이스
// =====================================================

/** 기본 발주 정보 (공통) */
export interface BaseOrder {
  id: string
  orderNumber: string
  
  // 발주자 정보
  ordererId: string
  ordererName: string
  
  // 장비 정보
  equipmentType: EquipmentType
  equipmentSubType?: LadderSubType
  tonnage: string
  length?: string
  equipmentOptions: string[]
  
  // 작업 정보
  workDate: string
  workDay?: string
  relativeDays?: string
  arrivalTime: string
  workDuration: string
  workFloors?: string
  workContent: string
  
  // 위치 정보
  location: string
  district?: string
  
  // 가격/결제 정보
  price: number
  priceTier: PriceTier
  paymentType: PaymentType
  
  // 연락처 정보
  contactPhone?: string
  sitePhone?: string
  
  // 기타 정보
  notes?: string
  postedAt?: string
  dispatchType?: DispatchType
  distanceFromGarage?: number
  isMyEquipment?: boolean
  hasEnoughPoints?: boolean
  
  // 상태 정보
  matchingStatus: MatchingStatus
  
  // 그룹/지정 발주 정보
  orderType: OrderType
  groupId?: string
  groupName?: string
  isGroupOrder?: boolean
  isDesignated?: boolean
  designatedTo?: string
  designatedUser?: string
}

/** 등록된 발주 (발주자 관점) */
export interface RegisteredOrder extends BaseOrder {
  registeredAt: string
  feeAmount: number
  fee?: number
  workDays?: WorkDay[]
}

/** 수주한 작업 (수주자 관점) */
export interface MyOrder extends BaseOrder {
  status: OrderStatus
  cancelRequestStatus: CancelRequestStatus
  workDays: WorkDay[]
  
  // 발주자 연락 정보
  ordererPhone: string
  siteAddress: string
  
  // 수수료 정보
  fee: number
  feeReceived: number
  
  // 시간 정보
  acceptedAt?: string
  
  // 활동 로그
  activityLogs?: ActivityLog[]
}

/** 알림 */
export interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  orderId: string
  timestamp: string
  isRead?: boolean
  actions?: NotificationAction[]
  orderData?: MyOrder
  targetUserId?: string
  workConfirmationData?: {
    workDayId: string
    dayIndex: number
    totalPrice: number
    payerInfo: { companyName: string; phone: string }
    workDayDate: string
    workTime: string
    unitPrice: number
    nightExtension: number
    signatureImage?: string
  }
}

// =====================================================
// API 요청/응답 타입
// =====================================================

/** 발주 등록 요청 */
export interface CreateOrderRequest {
  // 장비 정보
  equipmentType: EquipmentType
  equipmentSubType?: LadderSubType
  tonnage: string
  length?: string
  equipmentOptions?: string[]
  
  // 작업 정보
  workDate: string
  arrivalTime: string
  workDuration: string
  workFloors?: string
  workContent?: string
  
  // 위치 정보
  location: string
  
  // 가격/결제 정보
  price: number
  paymentType: PaymentType
  feeAmount: number
  
  // 연락처 정보
  contactPhone?: string
  
  // 기타 정보
  notes?: string
  
  // 발주 타입
  orderType: OrderType
  groupId?: string
  groupName?: string
  designatedUserId?: string
  designatedUserName?: string
}

/** 발주 등록 응답 */
export interface CreateOrderResponse {
  success: boolean
  orderId?: string
  error?: string
}

/** 발주 수정 요청 */
export interface UpdateOrderRequest {
  orderId: string
  updates: Partial<CreateOrderRequest>
}

/** 발주 수정 응답 */
export interface UpdateOrderResponse {
  success: boolean
  error?: string
}

/** 매칭 승인 요청 */
export interface ApproveMatchingRequest {
  orderId: string
  contractorId: string
  contractorName: string
}

/** 매칭 승인 응답 */
export interface ApproveMatchingResponse {
  success: boolean
  error?: string
  myOrder?: MyOrder
}

/** 지정발주 응답 요청 */
export interface DesignatedOrderResponseRequest {
  orderId: string
  notificationId: string
  response: "accept" | "reject" | "convert_to_normal"
}

/** 취소 요청 */
export interface CancelOrderRequest {
  orderId: string
  cancelType: "request" | "direct"  // request: 발주자에게 요청, direct: 수수료 포기 직접 취소
  reason?: string
}

/** 취소 응답 (발주자) */
export interface CancelResponseRequest {
  orderId: string
  response: "approve" | "reject" | "approve_reorder"
}

/** 작업일 업데이트 요청 */
export interface UpdateWorkDaysRequest {
  orderId: string
  workDays: WorkDay[]
}

/** 작업확인서 저장 요청 */
export interface SaveWorkConfirmationRequest {
  orderId: string
  workDayId: string
  confirmation: WorkConfirmation
}

/** 발주 목록 조회 응답 */
export interface GetOrdersResponse {
  orders: RegisteredOrder[]
  total: number
  page: number
  pageSize: number
}

/** 내 작업 목록 조회 응답 */
export interface GetMyOrdersResponse {
  orders: MyOrder[]
  total: number
}

/** 알림 목록 조회 응답 */
export interface GetNotificationsResponse {
  notifications: Notification[]
  unreadCount: number
}

// =====================================================
// 필터/검색 타입
// =====================================================

/** 발주 목록 필터 */
export interface OrderFilter {
  equipmentType?: EquipmentType
  orderType?: OrderType
  status?: MatchingStatus
  district?: string
  dateFrom?: string
  dateTo?: string
  priceMin?: number
  priceMax?: number
}

/** 정렬 옵션 */
export interface OrderSort {
  field: "workDate" | "price" | "registeredAt" | "distance"
  direction: "asc" | "desc"
}

// =====================================================
// 유틸리티 타입
// =====================================================

/** API 응답 공통 형식 */
export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

/** 페이지네이션 */
export interface Pagination {
  page: number
  pageSize: number
  total: number
  totalPages: number
}
