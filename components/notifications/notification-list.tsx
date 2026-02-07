"use client"

import { useState } from "react"
import { Bell, ChevronLeft, FileCheck, X, Check, Megaphone, CreditCard } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SignaturePage, type WorkData } from "./signature-page"
import { useOrderStore } from "@/lib/order-store"
import { NotificationService } from "@/lib/services/notification-service"
import { useAuthStore } from "@/lib/auth-store"

export interface Notification {
  id: string
  type: "signature_request" | "announcement" | "payment" | "general"
  title: string
  message: string
  date: string
  read: boolean
  data?: {
    workId?: string
    operator?: string
    vehicleNumber?: string
    equipment?: string
    workDate?: string
    address?: string
    schedule?: string
    workType?: string
    amount?: number
    clientName?: string
    clientPhone?: string
  }
}

// 알림 목록 Mock 데이터
export const mockNotifications: Notification[] = [
  {
    id: "n1",
    type: "signature_request",
    title: "작업확인서 서명 요청",
    message: "이영희님이 간판설치 작업에 대한 서명을 요청했습니다.",
    date: "2025.09.13 10:30",
    read: true,
    data: {
      workId: "2",
      operator: "이영희",
      vehicleNumber: "서울12가3456",
      equipment: "스카이/3톤/27m",
      workDate: "2025.09.13 09:00",
      address: "서울시 강남구 역삼동 200-5",
      schedule: "반일",
      workType: "간판설치",
      amount: 350000,
      clientName: "대한건설",
      clientPhone: "02-1234-5678",
    }
  },
  {
    id: "n2",
    type: "announcement",
    title: "공지사항",
    message: "앱 업데이트가 있습니다. 새로운 기능을 확인해보세요.",
    date: "2025.09.12 14:00",
    read: true,
  },
  {
    id: "n3",
    type: "payment",
    title: "정산 완료",
    message: "9월 11일 작업 대금 450,000원이 정산되었습니다.",
    date: "2025.09.12 09:00",
    read: true,
  },
  {
    id: "n4",
    type: "signature_request",
    title: "작업확인서 서명 요청",
    message: "김철수님이 외벽작업에 대한 서명을 요청했습니다.",
    date: "2025.09.10 15:00",
    read: true,
    data: {
      workId: "4",
      operator: "김철수",
      vehicleNumber: "경기98나1234",
      equipment: "스카이/5톤/45m",
      workDate: "2025.09.10 08:00",
      address: "경기도 수원시 팔달구 100-5",
      schedule: "하루",
      workType: "외벽작업",
      amount: 650000,
      clientName: "",
      clientPhone: "",
    }
  },
]

interface NotificationListProps {
  isOpen: boolean
  onClose: () => void
  onSignatureRequest?: (notification: Notification) => void
  onCancelRequestClick?: (orderId: string) => void
  markAllStoreNotificationsRead?: () => void
  markNotificationRead?: (id: string) => void
  storeNotifications?: Array<{
    id: string
    type: string
    title: string
    message: string
    orderId?: string
    isRead: boolean
    timestamp: string
    orderData?: any
    photos?: string[]
    arrivalTime?: string
    targetUserId?: string
  }>
}

interface StoreNotification {
  id: string
  type: string
  title: string
  message: string
  orderId?: string
  isRead: boolean
  timestamp: string
  orderData?: any
  photos?: string[]
  arrivalTime?: string
  targetUserId?: string
}

