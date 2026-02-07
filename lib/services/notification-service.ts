/**
 * 알림 서비스 - 중앙 집중화된 알림 관리 모듈
 * 
 * 모든 알림 생성/관리를 이 서비스를 통해 처리합니다.
 * 사용자별 알림 관리 및 알림 타입별 템플릿을 제공합니다.
 */

import { create } from "zustand"
import { persist } from "zustand/middleware"

// ==================== 알림 타입 정의 ====================

export type NotificationType =
  // 매칭 관련
  | "matching_completed"      // 매칭 완료 (발주자에게)
  | "matching_accepted"       // 수주 승인 (수주자에게)
  | "already_matched"         // 이미 매칭됨
  
  // 취소 관련
  | "cancel_request"          // 취소 요청 (발주자에게)
  | "cancel_approved"         // 취소 승인
  | "cancel_rejected"         // 취소 거절
  | "direct_cancel"           // 직접 취소
  | "orderer_cancel_request"  // 발주자 취소 요청
  | "auto_reorder"            // 자동 재발주
  
  // 작업 관련
  | "arrival_photo"           // 현장도착 사진
  | "work_photo"              // 작업 사진
  | "work_complete"           // 작업 완료
  
  // 전자작업확인서 관련
  | "work_confirmation_request"  // 서명 요청
  | "work_confirmation_signed"   // 서명 완료
  
  // 기타
  | "designated_order"        // 지정발주
  | "system"                  // 시스템 알림

// 알림 인터페이스
export interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  orderId?: string
  timestamp: string
  time?: string
  details?: string
  isRead: boolean
  
  // 수신자 정보
  recipientId: string        // 알림 받을 사용자 ID
  recipientType: "orderer" | "contractor" | "all"  // 발주자/수주자/전체
  
  // 발신자 정보
  senderId?: string
  senderName?: string
  senderPhone?: string
  
  // 액션 버튼
  actions?: NotificationAction[]
  
  // 추가 데이터
  orderData?: any
  workConfirmationData?: WorkConfirmationData
}

export interface NotificationAction {
  label: string
  action: "close" | "reorder" | "reject" | "approve" | "approve_reorder" | "sign_confirmation" | "view_detail"
}

