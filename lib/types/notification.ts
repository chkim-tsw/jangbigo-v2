/**
 * 알림 관련 타입 정의
 * 백엔드 연동 시 API 응답 타입과 일치시켜야 함
 */

// ==================== 알림 타입 ====================

export type NotificationType =
  | "cancel_request"           // 취소 요청 (발주자에게)
  | "cancel_approved"          // 취소 승인 (수주자에게)
  | "cancel_rejected"          // 취소 거절 (수주자에게)
  | "direct_cancel"            // 직접 취소 (발주자에게)
  | "arrival_photo"            // 현장도착 사진 (발주자에게)
  | "work_photo"               // 작업 사진 (발주자에게)
  | "work_complete"            // 작업 완료 (발주자에게)
  | "work_confirmation_request"// 전자작업확인서 서명 요청 (발주자에게)
  | "work_confirmation_signed" // 전자작업확인서 서명 완료 (수주자에게)
  | "designated_order"         // 지정발주 알림 (지정받은 사람에게)
  | "matching_completed"       // 매칭 완료 알림 (발주자에게)
  | "matching_accepted"        // 수주 승인 알림 (수주자에게)
  | "work_edited"              // 작업 내용 수정 알림 (발주자에게)

export type NotificationPriority = "low" | "normal" | "high" | "urgent"

export type NotificationChannel = "in_app" | "push" | "sms" | "email"

// ==================== 알림 데이터 ====================

export interface NotificationAction {
  label: string
  action: string
  data?: Record<string, unknown>
}

export interface WorkConfirmationData {
  workDayId: string
  dayIndex: number
  totalPrice: number
  payerInfo: {
    companyName: string
    phone: string
  }
  workDayDate: string
  workTime: string
  unitPrice: number
  nightExtension: number
  signatureImage?: string
}

export interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  details?: string
  orderId?: string
  time: string
  isRead: boolean
  priority?: NotificationPriority
  channels?: NotificationChannel[]
  actions?: NotificationAction[]
  workConfirmationData?: WorkConfirmationData
  orderData?: Record<string, unknown>
  metadata?: Record<string, unknown>
  createdAt: string
  readAt?: string
}

// ==================== 사용자별 알림 ====================

export interface UserNotifications {
  userId: string
  notifications: Notification[]
  unreadCount: number
  lastCheckedAt?: string
}

// ==================== 알림 설정 ====================

export interface NotificationPreferences {
  userId: string
  channels: {
    inApp: boolean
    push: boolean
    sms: boolean
    email: boolean
  }
  types: {
    [key in NotificationType]?: boolean
  }
  quietHours?: {
    enabled: boolean
    start: string  // "22:00"
    end: string    // "08:00"
  }
}

// ==================== 알림 템플릿 ====================

export interface NotificationTemplate {
  type: NotificationType
  title: string
  message: string
  details?: string
  priority?: NotificationPriority
  channels?: NotificationChannel[]
  actions?: NotificationAction[]
}

export interface NotificationTemplateParams {
  // 매칭 관련
  equipmentType?: string
  contractorName?: string
  contractorPhone?: string
  ordererName?: string
  workDate?: string
  price?: number
  
  // 작업 관련
  dayNumber?: number
  photoCount?: number
  totalPrice?: number
  changes?: string
  
  // 확인서 관련
  workConfirmationData?: WorkConfirmationData
}

// ==================== API 요청/응답 ====================

export interface SendNotificationRequest {
  recipientId: string
  recipientType: "orderer" | "contractor" | "admin"
  senderId?: string
  senderName?: string
  senderPhone?: string
  orderId?: string
  template: NotificationTemplate
}

export interface MarkReadRequest {
  userId: string
  notificationId: string
}

export interface MarkAllReadRequest {
  userId: string
}

export interface NotificationApiResponse<T> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
  }
}

export type GetNotificationsResponse = NotificationApiResponse<UserNotifications>
export type SendNotificationResponse = NotificationApiResponse<Notification>
export type MarkReadResponse = NotificationApiResponse<{ success: boolean }>

// ==================== 알림 통계 ====================

export interface NotificationStats {
  totalSent: number
  totalRead: number
  readRate: number
  byType: Record<NotificationType, number>
  byChannel: Record<NotificationChannel, number>
}