export function NotificationList({ isOpen, onClose, onSignatureRequest, onCancelRequestClick, markAllStoreNotificationsRead, markNotificationRead, storeNotifications = [] }: NotificationListProps) {
  const [notifications, setNotifications] = useState<Notification[]>(mockNotifications)
  const [showSignaturePage, setShowSignaturePage] = useState(false)
  const [selectedWorkData, setSelectedWorkData] = useState<WorkData | null>(null)
  const [selectedSignatureNotification, setSelectedSignatureNotification] = useState<StoreNotification | null>(null)
  const [showArrivalDetail, setShowArrivalDetail] = useState(false)
  const [selectedArrivalNotif, setSelectedArrivalNotif] = useState<StoreNotification | null>(null)
  const [showDirectCancelDetail, setShowDirectCancelDetail] = useState(false)
  const [selectedDirectCancelNotif, setSelectedDirectCancelNotif] = useState<StoreNotification | null>(null)

  const unreadCount = notifications.filter(n => !n.read).length + storeNotifications.filter(n => !n.isRead).length

  const markAsRead = (id: string) => {
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    )
  }

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    // store 알림도 모두 읽음 처리
    if (markAllStoreNotificationsRead) {
      markAllStoreNotificationsRead()
    }
  }

  const handleSignatureClick = (notification: Notification) => {
    if (notification.data) {
      const workData: WorkData = {
        id: notification.data.workId || "",
        operator: notification.data.operator || "",
        vehicleNumber: notification.data.vehicleNumber || "",
        equipment: notification.data.equipment || "",
        workDate: notification.data.workDate || "",
        address: notification.data.address || "",
        schedule: notification.data.schedule || "",
        workType: notification.data.workType || "",
        amount: notification.data.amount || 0,
        clientName: notification.data.clientName || "",
        clientPhone: notification.data.clientPhone || "",
      }
      setSelectedWorkData(workData)
      setShowSignaturePage(true)
      markAsRead(notification.id)
    }
  }

  const handleSignatureComplete = (data: { clientName: string; clientPhone: string; signatureImage: string }) => {
    // 서명 데이터를 workDays에 저장
    if (selectedSignatureNotification?.orderId && selectedSignatureNotification?.workConfirmationData) {
      const confirmData = selectedSignatureNotification.workConfirmationData
      const orderId = selectedSignatureNotification.orderId
      const workDayId = confirmData.workDayId
      
      // workDayConfirmation 업데이트
      const { updateWorkDayConfirmation } = useOrderStore.getState()
      updateWorkDayConfirmation(orderId, workDayId, {
        payerInfo: {
          companyName: data.clientName,
          phone: data.clientPhone,
        },
        signatureImage: data.signatureImage,
        signedAt: new Date().toISOString(),
      })
      
      // 수주자에게 서명 완료 알림 전송 (workConfirmationData 포함)
      const contractorId = confirmData.contractorId || "contractor-default"
      const currentUser = useAuthStore.getState().user
      NotificationService.sendConfirmationSigned(
        contractorId,
        { id: currentUser?.id || "orderer", name: currentUser?.name || "발주자" },
        orderId,
        confirmData.dayIndex || 1,
        confirmData.totalPrice || 0,
        {
          workDayId,
          dayIndex: confirmData.dayIndex || 1,
          totalPrice: confirmData.totalPrice || 0,
          payerInfo: {
            companyName: data.clientName,
            phone: data.clientPhone,
          },
          workDayDate: confirmData.workDayDate || "",
          workTime: confirmData.workTime || "하루",
          unitPrice: confirmData.unitPrice || 0,
          nightExtension: confirmData.nightExtension || 0,
          signatureImage: data.signatureImage,
          contractorId,
        }
      )
    }
    
    alert("작업확인서가 서명되었습니다.")
    setShowSignaturePage(false)
    setSelectedWorkData(null)
    setSelectedSignatureNotification(null)
  }

  const getIcon = (type: Notification["type"]) => {
    switch (type) {
      case "signature_request":
        return <FileCheck className="w-5 h-5 text-primary" />
      case "announcement":
        return <Megaphone className="w-5 h-5 text-orange-500" />
      case "payment":
        return <CreditCard className="w-5 h-5 text-green-500" />
      default:
        return <Bell className="w-5 h-5 text-muted-foreground" />
    }
  }

  if (!isOpen) return null

  // 현장도착/작업사진/작업완료 상세 페이지 표시
  if (showArrivalDetail && selectedArrivalNotif) {
    const isWorkPhoto = selectedArrivalNotif.type === "work_photo"
    const isWorkComplete = selectedArrivalNotif.type === "work_complete"
    const isArrivalPhoto = selectedArrivalNotif.type === "arrival_photo"
    
    const getTitle = () => {
      if (isWorkComplete) return "작업완료 알림"
      if (isWorkPhoto) return "작업사진 알림"
      return "현장도착 알림"
    }
    
    const getStatusText = () => {
      if (isWorkComplete) return "작업 완료"
      if (isWorkPhoto) return "작업사진 등록"
      return "현장 도착 완료"
    }
    
    const getStatusColor = () => {
      if (isWorkComplete) return "text-purple-600"
      if (isWorkPhoto) return "text-blue-600"
      return "text-green-600"
    }
    
    const getPhotoTitle = () => {
      if (isWorkComplete) return "작업완료 사진"
      if (isWorkPhoto) return "작업사진"
      return "현장도착 사진"
    }
    
    return (
      <div className="fixed inset-0 z-50 bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => {
            setShowArrivalDetail(false)
            setSelectedArrivalNotif(null)
          }}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">{getTitle()}</h1>
        </header>
        
        <div className="p-4 space-y-4">
          <div className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-center gap-2 mb-3">
              {isWorkComplete ? (
                <svg className="w-5 h-5 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ) : isWorkPhoto ? (
                <svg className="w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              )}
              <span className={`font-medium ${getStatusColor()}`}>
                {getStatusText()}
              </span>
            </div>
            
            <div className="space-y-2">
              {selectedArrivalNotif.arrivalTime && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {isWorkComplete ? "완료시간" : isWorkPhoto ? "등록시간" : "도착시간"}
                  </span>
                  <span className="font-medium">{selectedArrivalNotif.arrivalTime}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">알림 수신</span>
                <span className="font-medium">{new Date(selectedArrivalNotif.timestamp).toLocaleString("ko-KR")}</span>
              </div>
            </div>
          </div>
          
          {selectedArrivalNotif.photos && selectedArrivalNotif.photos.length > 0 && (
            <div className="bg-card rounded-xl p-4 border border-border">
              <h3 className="font-medium mb-3">{getPhotoTitle()}</h3>
              <div className="grid grid-cols-2 gap-3">
                {selectedArrivalNotif.photos.map((photo, idx) => (
                  <img
                    key={idx}
                    src={photo || "/placeholder.svg"}
                    alt={`${getPhotoTitle()} ${idx + 1}`}
                    className="w-full aspect-square object-cover rounded-lg"
                  />
                ))}
              </div>
            </div>
          )}
          
          <p className="text-sm text-muted-foreground text-center">
            {isWorkComplete 
              ? "수주자가 작업을 완료하였습니다."
              : isWorkPhoto 
                ? "수주자가 작업 진행 중 사진을 등록하였습니다." 
                : "수주자가 현장에 도착하여 사진을 등록하였습니다."}
          </p>
        </div>
      </div>
    )
  }

  // 수주취소 상세 페이지 표시
  if (showDirectCancelDetail && selectedDirectCancelNotif) {
    return (
      <div className="fixed inset-0 z-50 bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => {
            setShowDirectCancelDetail(false)
            setSelectedDirectCancelNotif(null)
          }}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">수주취소 알림</h1>
        </header>
        
        <div className="p-4 space-y-4">
          <div className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-center gap-2 mb-3">
              <svg className="w-5 h-5 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span className="font-medium text-orange-600">수주 취소됨</span>
            </div>
            
            <div className="space-y-2">
              <p className="text-sm">
                수주자가 수수료를 포기하고 수주를 취소하였습니다.
              </p>
              <p className="text-sm text-muted-foreground">
                (장비GO에게 보관되었던 수수료 발주자에게 지급)
              </p>
              <div className="flex justify-between mt-3 pt-3 border-t border-border">
                <span className="text-muted-foreground">알림 수신</span>
                <span className="font-medium">{new Date(selectedDirectCancelNotif.timestamp).toLocaleString("ko-KR")}</span>
              </div>
            </div>
          </div>
          
          <p className="text-sm text-muted-foreground text-center">
            해당 발주 건에 대해 재발주를 원하시면 발주하기 탭에서 새로 등록해주세요.
          </p>
        </div>
      </div>
    )
  }

  // 서명 페이지 표시
  if (showSignaturePage && selectedWorkData) {
    return (
      <div className="fixed inset-0 z-50 bg-background">
        <SignaturePage
          work={selectedWorkData}
          onClose={() => {
            setShowSignaturePage(false)
            setSelectedWorkData(null)
          }}
          onComplete={handleSignatureComplete}
        />
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 bg-background">
      <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          <button onClick={onClose}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">알림</h1>
          {unreadCount > 0 && (
            <Badge variant="destructive" className="text-xs">
              {unreadCount}
            </Badge>
          )}
        </div>
        {unreadCount > 0 && (
          <button 
            onClick={markAllAsRead}
            className="text-sm text-primary"
          >
            모두 읽음
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto pb-24">
        {notifications.length === 0 && storeNotifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
            <Bell className="w-12 h-12 mb-3 opacity-30" />
            <p>알림이 없습니다.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {/* Store notifications (수주 취소 요청 등) - 최신순 정렬 */}
            {[...storeNotifications].sort((a, b) => 
              new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            ).map((storeNotif) => (
              <div 
                key={storeNotif.id}
                className={`p-4 ${!storeNotif.isRead ? "bg-orange-50" : "bg-card"}`}
                onClick={() => {
                  if (storeNotif.type === "orderer_cancel_request" && storeNotif.orderId && onCancelRequestClick) {
                    onCancelRequestClick(storeNotif.orderId)
                    onClose()
                  }
                }}
              >
                <div className="flex gap-3 cursor-pointer">
                  <div className="flex-shrink-0 mt-1">
                    {storeNotif.type === "matching_completed" ? (
                      <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    ) : storeNotif.type === "arrival_photo" ? (
                      <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    ) : storeNotif.type === "work_photo" ? (
                      <svg className="w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    ) : storeNotif.type === "work_complete" ? (
                      <svg className="w-5 h-5 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`font-medium ${!storeNotif.isRead ? "text-foreground" : "text-muted-foreground"}`}>
                        {storeNotif.title}
                      </p>
                      {!storeNotif.isRead && (
                        <div className="w-2 h-2 rounded-full bg-orange-500 flex-shrink-0 mt-2" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {storeNotif.message}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {new Date(storeNotif.timestamp).toLocaleString("ko-KR")}
                    </p>
                    {storeNotif.type === "orderer_cancel_request" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3 bg-transparent"
                      >
                        응답하기
                      </Button>
                    )}
                    {(storeNotif.type === "arrival_photo" || storeNotif.type === "work_photo" || storeNotif.type === "work_complete") && (
                      <Button
                        size="sm"
                        className="mt-3"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedArrivalNotif(storeNotif)
                          setShowArrivalDetail(true)
                        }}
                      >
                        {storeNotif.photos && storeNotif.photos.length > 0 ? "사진 확인" : "상세보기"}
                      </Button>
                    )}
                    {storeNotif.type === "direct_cancel" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3 bg-transparent"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedDirectCancelNotif(storeNotif)
                          setShowDirectCancelDetail(true)
                        }}
                      >
                        상세보기
                      </Button>
                    )}
                    {storeNotif.type === "matching_completed" && storeNotif.details && (
                      <div className="mt-2 p-3 bg-primary/5 rounded-lg text-sm">
                        {storeNotif.details.split('\n').map((line, idx) => (
                          <p key={idx} className="text-foreground">{line}</p>
                        ))}
                      </div>
                    )}
                    {(storeNotif.type === "signature_request" || storeNotif.type === "work_confirmation_request") && storeNotif.workConfirmationData && (
                      <Button
                        size="sm"
                        className="mt-3"
                        onClick={(e) => {
                          e.stopPropagation()
                          // workConfirmationData에서 작업 정보 구성
                          const confirmData = storeNotif.workConfirmationData
                          const workData: WorkData = {
                            id: storeNotif.orderId || "",
                            operator: confirmData?.operator || "",
                            vehicleNumber: confirmData?.vehicleNumber || "",
                            equipment: confirmData?.equipment || "",
                            workDate: confirmData?.workDayDate || "",
                            address: confirmData?.address || "",
                            schedule: `${confirmData?.dayIndex || 1}일차`,
                            workType: confirmData?.workRecord || "",
                            amount: confirmData?.totalPrice || 0,
                            clientName: confirmData?.payerInfo?.companyName || "",
                            clientPhone: confirmData?.payerInfo?.phone || "",
                          }
                          setSelectedWorkData(workData)
                          setSelectedSignatureNotification(storeNotif)
                          setShowSignaturePage(true)
                          if (markNotificationRead) {
                            markNotificationRead(storeNotif.id)
                          }
                        }}
                      >
                        서명하기
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            
            {/* Mock notifications (기존 알림) */}
            {notifications.map((notification) => (
              <div 
                key={notification.id}
                className={`p-4 ${!notification.read ? "bg-primary/5" : "bg-card"}`}
              >
                <div className="flex gap-3">
                  <div className="flex-shrink-0 mt-1">
                    {getIcon(notification.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`font-medium ${!notification.read ? "text-foreground" : "text-muted-foreground"}`}>
                        {notification.title}
                      </p>
                      {!notification.read && (
                        <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-2" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {notification.message}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {notification.date}
                    </p>
                    
                    {/* 서명 요청 알림의 경우 서명하기 버튼 표시 */}
                    {notification.type === "signature_request" && notification.data && (
                      <Button
                        size="sm"
                        className="mt-3"
                        onClick={() => handleSignatureClick(notification)}
                      >
                        서명하기
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// 알림 아이콘 버튼 컴포넌트
interface NotificationBellProps {
  onClick: () => void
  unreadCount?: number
}

export function NotificationBell({ onClick, unreadCount = 0 }: NotificationBellProps) {
  return (
    <button onClick={onClick} className="relative">
      <Bell className="w-6 h-6 text-foreground" />
      {unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground text-xs rounded-full flex items-center justify-center">
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </button>
  )
}