export interface WorkConfirmationData {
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

// ==================== 알림 템플릿 ====================

// 장비 타입을 한글로 변환
const getEquipmentLabel = (type: string): string => {
  const labels: Record<string, string> = {
    sky: "스카이",
    ladder: "사다리",
    crane: "크레인",
  }
  return labels[type] || type
}

export const NotificationTemplates = {
  // 매칭 완료 (발주자에게)
  matchingCompleted: (params: {
    equipmentType: string
    contractorName: string
    contractorPhone: string
    workDate: string
    price: number // 만원 단위
    fee?: number // 수수료 (원 단위)
  }) => ({
    type: "matching_completed" as NotificationType,
    title: "매칭 완료",
    message: `${getEquipmentLabel(params.equipmentType)} 작업이 매칭되었습니다.`,
    details: `수주자: ${params.contractorName}\n연락처: ${params.contractorPhone}\n작업일: ${params.workDate}\n금액: ${(params.price * 10000).toLocaleString()}원${params.fee ? `\n작업완료 시 수수료: +${params.fee.toLocaleString()}원` : ''}`,
    fee: params.fee,
  }),
  
  // 수주 승인 (수주자에게)
  matchingAccepted: (params: {
    equipmentType: string
    workDate: string
    price: number // 만원 단위
  }) => ({
    type: "matching_accepted" as NotificationType,
    title: "수주 승인",
    message: `${getEquipmentLabel(params.equipmentType)} 작업을 수주하였습니다.`,
    details: `작업일: ${params.workDate}\n금액: ${(params.price * 10000).toLocaleString()}원`,
  }),
  
  // 취소 요청 (발주자에게)
  cancelRequest: (params: {
    contractorName: string
    reason?: string
  }) => ({
    type: "cancel_request" as NotificationType,
    title: "수주 취소 요청",
    message: `${params.contractorName}님이 수주 취소를 요청했습니다.`,
    details: params.reason ? `사유: ${params.reason}` : undefined,
    actions: [
      { label: "승인", action: "approve" as const },
      { label: "거절", action: "reject" as const },
    ],
  }),
  
  // 취소 승인
  cancelApproved: (params: {
    ordererName?: string
  }) => ({
    type: "cancel_approved" as NotificationType,
    title: "취소 승인",
    message: params.ordererName 
      ? `${params.ordererName}님이 취소 요청을 승인했습니다.`
      : "취소 요청이 승인되었습니다.",
  }),
  
  // 취소 거절
  cancelRejected: (params: {
    ordererName?: string
  }) => ({
    type: "cancel_rejected" as NotificationType,
    title: "취소 거절",
    message: params.ordererName 
      ? `${params.ordererName}님이 취소 요청을 거절했습니다.`
      : "취소 요청이 거절되었습니다.",
  }),
  
  // 직접 취소 (발주자에게)
  directCancel: (params: {
    contractorName: string
    reason?: string
    refundAmount: number
  }) => ({
    type: "direct_cancel" as NotificationType,
    title: "수주 직접 취소",
    message: `${params.contractorName}님이 수주를 직접 취소했습니다.`,
    details: `환불 수수료: ${params.refundAmount.toLocaleString()}원${params.reason ? `\n사유: ${params.reason}` : ""}`,
    actions: [
      { label: "재발주", action: "reorder" as const },
      { label: "확인", action: "close" as const },
    ],
  }),
  
  // 작업 내용 수정 (발주자에게)
  workEdited: (params: {
    contractorName: string
    dayNumber: number
    changes: string
  }) => ({
    type: "work_edited" as NotificationType,
    title: "작업내용 수정",
    message: `${params.contractorName}님이 ${params.dayNumber}일차 작업내용을 수정했습니다.`,
    details: params.changes,
  }),
  
  // 현장도착 사진 (발주자에게)
  arrivalPhoto: (params: {
    contractorName: string
    dayNumber: number
    photoCount: number
  }) => ({
    type: "arrival_photo" as NotificationType,
    title: "현장도착 알림",
    message: `${params.contractorName}님이 ${params.dayNumber}일차 현장에 도착했습니다.`,
    details: `사진 ${params.photoCount}장 등록됨`,
  }),
  
  // 작업 사진 (발주자에게)
  workPhoto: (params: {
    contractorName: string
    dayNumber: number
    photoCount: number
  }) => ({
    type: "work_photo" as NotificationType,
    title: "작업사진 알림",
    message: `${params.contractorName}님이 ${params.dayNumber}일차 작업사진을 등록했습니다.`,
    details: `사진 ${params.photoCount}장 등록됨`,
  }),
  
  // 작업 완료 (발주자에게)
  workComplete: (params: {
    contractorName: string
    dayNumber: number
  }) => ({
    type: "work_complete" as NotificationType,
    title: "작업 완료",
    message: `${params.contractorName}님이 ${params.dayNumber}일차 작업을 완료했습니다.`,
  }),
  
  // 전자작업확인서 요청 (발주자에게)
  confirmationRequest: (params: {
    contractorName: string
    dayNumber: number
    totalPrice: number
    workConfirmationData: WorkConfirmationData
  }) => ({
    type: "work_confirmation_request" as NotificationType,
    title: "전자작업확인서 서명 요청",
    message: `${params.dayNumber}일차 작업확인서 서명을 요청합니다. (${params.totalPrice.toLocaleString()}원)`,
    workConfirmationData: params.workConfirmationData,
    actions: [
      { label: "서명하기", action: "sign_confirmation" as const },
    ],
  }),
  
  // 전자작업확인서 서명 완료 (수주자에게)
  confirmationSigned: (params: {
    ordererName: string
    dayNumber: number
    totalPrice: number
  }) => ({
    type: "work_confirmation_signed" as NotificationType,
    title: "전자작업확인서 서명 완료",
    message: `${params.ordererName}님이 ${params.dayNumber}일차 작업확인서에 서명했습니다. (${params.totalPrice.toLocaleString()}원)`,
  }),
  
  // 자동 재발주
  autoReorder: (params: {
    completedDays: number
    remainingDays: number
    refundAmount: number
  }) => ({
    type: "auto_reorder" as NotificationType,
    title: "부분 재발주 완료",
    message: `${params.completedDays}일차 완료, ${params.remainingDays}일차 재발주됨`,
    details: `환불 금액: ${params.refundAmount.toLocaleString()}원`,
  }),
}

// ==================== 알림 스토어 ====================

interface NotificationStore {
  // 사용자별 알림 목록: { [userId]: Notification[] }
  userNotifications: Record<string, Notification[]>
  
  // 알림 추가
  addNotification: (userId: string, notification: Omit<Notification, "id" | "timestamp" | "isRead" | "recipientId">) => void
  
  // 템플릿으로 알림 추가
  sendNotification: (params: {
    recipientId: string
    recipientType: "orderer" | "contractor" | "all"
    senderId?: string
    senderName?: string
    senderPhone?: string
    orderId?: string
    template: ReturnType<typeof NotificationTemplates[keyof typeof NotificationTemplates]>
    workConfirmationData?: WorkConfirmationData
  }) => void
  
  // 알림 읽음 처리
  markAsRead: (userId: string, notificationId: string) => void
  
  // 모든 알림 읽음 처리
  markAllAsRead: (userId: string) => void
  
  // 알림 삭제
  removeNotification: (userId: string, notificationId: string) => void
  
  // 사용자 알림 조회
  getNotifications: (userId: string) => Notification[]
  
  // 읽지 않은 알림 수
  getUnreadCount: (userId: string) => number
  
  // 알림 타입별 조회
  getNotificationsByType: (userId: string, type: NotificationType) => Notification[]
  
  // 주문별 알림 조회
  getNotificationsByOrder: (userId: string, orderId: string) => Notification[]
  
  // 기간별 알림 조회
  getNotificationsByDateRange: (userId: string, startDate: Date, endDate: Date) => Notification[]
  
  // 알림 통계
  getNotificationStats: (userId: string) => {
    total: number
    unread: number
    byType: Record<string, number>
  }
  
  // 전체 알림 삭제 (사용자별)
  clearAllNotifications: (userId: string) => void
}

// 고유 ID 생성
const generateId = () => `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

// 현재 시간 문자열
const getCurrentTime = () => {
  const now = new Date()
  return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
}

export const useNotificationStore = create<NotificationStore>()(
  persist(
    (set, get) => ({
      userNotifications: {},
      
      addNotification: (userId, notification) => {
        const newNotification: Notification = {
          ...notification,
          id: generateId(),
          timestamp: new Date().toISOString(),
          time: getCurrentTime(),
          isRead: false,
          recipientId: userId,
          recipientType: notification.recipientType || "all",
        }
        
        set((state) => ({
          userNotifications: {
            ...state.userNotifications,
            [userId]: [newNotification, ...(state.userNotifications[userId] || [])],
          },
        }))
      },
      
sendNotification: (params) => {
  const { recipientId, template, senderId, senderName, senderPhone, orderId, recipientType, photos, arrivalTime, workConfirmationData } = params as any
  
  get().addNotification(recipientId, {
  ...template,
  recipientType,
  senderId,
  senderName,
  senderPhone,
  orderId,
  photos,
  arrivalTime,
  workConfirmationData,
  })
  },
      
      markAsRead: (userId, notificationId) => {
        set((state) => ({
          userNotifications: {
            ...state.userNotifications,
            [userId]: (state.userNotifications[userId] || []).map((n) =>
              n.id === notificationId ? { ...n, isRead: true } : n
            ),
          },
        }))
      },
      
      markAllAsRead: (userId) => {
        set((state) => ({
          userNotifications: {
            ...state.userNotifications,
            [userId]: (state.userNotifications[userId] || []).map((n) => ({ ...n, isRead: true })),
          },
        }))
      },
      
      removeNotification: (userId, notificationId) => {
        set((state) => ({
          userNotifications: {
            ...state.userNotifications,
            [userId]: (state.userNotifications[userId] || []).filter((n) => n.id !== notificationId),
          },
        }))
      },
      
      getNotifications: (userId) => {
        return get().userNotifications[userId] || []
      },
      
      getUnreadCount: (userId) => {
        return (get().userNotifications[userId] || []).filter((n) => !n.isRead).length
      },
      
      getNotificationsByType: (userId, type) => {
        return (get().userNotifications[userId] || []).filter((n) => n.type === type)
      },
      
      getNotificationsByOrder: (userId, orderId) => {
        return (get().userNotifications[userId] || []).filter((n) => n.orderId === orderId)
      },
      
      getNotificationsByDateRange: (userId, startDate, endDate) => {
        return (get().userNotifications[userId] || []).filter((n) => {
          const notifDate = new Date(n.timestamp)
          return notifDate >= startDate && notifDate <= endDate
        })
      },
      
      getNotificationStats: (userId) => {
        const notifications = get().userNotifications[userId] || []
        const byType: Record<string, number> = {}
        
        notifications.forEach((n) => {
          byType[n.type] = (byType[n.type] || 0) + 1
        })
        
        return {
          total: notifications.length,
          unread: notifications.filter((n) => !n.isRead).length,
          byType,
        }
      },
      
      clearAllNotifications: (userId) => {
        set((state) => ({
          userNotifications: {
            ...state.userNotifications,
            [userId]: [],
          },
        }))
      },
    }),
    {
      name: "notification-store",
    }
  )
)

// ==================== 헬퍼 함수 ====================

/**
 * 알림 서비스 헬퍼 - 간편하게 알림을 보낼 수 있는 함수들
 */
// order-store addNotification 함수 레퍼런스 (외부에서 등록)
let orderStoreAddNotification: ((notification: any) => void) | null = null

// order-store 연결 함수 (앱 초기화 시 호출)
export const connectOrderStore = (addNotificationFn: (notification: any) => void) => {
  orderStoreAddNotification = addNotificationFn
}

// order-store의 addNotification 동기화 함수
// 기존 UI가 order-store.notifications를 사용하므로 양쪽에 알림 추가
const syncToOrderStore = (notification: {
  type: string
  title: string
  message: string
  orderId?: string
  details?: string
  time?: string
  actions?: any[]
  workConfirmationData?: any
  orderData?: any
  photos?: string[]
  arrivalTime?: string
  targetUserId?: string
}) => {
  if (orderStoreAddNotification) {
    orderStoreAddNotification({
      type: notification.type as any,
      title: notification.title,
      message: notification.message,
      orderId: notification.orderId,
      details: notification.details,
      time: notification.time || getCurrentTime(),
      actions: notification.actions,
      workConfirmationData: notification.workConfirmationData,
      photos: notification.photos,
      arrivalTime: notification.arrivalTime,
      orderData: notification.orderData,
      targetUserId: notification.targetUserId,
    })
  }
}

export const NotificationService = {
  // 매칭 완료 알림 (발주자에게)
  sendMatchingCompleted: (
  ordererId: string,
  contractor: { id: string; name: string; phone: string },
  order: { equipmentType: string; workDate: string; price: number; id: string; fee?: number }
  ) => {
  const template = NotificationTemplates.matchingCompleted({
  equipmentType: order.equipmentType,
  contractorName: contractor.name,
  contractorPhone: contractor.phone,
  workDate: order.workDate,
  price: order.price,
  fee: order.fee,
  })
    
    // NotificationStore에 저장 (사용자별 관리)
    useNotificationStore.getState().sendNotification({
      recipientId: ordererId,
      recipientType: "orderer",
      senderId: contractor.id,
      senderName: contractor.name,
      senderPhone: contractor.phone,
      orderId: order.id,
      template,
    })
    
    // order-store에도 동기화 (기존 UI 호환)
    syncToOrderStore({
      type: template.type,
      title: template.title,
      message: template.message,
      orderId: order.id,
      details: template.details,
    })
  },
  
  // 취소 요청 알림 (발주자에게)
  sendCancelRequest: (
    ordererId: string,
    contractor: { id: string; name: string },
    orderId: string,
    reason?: string
  ) => {
    useNotificationStore.getState().sendNotification({
      recipientId: ordererId,
      recipientType: "orderer",
      senderId: contractor.id,
      senderName: contractor.name,
      orderId,
      template: NotificationTemplates.cancelRequest({
        contractorName: contractor.name,
        reason,
      }),
    })
  },
  
  // 취소 승인 알림 (수주자에게)
  sendCancelApproved: (
    contractorId: string,
    orderer: { id: string; name: string },
    orderId: string
  ) => {
    useNotificationStore.getState().sendNotification({
      recipientId: contractorId,
      recipientType: "contractor",
      senderId: orderer.id,
      senderName: orderer.name,
      orderId,
      template: NotificationTemplates.cancelApproved({
        ordererName: orderer.name,
      }),
    })
  },
  
  // 취소 거절 알림 (수주자에게)
  sendCancelRejected: (
    contractorId: string,
    orderer: { id: string; name: string },
    orderId: string
  ) => {
    useNotificationStore.getState().sendNotification({
      recipientId: contractorId,
      recipientType: "contractor",
      senderId: orderer.id,
      senderName: orderer.name,
      orderId,
      template: NotificationTemplates.cancelRejected({
        ordererName: orderer.name,
      }),
    })
  },
  
  // 직접 취소 알림 (발주자에게)
  sendDirectCancel: (
    ordererId: string,
    contractor: { id: string; name: string },
    orderId: string,
    refundAmount: number,
    reason?: string,
    orderData?: any
  ) => {
    const store = useNotificationStore.getState()
    store.addNotification(ordererId, {
      ...NotificationTemplates.directCancel({
        contractorName: contractor.name,
        refundAmount,
        reason,
      }),
      recipientType: "orderer",
      senderId: contractor.id,
      senderName: contractor.name,
      orderId,
      orderData,
    })
  },
  
  // 현장도착 사진 알림 (발주자에게)
  sendArrivalPhoto: (
    ordererId: string,
    contractor: { id: string; name: string },
    orderId: string,
    dayNumber: number,
    photoCount: number,
    photos?: string[],
    arrivalTime?: string
  ) => {
    const template = NotificationTemplates.arrivalPhoto({
      contractorName: contractor.name,
      dayNumber,
      photoCount,
    })
    
    useNotificationStore.getState().sendNotification({
      recipientId: ordererId,
      recipientType: "orderer",
      senderId: contractor.id,
      senderName: contractor.name,
      orderId,
      template,
      photos,
      arrivalTime,
    })
    
    syncToOrderStore({
      type: template.type,
      title: template.title,
      message: template.message,
      orderId,
      photos,
      arrivalTime,
      targetUserId: ordererId,
    })
  },
  
  // 작업 사진 알림 (발주자에게)
  sendWorkPhoto: (
    ordererId: string,
    contractor: { id: string; name: string },
    orderId: string,
    dayNumber: number,
    photoCount: number,
    photos?: string[],
    arrivalTime?: string
  ) => {
    const template = NotificationTemplates.workPhoto({
      contractorName: contractor.name,
      dayNumber,
      photoCount,
    })
    
    useNotificationStore.getState().sendNotification({
      recipientId: ordererId,
      recipientType: "orderer",
      senderId: contractor.id,
      senderName: contractor.name,
      orderId,
      template,
      photos,
      arrivalTime,
    })
    
    syncToOrderStore({
      type: template.type,
      title: template.title,
      message: template.message,
      orderId,
      photos,
      arrivalTime,
      targetUserId: ordererId,
    })
  },
  
  // 작업 완료 알림 (발주자에게)
  sendWorkComplete: (
    ordererId: string,
    contractor: { id: string; name: string },
    orderId: string,
    dayNumber: number,
    photos: string[] = [],
    completeTime?: string
  ) => {
    const template = NotificationTemplates.workComplete({
      contractorName: contractor.name,
      dayNumber,
    })
    
    useNotificationStore.getState().sendNotification({
      recipientId: ordererId,
      recipientType: "orderer",
      senderId: contractor.id,
      senderName: contractor.name,
      orderId,
      template,
      photos,
      arrivalTime: completeTime,
    })
    
    syncToOrderStore({
      type: template.type,
      title: template.title,
      message: template.message,
      orderId,
      photos,
      arrivalTime: completeTime,
      targetUserId: ordererId,
    })
  },
  
  // 전자작업확인서 요청 (발주자에게)
  sendConfirmationRequest: (
    ordererId: string,
    contractor: { id: string; name: string },
    orderId: string,
    dayNumber: number,
    totalPrice: number,
    workConfirmationData: WorkConfirmationData
  ) => {
    const template = NotificationTemplates.confirmationRequest({
      contractorName: contractor.name,
      dayNumber,
      totalPrice,
      workConfirmationData,
    })
    
    useNotificationStore.getState().sendNotification({
      recipientId: ordererId,
      recipientType: "orderer",
      senderId: contractor.id,
      senderName: contractor.name,
      orderId,
      template,
    })
    
    syncToOrderStore({
      type: template.type,
      title: template.title,
      message: template.message,
      orderId,
      actions: template.actions,
      workConfirmationData,
    })
  },
  
  // 전자작업확인서 서명 완료 (수주자에게)
  sendConfirmationSigned: (
    contractorId: string,
    orderer: { id: string; name: string },
    orderId: string,
    dayNumber: number,
    totalPrice: number,
    workConfirmationData?: WorkConfirmationData
  ) => {
    const template = NotificationTemplates.confirmationSigned({
      ordererName: orderer.name,
      dayNumber,
      totalPrice,
    })
    
    useNotificationStore.getState().sendNotification({
      recipientId: contractorId,
      recipientType: "contractor",
      senderId: orderer.id,
      senderName: orderer.name,
      orderId,
      template,
      workConfirmationData,
    })
    
    syncToOrderStore({
      type: template.type,
      title: template.title,
      message: template.message,
      orderId,
      workConfirmationData,
    })
  },
  
  // 간단한 서명 완료 알림 (수주자에게)
  sendSignatureCompleted: (
    contractorId: string,
    orderId: string,
    dayNumber: number
  ) => {
    const template = {
      type: "signature_completed" as const,
      title: "전자작업확인서 서명 완료",
      message: `${dayNumber}일차 전자작업확인서에 발주자가 서명을 완료했습니다.`,
    }
    
    syncToOrderStore({
      type: template.type,
      title: template.title,
      message: template.message,
      orderId,
      targetUserId: contractorId,
    })
  },
  
  // 작업 내용 수정 알림 (발주자에게)
  sendWorkEdited: (
    ordererId: string,
    contractor: { id: string; name: string },
    orderId: string,
    dayNumber: number,
    changes: string
  ) => {
    const template = NotificationTemplates.workEdited({
      contractorName: contractor.name,
      dayNumber,
      changes,
    })
    
    useNotificationStore.getState().sendNotification({
      recipientId: ordererId,
      recipientType: "orderer",
      senderId: contractor.id,
      senderName: contractor.name,
      orderId,
      template,
    })
    
    syncToOrderStore({
      type: template.type,
      title: template.title,
      message: template.message,
      orderId,
      details: template.details,
    })
  },
}

export default NotificationService
