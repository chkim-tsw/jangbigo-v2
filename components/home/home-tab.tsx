"use client"

import { Button } from "@/components/ui/button"
import React, { useState } from "react"
import { JobCard, type Job, type EquipmentType } from "./job-card"
import { JobDetailSheet } from "./job-detail-sheet"
import { ChevronDown, Filter } from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { useOrderStore } from "@/lib/order-store"
import { useAuthStore } from "@/lib/auth-store"
import { useCashStore } from "@/lib/cash-store"
import { NotificationService } from "@/lib/services/notification-service"
import { LoginScreen } from "@/components/auth/login-screen"
import { NotificationList, NotificationBell, mockNotifications } from "@/components/notifications/notification-list"

interface HomeTabProps {
  onNavigate?: (tab: string) => void
}

export function HomeTab({ onNavigate }: HomeTabProps) {
  const [filterTab, setFilterTab] = useState<"all" | "group" | "myOrders">("all")
  const [equipmentFilter, setEquipmentFilter] = useState<EquipmentType | "all">("all")
  const [selectedGroup, setSelectedGroup] = useState<string>("all")
  const [showEquipmentFilter, setShowEquipmentFilter] = useState(false)
  const [selectedJob, setSelectedJob] = useState<Job | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const [showMatchingPopup, setShowMatchingPopup] = useState(false)
  const [showAlreadyMatchedPopup, setShowAlreadyMatchedPopup] = useState(false)
  const [showPointsLackPopup, setShowPointsLackPopup] = useState(false)
  const [matchingJob, setMatchingJob] = useState<Job | null>(null)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showCancelRequestPopup, setShowCancelRequestPopup] = useState(false)
  const [cancelRequestOrderId, setCancelRequestOrderId] = useState<string | null>(null)
  const [showDirectCancelPopup, setShowDirectCancelPopup] = useState(false)
  const [directCancelNotif, setDirectCancelNotif] = useState<any>(null)
  const [showDesignatedOrderPopup, setShowDesignatedOrderPopup] = useState(false)
  const [designatedOrderData, setDesignatedOrderData] = useState<any>(null)
  const [visibleCount, setVisibleCount] = useState(20) // 페이지네이션: 20개씩 표시
  
  const { registeredOrders, notifications, ordererResponse, removeNotification, registerOrder, markNotificationRead, markAllNotificationsRead, myOrders } = useOrderStore()
  const { isLoggedIn, user } = useAuthStore()
  const userCashPoints = useCashStore((state) => state.getAvailableCash())
  const [showLoginScreen, setShowLoginScreen] = useState(false)
  
  // store notifications에서 읽지 않은 수와 mock notifications 합계
  const storeUnreadCount = notifications.filter(n => !n.isRead).length
  const mockUnreadCount = mockNotifications.filter(n => !n.read).length
  const unreadNotificationCount = storeUnreadCount + mockUnreadCount
  
  // 수주 취소 요청 알림 확인 (홈 화면에서 바로 표시)
  React.useEffect(() => {
    const cancelRequestNotif = notifications.find(n => n.type === "orderer_cancel_request" && !n.isRead)
    if (cancelRequestNotif) {
      setCancelRequestOrderId(cancelRequestNotif.orderId || null)
      setShowCancelRequestPopup(true)
    }
  }, [notifications])
  
  // 지정발주 알림 확인 (홈 화면에서 바로 표시)
  React.useEffect(() => {
    const designatedNotif = notifications.find(n => n.type === "designated_order" && !n.isRead)
    if (designatedNotif && designatedNotif.orderId) {
      // 해당 발주 정보 찾기
      const designatedOrder = registeredOrders.find(o => o.id === designatedNotif.orderId)
      if (designatedOrder) {
        setDesignatedOrderData({
          ...designatedOrder,
          notifId: designatedNotif.id
        })
        setShowDesignatedOrderPopup(true)
      }
    }
  }, [notifications, registeredOrders])
  
  // 매칭 완료 알림 확인 (홈 화면에서 바로 팝업 표시)
  React.useEffect(() => {
    const matchingNotif = notifications.find(n => n.type === "matching_completed" && !n.isRead)
    if (matchingNotif) {
      setMatchingCompletedNotif(matchingNotif)
      setShowMatchingCompletedPopup(true)
    }
  }, [notifications])
  
  // 작업 수정 알림 확인 (홈 화면에서 바로 팝업 표시)
  React.useEffect(() => {
    const workEditNotif = notifications.find(n => n.type === "work_edited" && !n.isRead)
    if (workEditNotif) {
      setWorkEditedNotif(workEditNotif)
      setShowWorkEditedPopup(true)
    }
  }, [notifications])
  
  // 현재 사용자 ID (로그인한 사용자 ID 사용)
  const currentUserId = user?.id || "guest"
  
  // 현장도착 알림 상태
  const [showArrivalPopup, setShowArrivalPopup] = useState(false)
  const [arrivalNotif, setArrivalNotif] = useState<any>(null)
  
  // 전자작업확인서 서명 요청 상태
  const [showSignatureRequestPopup, setShowSignatureRequestPopup] = useState(false)
  const [signatureRequestNotif, setSignatureRequestNotif] = useState<any>(null)
  const [showSignaturePage, setShowSignaturePage] = useState(false)
  const [remoteSignatureData, setRemoteSignatureData] = useState<string | null>(null)
  const [remotePayerInfo, setRemotePayerInfo] = useState({ companyName: "", phone: "" })
  
  // 매칭 완료 팝업 상태
  const [showMatchingCompletedPopup, setShowMatchingCompletedPopup] = useState(false)
  const [matchingCompletedNotif, setMatchingCompletedNotif] = useState<any>(null)
  
  // 작업 수정 팝업 상태
  const [showWorkEditedPopup, setShowWorkEditedPopup] = useState(false)
  const [workEditedNotif, setWorkEditedNotif] = useState<any>(null)
  const signatureCanvasRef = React.useRef<HTMLCanvasElement>(null)
  const [isDrawingSignature, setIsDrawingSignature] = useState(false)
  
  // 사진 확대 보기 상태
  const [enlargedPhoto, setEnlargedPhoto] = useState<string | null>(null)
  const [enlargedPhotoIndex, setEnlargedPhotoIndex] = useState(0)
  const [enlargedPhotoList, setEnlargedPhotoList] = useState<string[]>([])
  
  // 직접취소 알림 확인 (해당 발주자만 홈 화면에서 확인)
  React.useEffect(() => {
    // targetUserId가 현재 사용자와 일치하는 알림만 표시
    const directCancelNotification = notifications.find(
      n => n.type === "direct_cancel" && !n.isRead && n.targetUserId === currentUserId
    )
    if (directCancelNotification && !showDirectCancelPopup) {
      setDirectCancelNotif(directCancelNotification)
      setShowDirectCancelPopup(true)
    }
  }, [notifications, showDirectCancelPopup])
  
// 현장도착, 작업사진, 작업완료 알림 확인 (해당 발주자만 홈 화면에서 확인)
  React.useEffect(() => {
    const photoNotification = notifications.find(
      n => (n.type === "arrival_photo" || n.type === "work_photo" || n.type === "work_complete") && 
           !n.isRead && 
           n.targetUserId === currentUserId
    )
    
    if (photoNotification && !showArrivalPopup) {
      setArrivalNotif(photoNotification)
      setShowArrivalPopup(true)
    }
  }, [notifications, showArrivalPopup, currentUserId])
  
  // 전자작업확인서 서명 요청 알림 확인 (발주자에게)
  React.useEffect(() => {
    const signatureRequest = notifications.find(
      n => n.type === "work_confirmation_request" && !n.isRead
    )
    
    if (signatureRequest && !showSignatureRequestPopup && !showSignaturePage) {
      setSignatureRequestNotif(signatureRequest)
      setShowSignatureRequestPopup(true)
    }
  }, [notifications, showSignatureRequestPopup, showSignaturePage])
  
  // 서명 캔버스 초기화
  React.useEffect(() => {
    if (showSignaturePage && signatureCanvasRef.current) {
      const canvas = signatureCanvasRef.current
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      
      const rect = canvas.getBoundingClientRect()
      canvas.width = rect.width * 2
      canvas.height = rect.height * 2
      ctx.scale(2, 2)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, rect.width, rect.height)
      ctx.strokeStyle = '#000000'
      ctx.lineWidth = 2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
    }
  }, [showSignaturePage])

  const myEquipment = {
    sky: { has: true, tonnages: ["3.5톤", "5톤"] },
    ladder: { has: true, tonnages: ["1톤", "2톤"] },
  }

  const myGroups = [
    { id: "g1", name: "우리장비" },
    { id: "g2", name: "Test" },
    { id: "group-1", name: "서울스카이팀" },
    { id: "group-2", name: "경기사다리팀" },
  ]

// 30개 랜덤 발주 생성 함수
  const generateRandomJobs = (): Job[] => {
    const ordererNames = ["김건설", "이중장비", "박스카이", "최사다리", "정인테리어", "한건축", "오설비", "장에어컨", "임전기", "윤도장", "강조명", "신간판", "홍이사", "유통신", "조방수", "권유리", "배철물", "서목공", "전타일", "황페인트"]
    const skyTonnages = ["1톤", "2.5톤", "3.5톤", "5톤", "18톤"]
    const skyLengths: Record<string, string[]> = {
      "1톤": ["16M", "18M", "20M", "21M"],
      "2.5톤": ["22M", "24M", "25M"],
      "3.5톤": ["28M", "30M", "32M", "35M"],
      "5톤": ["38M", "40M", "45M", "50M", "54M"],
      "18톤": ["58M", "60M", "65M", "70M"],
    }
    const skyPrices: Record<string, Record<string, number>> = {
      "1톤": { "1시간": 300000, "4시간": 400000, "8시간": 600000 },
      "2.5톤": { "1시간": 300000, "4시간": 400000, "8시간": 600000 },
      "3.5톤": { "1시간": 300000, "4시간": 400000, "8시간": 600000 },
      "5톤": { "1시간": 400000, "4시간": 500000, "8시간": 700000 },
      "18톤": { "1시간": 900000, "4시간": 900000, "8시간": 1200000 },
    }
    const ladderFloors = ["2층~5층", "6층~7층", "8층~9층", "10층~11층", "12층~13층", "14층", "15층", "16층", "17층", "18층"]
    const ladderOnSitePrices: Record<string, Record<string, number>> = {
      "2층~5층": { "1시간": 120000, "4시간": 350000, "8시간": 550000 },
      "6층~7층": { "1시간": 130000, "4시간": 350000, "8시간": 550000 },
      "8층~9층": { "1시간": 140000, "4시간": 400000, "8시간": 600000 },
      "10층~11층": { "1시간": 150000, "4시간": 450000, "8시간": 650000 },
      "12층~13층": { "1시간": 160000, "4시간": 450000, "8시간": 650000 },
      "14층": { "1시간": 170000, "4시간": 450000, "8시간": 650000 },
      "15층": { "1시간": 180000, "4시간": 500000, "8시간": 700000 },
      "16층": { "1시간": 190000, "4시간": 500000, "8시간": 700000 },
      "17층": { "1시간": 200000, "4시간": 500000, "8시간": 700000 },
      "18층": { "1시간": 220000, "4시간": 600000, "8시간": 800000 },
    }
    const ladderMovingTonnages = ["1톤", "5톤", "6톤", "7.5톤", "10톤"]
    const ladderMovingPrices: Record<string, Record<string, number>> = {
      "2층~5층": { "1톤": 120000, "5톤": 150000, "6톤": 180000, "7.5톤": 210000, "10톤": 240000 },
      "6층~7층": { "1톤": 130000, "5톤": 160000, "6톤": 190000, "7.5톤": 220000, "10톤": 250000 },
      "8층~9층": { "1톤": 140000, "5톤": 170000, "6톤": 200000, "7.5톤": 230000, "10톤": 260000 },
      "10층~11층": { "1톤": 150000, "5톤": 180000, "6톤": 210000, "7.5톤": 240000, "10톤": 270000 },
      "12층~13층": { "1톤": 160000, "5톤": 190000, "6톤": 220000, "7.5톤": 250000, "10톤": 280000 },
      "14층": { "1톤": 170000, "5톤": 200000, "6톤": 230000, "7.5톤": 260000, "10톤": 290000 },
      "15층": { "1톤": 180000, "5톤": 210000, "6톤": 240000, "7.5톤": 270000, "10톤": 300000 },
      "16층": { "1톤": 190000, "5톤": 220000, "6톤": 250000, "7.5톤": 280000, "10톤": 310000 },
      "17층": { "1톤": 200000, "5톤": 230000, "6톤": 260000, "7.5톤": 290000, "10톤": 320000 },
      "18층": { "1톤": 220000, "5톤": 250000, "6톤": 280000, "7.5톤": 310000, "10톤": 340000 },
    }
    const workContents = {
      sky: ["외벽 유리 교체", "간판 설치", "외벽 도색", "에어컨 실외기 설치", "CCTV 설치", "조명 설치", "방수 작업", "타일 시공", "창문 교체", "배관 작업"],
      ladderOnSite: ["간판 설치", "에어컨 실외기 설치", "외벽 보수", "창문 청소", "CCTV 설치", "조명 교체", "방수 작업", "외벽 도색"],
      ladderMoving: ["가정집 이사", "원룸 이사", "사무실 이전", "오피스텔 이사", "빌라 이사", "아파트 이사"],
    }
    const locations = [
      { address: "서울 강남구 역삼동 123-45", district: "서울" },
      { address: "서울 송파구 잠실동 234-56", district: "서울" },
      { address: "서울 마포구 상암동 345-67", district: "서울" },
      { address: "서울 서초구 반포동 456-78", district: "서울" },
      { address: "서울 영등포구 여의도동 567-89", district: "서울" },
      { address: "경기 성남시 분당구 정자동 100-20", district: "경기" },
      { address: "경기 수원시 팔달구 인계동 200-30", district: "경기" },
      { address: "경기 고양시 일산동구 장항동 300-40", district: "경기" },
      { address: "경기 용인시 기흥구 보정동 400-50", district: "경기" },
      { address: "인천 남동구 구월동 500-60", district: "인천" },
    ]
    const paymentTypes = ["직수", "월수", "카드/당일", "현금/당일", "월말"]
    const priceTiers: ("premium" | "standard" | "economy")[] = ["premium", "standard", "economy"]
    const durations = ["1시간", "4시간", "8시간"]
    const days = ["월", "화", "수", "목", "금", "토", "일"]

    const jobs: Job[] = []
    const baseDate = new Date("2026-02-01")

    for (let i = 0; i < 30; i++) {
      const isLadder = Math.random() > 0.5
      const isMoving = isLadder && Math.random() > 0.5
      const ordererName = ordererNames[Math.floor(Math.random() * ordererNames.length)]
      const location = locations[Math.floor(Math.random() * locations.length)]
      const paymentType = paymentTypes[Math.floor(Math.random() * paymentTypes.length)]
      const priceTier = priceTiers[Math.floor(Math.random() * priceTiers.length)]
      const duration = durations[Math.floor(Math.random() * durations.length)]
      
      // 스카이와 사다리>현장: 2~10일 사이 랜덤
      const daysOffset = (!isLadder || !isMoving) ? Math.floor(Math.random() * 9) + 2 : Math.floor(Math.random() * 30) + 1
      const workDate = new Date(baseDate)
      workDate.setDate(workDate.getDate() + daysOffset)
      const workDateStr = workDate.toISOString().split("T")[0]
      const workDay = days[workDate.getDay() === 0 ? 6 : workDate.getDay() - 1]

      const postedHour = Math.floor(Math.random() * 12) + 7
      const postedMinute = Math.random() > 0.5 ? "00" : "30"
      const postedAt = `2/1 ${postedHour.toString().padStart(2, "0")}:${postedMinute}`

      const arrivalHour = Math.floor(Math.random() * 6) + 6
      const arrivalTime = `${arrivalHour.toString().padStart(2, "0")}:00`

      let tonnage = ""
      let length = ""
      let workFloors = ""
      let workContent = ""
      let price = 0
      let equipmentSubType = ""

      if (!isLadder) {
        // 스카이
        tonnage = skyTonnages[Math.floor(Math.random() * skyTonnages.length)]
        const lengths = skyLengths[tonnage]
        const selectedLength = lengths[Math.floor(Math.random() * lengths.length)]
        length = selectedLength
        workContent = workContents.sky[Math.floor(Math.random() * workContents.sky.length)]
        price = skyPrices[tonnage][duration]
      } else if (isMoving) {
        // 사다리 이삿짐
        const floor = ladderFloors[Math.floor(Math.random() * ladderFloors.length)]
        workFloors = floor
        tonnage = ladderMovingTonnages[Math.floor(Math.random() * ladderMovingTonnages.length)]
        workContent = workContents.ladderMoving[Math.floor(Math.random() * workContents.ladderMoving.length)]
        price = ladderMovingPrices[floor][tonnage]
        equipmentSubType = "이삿짐"
      } else {
        // 사다리 현장
        const floor = ladderFloors[Math.floor(Math.random() * ladderFloors.length)]
        workFloors = floor
        workContent = workContents.ladderOnSite[Math.floor(Math.random() * workContents.ladderOnSite.length)]
        price = ladderOnSitePrices[floor][duration]
        equipmentSubType = "현장"
      }

      const distanceFromMe = Math.floor(Math.random() * 50) + 5
      const distanceFromGarage = Math.floor(Math.random() * 45) + 3

      jobs.push({
        id: `${i + 1}`,
        orderNumber: `2000${(i + 1).toString().padStart(2, "0")}`,
        ordererName,
        equipmentType: isLadder ? "ladder" : "sky",
        equipmentSubType: isLadder ? equipmentSubType : undefined,
        postedAt,
        workDate: workDateStr,
        workDay,
        relativeDays: daysOffset === 1 ? "내일" : `${daysOffset}일 후`,
        arrivalTime,
        workDuration: duration,
        tonnage,
        length: !isLadder ? length : undefined,
        workFloors: isLadder ? workFloors : undefined,
        workContent,
        location: location.address,
        district: location.district,
        price,
        priceTier,
        paymentType,
        contactPhone: `010-${Math.floor(Math.random() * 9000 + 1000)}-${Math.floor(Math.random() * 9000 + 1000)}`,
        notes: "",
        equipmentOptions: !isLadder && Math.random() > 0.7 ? ["인바티"] : [],
        dispatchType: daysOffset <= 1 ? "same-day" : daysOffset <= 3 ? "urgent" : "advance",
        distanceFromMe,
        distanceFromGarage,
        isMyEquipment: true,
        matchingStatus: "pending",
        hasEnoughPoints: true,
        orderType: "normal",
        feeAmount: 30000,
      })
    }

    return jobs
  }

// 내발주는 registeredOrders에서 관리됨 (로그인 연동된 실제 발주 데이터만 사용)
  // mockJobs는 더미 데이터 제거 - 실제 발주 데이터만 표시
  const mockJobs: Job[] = []

  const handleViewDetails = (job: Job) => {
    setSelectedJob(job)
    setSheetOpen(true)
  }

  const handleCashCharge = () => {
    setSheetOpen(false)
    setShowPointsLackPopup(false)
    onNavigate?.("profile")
  }

  const handleMatchingSuccess = () => {
    setSheetOpen(false)
    onNavigate?.("schedule")
  }

  const handleMatchingApprove = (job: Job, e: React.MouseEvent) => {
    e.stopPropagation()
    
    // 로그인 체크 - 비로그인 시 로그인 화면 표시
    if (!isLoggedIn) {
      setShowLoginScreen(true)
      return
    }
    
    setMatchingJob(job)

    // 이미 매칭된 상태인지 확인
    if (job.matchingStatus === "completed") {
      setShowAlreadyMatchedPopup(true)
      return
    }

    // 발주 시 설정된 수수료 사용 (없으면 기본값)
    const fee = job.feeAmount || job.fee || 30000
    if (userCashPoints < fee) {
      setShowPointsLackPopup(true)
      return
    }

    setShowMatchingPopup(true)
  }

  const { approveMatching } = useOrderStore()

  const confirmMatching = () => {
    if (!matchingJob) return

    // approveMatching을 통해 매칭 처리 (포인트 차감 + myOrders로 이동)
    // mockJobs에서 온 데이터는 jobData로 전달
    const result = approveMatching(matchingJob.id, {
      orderNumber: matchingJob.orderNumber,
      ordererName: matchingJob.ordererName,
      ordererId: matchingJob.ordererId || "unknown-orderer", // 발주자 ID 전달
      equipmentType: matchingJob.equipmentType,
      equipmentSubType: matchingJob.equipmentSubType,
      workDate: matchingJob.workDate,
      arrivalTime: matchingJob.arrivalTime,
      workDuration: matchingJob.workDuration,
      tonnage: matchingJob.tonnage,
      length: matchingJob.length,
      workFloors: matchingJob.workFloors,
      workContent: matchingJob.workContent,
      location: matchingJob.location,
      price: matchingJob.price,
      priceTier: matchingJob.priceTier,
      paymentType: matchingJob.paymentType,
      contactPhone: matchingJob.contactPhone,
      notes: matchingJob.notes,
      equipmentOptions: matchingJob.equipmentOptions,
      orderType: matchingJob.orderType,
      groupId: matchingJob.groupId,
      groupName: matchingJob.groupName,
      matchingStatus: matchingJob.matchingStatus,
      feeAmount: matchingJob.feeAmount || matchingJob.fee || 30000,
    } as any)

    if (result.success) {
      setShowMatchingPopup(false)
      setMatchingJob(null)
      onNavigate?.("schedule")
    } else if (result.error === "이미 매칭이 완료 되었습니다.") {
      setShowMatchingPopup(false)
      setShowAlreadyMatchedPopup(true)
    } else if (result.error === "포인트가 부족합니다.") {
      setShowMatchingPopup(false)
      setShowPointsLackPopup(true)
    }
  }

const shouldShowDistance = (job: Job) => {
  if (equipmentFilter === "all") return false
  if (job.equipmentType !== equipmentFilter) return false
  return true
  }

  // registeredOrders를 Job 형식으로 변환
  const registeredJobsAsJobs: Job[] = registeredOrders.map((order) => ({
    ...order,
    id: order.id,
    orderNumber: order.orderNumber,
    ordererName: order.ordererName,
    equipmentType: order.equipmentType,
    equipmentSubType: order.equipmentSubType,
    postedAt: order.postedAt,
    workDate: order.workDate,
    workDay: order.workDay,
    relativeDays: order.relativeDays,
    arrivalTime: order.arrivalTime,
    workDuration: order.workDuration,
    tonnage: order.tonnage,
    length: order.length,
    workFloors: order.workFloors,
    workContent: order.workContent,
    location: order.location,
    district: order.district,
    price: order.price,
    priceTier: order.priceTier,
    paymentType: order.paymentType,
    notes: order.notes,
    equipmentOptions: order.equipmentOptions,
    dispatchType: order.dispatchType,
    distanceFromGarage: order.distanceFromGarage,
    isMyEquipment: true,
    matchingStatus: order.matchingStatus,
    hasEnoughPoints: userCashPoints >= (order.feeAmount || 0),
    feeAmount: order.feeAmount,
    orderType: order.orderType as "normal" | "urgent" | "designated" | "group",
    groupId: order.groupId,
    groupName: order.groupName,
    isGroupOrder: !!order.groupId,
    isDesignated: order.isDesignated,
    designatedTo: order.designatedTo,
  }))
  
// mockJobs와 registeredOrders 합치기 후 작업시작일+도착시간 기준 최신순 정렬
  const allJobs = [...registeredJobsAsJobs, ...mockJobs].sort((a, b) => {
  // 작업시작일(workStartDate) + 도착시간(workTime) 기준으로 정렬
  const getWorkDateTime = (job: typeof a) => {
    // workStartDate: "2026-02-05" 형식
    // workTime: "08:00" 또는 "오전 8시" 형식
    let dateStr = job.workStartDate || ""
    let timeStr = job.workTime || "00:00"
    
    // 시간 형식 정규화 ("오전 8시" -> "08:00")
    const timeMatch = timeStr.match(/([오전|오후]*)?\s*(\d{1,2})[시:]?(\d{0,2})/)
    if (timeMatch) {
      let hours = parseInt(timeMatch[2])
      const minutes = parseInt(timeMatch[3]) || 0
      if (timeMatch[1] === "오후" && hours < 12) hours += 12
      if (timeMatch[1] === "오전" && hours === 12) hours = 0
      timeStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
    }
    
    if (dateStr) {
      return new Date(`${dateStr}T${timeStr}`).getTime()
    }
    
    // workStartDate가 없으면 registeredAt 사용
    const order = registeredOrders.find(o => o.id === job.id)
    if (order?.registeredAt) {
      return new Date(order.registeredAt).getTime()
    }
    
    // postedAt 형식에서 추출 (더미 데이터)
    if (job.postedAt) {
      const now = new Date()
      const match = job.postedAt.match(/(\d+)\.(\d+)/)
      if (match) {
        const month = parseInt(match[1]) - 1
        const day = parseInt(match[2])
        return new Date(now.getFullYear(), month, day).getTime()
      }
    }
    return 0
  }
  
  const timeA = getWorkDateTime(a)
  const timeB = getWorkDateTime(b)
  return timeB - timeA // 최신순 (가장 최근 작업일이 위로)
  })

const filteredJobs = allJobs.filter((job) => {
  if (equipmentFilter !== "all" && job.equipmentType !== equipmentFilter) return false
  
if (filterTab === "myOrders") {
  // 내발주: ordererId가 로그인한 사용자의 ID인 발주만 표시
  if (!isLoggedIn || !user) return false
  return job.ordererId === user.id
    } else if (filterTab === "all") {
      if (job.groupId && !myGroups.find((g) => g.id === job.groupId)) return false
      return true
    } else {
      // group tab
      if (selectedGroup === "all") {
        return job.groupId && myGroups.find((g) => g.id === job.groupId)
      }
      return job.groupId === selectedGroup
    }
  }).sort((a, b) => {
    // 내발주 필터일 때만 매칭 상태로 추가 정렬
    if (filterTab === "myOrders") {
      // 매칭 안된 것(pending)이 위로, 매칭된 것(completed)이 아래로
      const aCompleted = a.matchingStatus === "completed" ? 1 : 0
      const bCompleted = b.matchingStatus === "completed" ? 1 : 0
      if (aCompleted !== bCompleted) {
        return aCompleted - bCompleted
      }
    }
    // 같은 그룹 내에서는 기존 정렬(발주등록일 최신순) 유지
    return 0
  })

  const getCardVariant = (job: Job) => {
    if (job.matchingStatus === "completed" || job.matchingStatus === "working" || job.matchingStatus === "expired")
      return "gray"
    if (!job.isMyEquipment) return "gray"
    return filterTab === "all" ? "blue" : "orange"
  }

  return (
    <>
{/* 알림 목록 */}
<NotificationList
	isOpen={showNotifications}
	onClose={() => setShowNotifications(false)}
	storeNotifications={notifications}
	markAllStoreNotificationsRead={markAllNotificationsRead}
	onCancelRequestClick={(orderId) => {
          setCancelRequestOrderId(orderId)
          setShowCancelRequestPopup(true)
        }}
      />
      
      <div className="flex flex-col h-full bg-background">
        {/* Header */}
        <header className="flex items-center justify-between px-4 py-3 bg-card">
          <span className="text-xl font-bold text-primary">장비GO</span>
          <NotificationBell 
            onClick={() => {
              if (!isLoggedIn) {
                // 로그인하지 않은 경우 알림 목록 표시하지 않음
                return
              }
              setShowNotifications(true)
            }}
            unreadCount={isLoggedIn ? unreadNotificationCount : 0}
          />
        </header>

      {/* Filter Tabs - 전체 / 모임방 / 내발주 + 필터 버튼 */}
      <div className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
        <button
          onClick={() => { setFilterTab("all"); setVisibleCount(20); }}
          className={cn(
            "px-6 py-2.5 rounded-lg text-sm font-semibold transition-all",
            filterTab === "all" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          전체
        </button>
        <button
          onClick={() => { setFilterTab("group"); setVisibleCount(20); }}
          className={cn(
            "px-6 py-2.5 rounded-lg text-sm font-semibold transition-all",
            filterTab === "group" ? "bg-muted-foreground text-white" : "bg-muted text-muted-foreground",
          )}
        >
          모임방
        </button>
        <button
          onClick={() => { setFilterTab("myOrders"); setVisibleCount(20); }}
          className={cn(
            "px-6 py-2.5 rounded-lg text-sm font-semibold transition-all relative",
            filterTab === "myOrders" ? "bg-green-600 text-white" : "bg-muted text-muted-foreground",
          )}
        >
          내발주
          {(() => {
            // 로그인한 경우에만 내발주 카운트 표시
            if (!isLoggedIn || !user) return null
// 내발주 카운트: 로그인한 사용자의 발주 중 매칭 완료되지 않은 것
  const myOrdersCount = registeredOrders.filter(o => o.ordererId === user.id && o.matchingStatus !== "completed").length
            return myOrdersCount > 0 ? (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-white text-xs rounded-full flex items-center justify-center">
                {myOrdersCount}
              </span>
            ) : null
          })()}
        </button>
        
        {/* 모임방 선택 드롭다운 */}
        {filterTab === "group" && (
          <select
            value={selectedGroup}
            onChange={(e) => { setSelectedGroup(e.target.value); setVisibleCount(20); }}
            className="text-sm bg-card border border-border rounded-lg px-3 py-2 text-foreground"
          >
            <option value="all">전체 모임방</option>
            {myGroups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        )}
        
        {/* 필터 버튼 - 우측 정렬 */}
        <button
          onClick={() => setShowEquipmentFilter(!showEquipmentFilter)}
          className={cn(
            "ml-auto flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all",
            showEquipmentFilter || equipmentFilter !== "all"
              ? "bg-primary/10 text-primary"
              : "bg-muted text-muted-foreground"
          )}
        >
          <Filter className="w-4 h-4" />
          <span>{equipmentFilter === "all" ? "필터" : equipmentFilter === "sky" ? "스카이" : "사다리"}</span>
          <ChevronDown className={cn("w-4 h-4 transition-transform", showEquipmentFilter && "rotate-180")} />
        </button>
      </div>

      {/* Expanded Filter Panel - 장비 유형만 */}
      {showEquipmentFilter && (
        <div className="px-4 py-4 bg-card border-b border-border animate-fade-in">
          <p className="text-xs text-muted-foreground mb-2 font-medium">장비 유형</p>
          <div className="flex flex-wrap gap-2">
            {["all", "sky", "ladder"].map((type) => (
              <button
                key={type}
                onClick={() => {
                  setEquipmentFilter(type as EquipmentType | "all")
                  setShowEquipmentFilter(false)
                }}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-medium transition-all",
                  equipmentFilter === type ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {type === "all" ? "전체" : type === "sky" ? "스카이" : "사다리"}
              </button>
            ))}
          </div>
        </div>
      )}

{/* Job List */}
        <div className="flex-1 overflow-y-auto pb-24 bg-muted/30">
          <div className="space-y-3 p-4">
            {filteredJobs.slice(0, visibleCount).map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onViewDetails={handleViewDetails}
                onMatchingApprove={handleMatchingApprove}
                variant={getCardVariant(job)}
                showDistance={shouldShowDistance(job)}
              />
            ))}
            {filteredJobs.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <p className="text-sm">표시할 발주가 없습니다</p>
              </div>
            )}
            {/* 더보기 버튼 */}
            {filteredJobs.length > visibleCount && (
              <button
                className="w-full py-4 text-center text-primary font-medium hover:bg-primary/5 rounded-xl transition-colors"
                onClick={() => setVisibleCount(prev => prev + 20)}
              >
                더보기 ({visibleCount}/{filteredJobs.length})
              </button>
            )}
          </div>
      </div>

      <JobDetailSheet
        job={selectedJob}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onCashCharge={handleCashCharge}
        onMatchingSuccess={handleMatchingSuccess}
isMyOrder={selectedJob ? (
  // 로그인한 사용자의 발주인지 확인 (registeredOrders 기준)
  isLoggedIn && user && selectedJob.ordererId === user.id
  ) : false}
onEditOrder={(job) => {
  // 발주 수정 - 발주하기 탭으로 이동하면서 해당 발주 정보 전달
  const orderToEdit = registeredOrders.find(o => o.id === job.id)
  if (orderToEdit) {
  // 수정할 발주 정보를 localStorage에 저장
  localStorage.setItem("editOrderData", JSON.stringify(orderToEdit))
  onNavigate?.("order")
  }
  }}
        onCancelOrder={(jobId) => {
          // 발주 취소
          const { cancelOrder } = useOrderStore.getState()
          cancelOrder(jobId)
        }}
      />

      {/* Matching Popup */}
      {showMatchingPopup && matchingJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowMatchingPopup(false)} />
          <div className="relative w-full max-w-md animate-scale-in">
            <div className="bg-card rounded-2xl overflow-hidden shadow-xl">
              <div className="p-6 text-center">
                <h3 className="text-xl font-bold text-foreground mb-2">매칭 승인</h3>
                <p className="text-muted-foreground mb-2">
                  <span className="text-primary font-bold text-lg">
                    {((matchingJob.feeAmount || matchingJob.fee || 30000)).toLocaleString()}P
                  </span>{" "}
                  포인트를 지급하고
                  <br />
                  매칭을 승인하시겠습니까?
                </p>
                <p className="text-sm text-muted-foreground mb-4">
                  (내 보유 포인트: <span className="font-semibold text-foreground">{userCashPoints.toLocaleString()}P</span>)
                </p>

                {/* Job summary card */}
                <div className="bg-muted/50 rounded-xl p-4 mb-6 text-left">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-primary font-semibold">{matchingJob.ordererName}</span>
                    <span className="text-xs text-muted-foreground">{matchingJob.postedAt}</span>
                  </div>
                  <p className="text-sm font-medium mb-1">
                    {matchingJob.workDate}({matchingJob.workDay}) {matchingJob.arrivalTime} {matchingJob.workDuration}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {matchingJob.tonnage} {matchingJob.length || matchingJob.workFloors} · {matchingJob.workContent}
                  </p>
                </div>
              </div>

              <div className="flex border-t border-border">
                <button
                  onClick={() => {
                    setShowMatchingPopup(false)
                    setMatchingJob(null)
                  }}
                  className="flex-1 py-4 text-center font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
                >
                  취소
                </button>
                <div className="w-px bg-border" />
                <button
                  onClick={confirmMatching}
                  className="flex-1 py-4 text-center font-semibold text-primary hover:bg-primary/5 transition-colors"
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Already Matched Popup */}
      {showAlreadyMatchedPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowAlreadyMatchedPopup(false)} />
          <div className="relative w-full max-w-md animate-scale-in">
            <div className="bg-card rounded-2xl overflow-hidden shadow-xl">
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-3xl">😢</span>
                </div>
                <h3 className="text-xl font-bold text-foreground mb-2">이미 매칭이 완료 되었습니다</h3>
                <p className="text-muted-foreground text-sm">다른 발주를 확인해 주세요.</p>
              </div>
              <div className="px-6 pb-6">
                <button
                  onClick={() => setShowAlreadyMatchedPopup(false)}
                  className="w-full py-4 rounded-xl bg-primary text-primary-foreground font-semibold text-base hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Points Lack Popup */}
      {showPointsLackPopup && matchingJob && (
        <div className="fixed inset-0 z-50 flex flex-col">
          {/* Blue header background */}
          <div className="bg-primary pt-12 pb-32 px-6">
            <h2 className="text-2xl font-bold text-primary-foreground leading-tight">
              포인트가 부족해요!
              <br />
              충전 후 매칭을 진행해 주세요.
            </h2>
          </div>

          {/* White card overlapping the blue area */}
          <div className="flex-1 bg-background -mt-20 rounded-t-3xl px-4 pt-6 pb-8 overflow-y-auto">
            <div className="bg-card rounded-xl p-4 card-shadow mb-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-primary font-semibold">{matchingJob.ordererName}</span>
                <span className="text-xs text-muted-foreground">{matchingJob.postedAt}</span>
              </div>
              <p className="text-base font-semibold mb-1">
                {matchingJob.relativeDays} {matchingJob.workDate}({matchingJob.workDay}) {matchingJob.arrivalTime}{" "}
                {matchingJob.workDuration}
              </p>
              <p className="text-sm mb-2">
                {matchingJob.tonnage} {matchingJob.workFloors || matchingJob.length} {matchingJob.workContent}
              </p>
              <p className="text-sm text-muted-foreground mb-2">{matchingJob.location}</p>
              <p className="text-base font-bold text-primary">{matchingJob.price?.toLocaleString()}만원</p>
              {matchingJob.notes && (
                <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border">{matchingJob.notes}</p>
              )}
            </div>

            {/* Required fee display */}
            <div className="flex items-center justify-between px-2 mb-2">
              <span className="text-muted-foreground">필요 수수료</span>
              <span className="font-bold text-destructive">{(matchingJob.feeAmount || matchingJob.fee || 30000).toLocaleString()}P</span>
            </div>

            {/* Current points display */}
            <div className="flex items-center justify-between px-2 mb-6">
              <span className="text-muted-foreground">현재 보유 포인트</span>
              <span className="font-bold text-foreground">{userCashPoints.toLocaleString()}P</span>
            </div>

            {/* Charge button */}
            <button
              onClick={handleCashCharge}
              className="w-full py-4 rounded-xl bg-primary text-primary-foreground font-semibold text-base hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
            >
              포인트 충전하기
              <ChevronDown className="w-5 h-5 -rotate-90" />
            </button>

            {/* Close button */}
            <button
              onClick={() => setShowPointsLackPopup(false)}
              className="w-full py-3 mt-3 text-center text-muted-foreground font-medium"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {/* 수주 취소 요청 팝업 */}
      {showCancelRequestPopup && cancelRequestOrderId && (() => {
        // 해당 주문의 작업일 완료 상태 확인
        const cancelOrder = myOrders.find(o => o.id === cancelRequestOrderId)
        const workDays = cancelOrder?.workDays || []
        const totalDays = workDays.length
        const completedDays = workDays.filter(wd => wd.status === "completed").length
        const remainingDays = totalDays - completedDays
        const hasPartialCompletion = completedDays > 0 && remainingDays > 0
        
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40" />
            <div className="relative w-full max-w-md animate-scale-in">
              <div className="bg-card rounded-2xl overflow-hidden shadow-xl">
                <div className="p-6 text-center">
                  <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">수주 취소 요청</h3>
                  <p className="text-muted-foreground text-sm mb-2">
                    수주자가 수주 취소 요청을 하였습니다.
                  </p>
                  
                  {hasPartialCompletion ? (
                    <>
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 my-3">
                        <p className="text-sm text-amber-700">
                          총 {totalDays}일 중 <span className="font-bold">{completedDays}일 완료</span>, <span className="font-bold">{remainingDays}일 미완료</span>
                        </p>
                      </div>
                      <p className="text-muted-foreground text-sm">
                        재발주 시 미완료된 {remainingDays}일차만 재등록됩니다.
                      </p>
                    </>
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      요청을 수락하고 재발주 하시겠습니까?
                    </p>
                  )}
                  <p className="text-xs text-destructive mt-2">(1분 경과 후 자동 거절)</p>
                </div>
                <div className="flex flex-col gap-2 px-6 pb-6">
                  <Button
                    className="w-full h-12 rounded-xl font-semibold"
                    onClick={() => {
                      ordererResponse(cancelRequestOrderId, "auto_reorder")
                      setShowCancelRequestPopup(false)
                      setCancelRequestOrderId(null)
                    }}
                  >
                    {hasPartialCompletion ? `예 (${remainingDays}일 재발주)` : "예 (자동 재발주)"}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full h-12 rounded-xl font-semibold bg-transparent"
                    onClick={() => {
                      ordererResponse(cancelRequestOrderId, "approve")
                      setShowCancelRequestPopup(false)
                      setCancelRequestOrderId(null)
                    }}
                  >
                    예 (재발주 안함)
                  </Button>
                  <Button
                    variant="ghost"
                    className="w-full h-10 rounded-xl text-muted-foreground"
                    onClick={() => {
                      ordererResponse(cancelRequestOrderId, "reject")
                      setShowCancelRequestPopup(false)
                      setCancelRequestOrderId(null)
                    }}
                  >
                    아니오 (거절)
                  </Button>
                </div>
              </div>
            </div>
          </div>
)
  })()}
  
  {/* 매칭 완료 알림 팝업 */}
  {showMatchingCompletedPopup && matchingCompletedNotif && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative w-full max-w-md animate-scale-in">
        <div className="bg-card rounded-2xl overflow-hidden shadow-xl">
          <div className="p-6 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold mb-2">매칭 완료</h3>
            <p className="text-muted-foreground mb-4">{matchingCompletedNotif.message}</p>
            {matchingCompletedNotif.details && (
              <div className="bg-muted/50 rounded-xl p-4 text-left mb-4">
                {matchingCompletedNotif.details.split('\n').map((line: string, idx: number) => {
                  const isFee = line.startsWith('작업완료 시 수수료:')
                  return (
                    <p key={idx} className={`text-sm ${isFee ? 'mt-2 pt-2 border-t border-border font-semibold text-primary' : ''}`}>
                      {isFee ? (
                        <span className="flex items-center justify-between">
                          <span>작업완료 시 수수료</span>
                          <span className="text-base">{line.replace('작업완료 시 수수료: ', '')}</span>
                        </span>
                      ) : line}
                    </p>
                  )
                })}
              </div>
            )}
          </div>
          <div className="border-t border-border">
            <button
              className="w-full py-4 text-center font-medium text-primary hover:bg-muted/50 transition-colors"
              onClick={() => {
                markNotificationRead(matchingCompletedNotif.id)
                setShowMatchingCompletedPopup(false)
                setMatchingCompletedNotif(null)
              }}
            >
              확인
            </button>
          </div>
        </div>
      </div>
    </div>
  )}
  
  {/* 작업 수정 알림 팝업 */}
  {showWorkEditedPopup && workEditedNotif && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative w-full max-w-md animate-scale-in">
        <div className="bg-card rounded-2xl overflow-hidden shadow-xl">
          <div className="p-6 text-center">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold mb-2">작업내용 수정</h3>
            <p className="text-muted-foreground mb-4">{workEditedNotif.message}</p>
            {workEditedNotif.details && (
              <div className="bg-amber-50 rounded-xl p-4 text-left mb-4">
                {workEditedNotif.details.split('\n').map((line: string, idx: number) => (
                  <p key={idx} className="text-sm">{line}</p>
                ))}
              </div>
            )}
          </div>
          <div className="border-t border-border">
            <button
              className="w-full py-4 text-center font-medium text-primary hover:bg-muted/50 transition-colors"
              onClick={() => {
                markNotificationRead(workEditedNotif.id)
                setShowWorkEditedPopup(false)
                setWorkEditedNotif(null)
              }}
            >
              확인
            </button>
          </div>
        </div>
      </div>
    </div>
  )}
  
  {/* 지정발주 알림 팝업 */}
  {showDesignatedOrderPopup && designatedOrderData && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative w-full max-w-md animate-scale-in">
        <div className="bg-card rounded-2xl overflow-hidden shadow-xl">
          <div className="p-6 text-center">
            <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-foreground mb-2">지정발주 도착</h3>
            <p className="text-muted-foreground text-sm mb-4">
              발주자가 회원님을 지정하여 발주하였습니다.
            </p>
            
            {/* 발주 정보 요약 */}
            <div className="bg-muted/50 rounded-xl p-4 text-left mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">장비</span>
                <span className="text-sm font-medium">
                  {designatedOrderData.equipmentType === "sky" ? "스카이" : "사다리"} {designatedOrderData.tonnage || designatedOrderData.equipmentSubType}
                </span>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">작업일시</span>
                <span className="text-sm font-medium">{designatedOrderData.workDate} {designatedOrderData.arrivalTime}</span>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">작업내용</span>
                <span className="text-sm font-medium">{designatedOrderData.workContent || designatedOrderData.workDuration || "-"}</span>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">주소</span>
                <span className="text-sm font-medium truncate max-w-[180px]">{designatedOrderData.address || designatedOrderData.location || "-"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">금액</span>
                <span className="text-sm font-bold text-primary">{(designatedOrderData.amount || designatedOrderData.price || 0).toLocaleString()}만원</span>
              </div>
            </div>
            
            <p className="text-xs text-destructive">(1분 경과 후 자동 전체발주)</p>
          </div>
          <div className="flex flex-col gap-2 px-6 pb-6">
            <Button
              className="w-full h-12 rounded-xl font-semibold bg-yellow-500 hover:bg-yellow-600 text-white"
              onClick={() => {
                // 수락 - 매칭 처리
                if (designatedOrderData.notifId) {
                  markNotificationRead(designatedOrderData.notifId)
                }
                // 매칭 완료 처리 및 내작업 목록에 추가
                if (designatedOrderData.id) {
                  const { approveMatching } = useOrderStore.getState()
                  approveMatching(designatedOrderData.id)
                }
                setShowDesignatedOrderPopup(false)
                setDesignatedOrderData(null)
              }}
            >
              예 (수락)
            </Button>
            <Button
              variant="outline"
              className="w-full h-12 rounded-xl font-semibold bg-transparent"
              onClick={() => {
                // 거절 후 전체발주로 전환
                if (designatedOrderData.notifId) {
                  markNotificationRead(designatedOrderData.notifId)
                }
                // 지정발주 해제하고 전체발주로 전환
                if (designatedOrderData.id) {
                  const { updateOrder } = useOrderStore.getState()
                  updateOrder(designatedOrderData.id, {
                    isDesignated: false,
                    orderType: "normal",
                    designatedTo: undefined,
                    designatedUser: undefined,
                  })
                }
                setShowDesignatedOrderPopup(false)
                setDesignatedOrderData(null)
              }}
            >
              아니오 (전체발주로 전환)
            </Button>
            <Button
              variant="ghost"
              className="w-full h-10 rounded-xl text-muted-foreground"
              onClick={() => {
                // 거절 - 재발주 안함 (발주 만료 처리)
                if (designatedOrderData.notifId) {
                  markNotificationRead(designatedOrderData.notifId)
                }
                // 발주 만료 처리
                if (designatedOrderData.id) {
                  const { updateOrder } = useOrderStore.getState()
                  updateOrder(designatedOrderData.id, {
                    matchingStatus: "expired",
                  })
                }
                setShowDesignatedOrderPopup(false)
                setDesignatedOrderData(null)
              }}
            >
              거절 (재발주 안함)
            </Button>
          </div>
        </div>
      </div>
    </div>
  )}
  
  {/* 직접취소 알림 팝업 (발주자에게 - 재발주 선택) */}
      {showDirectCancelPopup && directCancelNotif && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative w-full max-w-md animate-scale-in">
            <div className="bg-card rounded-2xl overflow-hidden shadow-xl">
              <div className="p-5">
                <p className="text-sm text-muted-foreground mb-1">알림(발주자에게 알림)</p>
                <p className="font-bold leading-relaxed">
                  수주자가 수수료를 포기하고 수주를 취소하였습니다.
                </p>
                <p className="font-bold">재발주 하시겠습니까?</p>
                <p className="text-sm text-muted-foreground mt-2">
                  (장비GO에게 보관되었던 수수료 발주자에게 지급)
                </p>
              </div>
              <div className="flex border-t border-border">
                <button
                  className="flex-1 py-4 text-center font-medium text-muted-foreground hover:bg-muted transition-colors"
                  onClick={() => {
                    markNotificationRead(directCancelNotif.id)
                    setShowDirectCancelPopup(false)
                    setDirectCancelNotif(null)
                  }}
                >
                  종료
                </button>
                <button
                  className="flex-1 py-4 text-center font-medium text-primary hover:bg-primary/5 transition-colors border-l border-border"
                  onClick={() => {
                    // 재발주 처리
                    if (directCancelNotif?.orderData) {
                      const orderData = directCancelNotif.orderData
registerOrder({
  orderNumber: String(Date.now()).slice(-5),
  ordererName: orderData.ordererName || user?.name || "나",
  ordererId: user?.id || "guest",
                        equipmentType: orderData.equipmentType || "sky",
                        equipmentSubType: orderData.equipmentSubType,
                        postedAt: new Date().toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }),
                        workDate: orderData.workDays?.[0]?.date || orderData.workDate || "",
                        workDay: new Date().toLocaleDateString("ko-KR", { weekday: "short" }),
                        relativeDays: "오늘",
                        arrivalTime: orderData.arrivalTime || "",
                        workDuration: orderData.workDuration || "",
                        tonnage: orderData.tonnage || "",
                        length: orderData.length,
                        workFloors: orderData.workFloors,
                        workContent: orderData.workDays?.[0]?.workContent || orderData.workContent || "",
                        location: orderData.siteAddress || orderData.location || "",
                        district: (orderData.siteAddress || orderData.location || "").split(" ")[0] || "",
                        price: orderData.price || 0,
                        priceTier: orderData.priceTier || "standard",
                        paymentType: orderData.paymentType || "직수",
                        contactPhone: orderData.sitePhone || orderData.contactPhone || "",
                        notes: orderData.notes || "",
                        equipmentOptions: orderData.equipmentOptions || [],
                        dispatchType: orderData.dispatchType || "advance",
                        distanceFromGarage: orderData.distanceFromGarage || 0,
                        isMyEquipment: true,
                        matchingStatus: "pending",
                        hasEnoughPoints: true,
                        feeAmount: orderData.fee || 30000,
                        orderType: orderData.orderType || "normal",
                        groupId: orderData.groupId,
                        groupName: orderData.groupName,
                      } as any)
                    }
                    markNotificationRead(directCancelNotif.id)
                    setShowDirectCancelPopup(false)
                    setDirectCancelNotif(null)
                  }}
                >
                  재발주
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 현장도착/작업사진 알림 팝업 (발주자에게) */}
      {showArrivalPopup && arrivalNotif && (() => {
        // 주문 정보 가져오기
        const relatedOrder = myOrders.find(o => o.id === arrivalNotif.orderId)
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40" />
            <div className="relative w-full max-w-md animate-scale-in">
              <div className="bg-card rounded-2xl overflow-hidden shadow-xl">
                <div className="p-5">
                  <p className="text-sm text-muted-foreground mb-1">알림(발주자에게 알림)</p>
                  <p className="font-bold leading-relaxed mb-3">
                    {arrivalNotif.type === "work_complete" 
                      ? "수주자가 작업완료를 하였습니다."
                      : arrivalNotif.type === "work_photo" 
                        ? "수주자가 작업사진을 등록하였습니다." 
                        : "수주자가 현장에 도착하였습니다."}
                  </p>
                  
                  {/* 작업내용 정보 */}
                  {relatedOrder && (
                    <div className="bg-muted/50 rounded-lg p-3 mb-3 text-sm">
                      <div className="flex justify-between mb-1">
                        <span className="text-muted-foreground">작업일</span>
                        <span className="font-medium">{relatedOrder.workDate} ({relatedOrder.workDay}) {relatedOrder.arrivalTime}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">현장</span>
                        <span className="font-medium truncate ml-2">{relatedOrder.location}</span>
                      </div>
                    </div>
                  )}
                  
                  <p className="text-sm text-muted-foreground mb-3">
                    {arrivalNotif.type === "work_complete" ? "완료시간" : arrivalNotif.type === "work_photo" ? "등록시간" : "도착시간"}: {arrivalNotif.arrivalTime || arrivalNotif.timestamp}
                  </p>
                  
                  {/* 사진 섬네일 */}
                  {arrivalNotif.photos && arrivalNotif.photos.length > 0 && (
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {arrivalNotif.type === "work_complete" ? "작업완료 사진" : arrivalNotif.type === "work_photo" ? "작업사진" : "현장도착 사진"} ({arrivalNotif.photos.length}장) - 터치하면 크게 보기
                      </p>
                      <div className="flex gap-2 flex-wrap">
                        {arrivalNotif.photos.map((photo: string, idx: number) => (
                          <img
                            key={idx}
                            src={photo || "/placeholder.svg"}
                            alt={`${arrivalNotif.type === "work_complete" ? "작업완료" : arrivalNotif.type === "work_photo" ? "작업사진" : "현장도착"} ${idx + 1}`}
                            className="w-16 h-16 object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity border border-border"
                            onClick={() => {
                              setEnlargedPhotoList(arrivalNotif.photos)
                              setEnlargedPhotoIndex(idx)
                              setEnlargedPhoto(photo)
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex border-t border-border">
                  <button
                    className="flex-1 py-4 text-center font-medium text-primary hover:bg-primary/5 transition-colors"
                    onClick={() => {
                      markNotificationRead(arrivalNotif.id)
                      setShowArrivalPopup(false)
                      setArrivalNotif(null)
                    }}
                  >
                    확인
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })()}
      
      {/* 사진 확대 보기 모달 */}
      {enlargedPhoto && (
        <div 
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90"
          onClick={() => setEnlargedPhoto(null)}
        >
          <button
            className="absolute top-4 right-4 w-10 h-10 bg-white/20 rounded-full flex items-center justify-center text-white hover:bg-white/30 transition-colors"
            onClick={() => setEnlargedPhoto(null)}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          
          {/* 이전/다음 버튼 */}
          {enlargedPhotoList.length > 1 && (
            <>
              <button
                className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/20 rounded-full flex items-center justify-center text-white hover:bg-white/30 transition-colors"
                onClick={(e) => {
                  e.stopPropagation()
                  const newIndex = (enlargedPhotoIndex - 1 + enlargedPhotoList.length) % enlargedPhotoList.length
                  setEnlargedPhotoIndex(newIndex)
                  setEnlargedPhoto(enlargedPhotoList[newIndex])
                }}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/20 rounded-full flex items-center justify-center text-white hover:bg-white/30 transition-colors"
                onClick={(e) => {
                  e.stopPropagation()
                  const newIndex = (enlargedPhotoIndex + 1) % enlargedPhotoList.length
                  setEnlargedPhotoIndex(newIndex)
                  setEnlargedPhoto(enlargedPhotoList[newIndex])
                }}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </>
          )}
          
          {/* 사진 */}
          <img
            src={enlargedPhoto || "/placeholder.svg"}
            alt="확대 사진"
            className="max-w-[90vw] max-h-[80vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
          
          {/* 사진 인덱스 표시 */}
          {enlargedPhotoList.length > 1 && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 px-4 py-2 bg-black/50 rounded-full text-white text-sm">
              {enlargedPhotoIndex + 1} / {enlargedPhotoList.length}
            </div>
          )}
        </div>
      )}
      
      {/* 전자작업확인서 서명 요청 알림 팝업 (발주자에게) */}
      {showSignatureRequestPopup && signatureRequestNotif && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative w-full max-w-md animate-scale-in">
            <div className="bg-card rounded-2xl overflow-hidden shadow-xl">
              <div className="p-6">
                <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-center mb-2">전자작업확인서 서명 요청</h3>
                <p className="text-muted-foreground text-center mb-4">
                  {signatureRequestNotif.message}
                </p>
                
                {signatureRequestNotif.workConfirmationData && (
                  <div className="bg-muted/50 rounded-xl p-4 mb-4 text-sm space-y-1">
                    <p>작업일: {signatureRequestNotif.workConfirmationData.workDayDate}</p>
                    <p>작업시간: {signatureRequestNotif.workConfirmationData.workTime}</p>
                    <p>작업금액: {((signatureRequestNotif.workConfirmationData.totalPrice || 0) / 10000).toLocaleString()}만원</p>
                    <p>결재처: {signatureRequestNotif.workConfirmationData.payerInfo?.companyName}</p>
                  </div>
                )}
                
                <div className="flex gap-3">
                  <button
                    className="flex-1 py-3 rounded-xl border border-border bg-transparent hover:bg-muted transition-colors font-medium"
                    onClick={() => {
                      markNotificationRead(signatureRequestNotif.id)
                      setShowSignatureRequestPopup(false)
                      setSignatureRequestNotif(null)
                    }}
                  >
                    나중에
                  </button>
                  <button
                    className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white transition-colors font-medium"
                    onClick={() => {
                      setShowSignatureRequestPopup(false)
                      setShowSignaturePage(true)
                      setRemoteSignatureData(null)
                    }}
                  >
                    서명하기
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* 전자작업확인서 서명 페이지 (발주자가 서명) */}
      {showSignaturePage && signatureRequestNotif && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-background">
          {/* 헤더 */}
          <div className="flex items-center justify-between p-4 border-b">
            <h2 className="text-lg font-bold">작업확인서 서명하기</h2>
            <button
              onClick={() => {
                setShowSignaturePage(false)
                setSignatureRequestNotif(null)
                setRemoteSignatureData(null)
              }}
              className="p-2 hover:bg-muted rounded-lg"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4">
            {signatureRequestNotif.workConfirmationData && (
              <>
                {/* 작업내용 */}
                <div className="mb-6">
                  <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">작업내용</h3>
                  <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
                    <p>작업일시: {signatureRequestNotif.workConfirmationData.workDayDate}</p>
                    <p>작업일정: {signatureRequestNotif.workConfirmationData.workTime}</p>
                    <p>작업금액: {((signatureRequestNotif.workConfirmationData.totalPrice || 0) / 10000).toLocaleString()}만원</p>
                  </div>
                </div>
                
                {/* 결재처 정보 - 발주자가 입력 */}
                <div className="mb-6">
                  <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">결재처 정보</h3>
                  <div className="space-y-3">
                    <input
                      type="text"
                      placeholder="업체명(이름)"
                      value={remotePayerInfo.companyName}
                      onChange={(e) => setRemotePayerInfo({ ...remotePayerInfo, companyName: e.target.value })}
                      className="w-full h-12 px-4 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <input
                      type="tel"
                      placeholder="전화번호"
                      value={remotePayerInfo.phone}
                      onChange={(e) => setRemotePayerInfo({ ...remotePayerInfo, phone: e.target.value })}
                      className="w-full h-12 px-4 rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
                
                {/* 서명 영역 */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold border-l-4 border-primary pl-2">서명</h3>
                    <button 
                      onClick={() => {
                        const canvas = signatureCanvasRef.current
                        if (!canvas) return
                        const ctx = canvas.getContext('2d')
                        if (!ctx) return
                        const rect = canvas.getBoundingClientRect()
                        ctx.fillStyle = '#ffffff'
                        ctx.fillRect(0, 0, rect.width, rect.height)
                        setRemoteSignatureData(null)
                      }}
                      className="text-sm text-muted-foreground hover:text-foreground"
                    >
                      지우기
                    </button>
                  </div>
                  <div className="relative border-2 border-dashed border-border rounded-xl overflow-hidden bg-white">
                    <canvas
                      ref={signatureCanvasRef}
                      className="w-full h-40 touch-none"
                      onMouseDown={(e) => {
                        const canvas = signatureCanvasRef.current
                        if (!canvas) return
                        const ctx = canvas.getContext('2d')
                        if (!ctx) return
                        setIsDrawingSignature(true)
                        const rect = canvas.getBoundingClientRect()
                        ctx.beginPath()
                        ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top)
                      }}
                      onMouseMove={(e) => {
                        if (!isDrawingSignature) return
                        const canvas = signatureCanvasRef.current
                        if (!canvas) return
                        const ctx = canvas.getContext('2d')
                        if (!ctx) return
                        const rect = canvas.getBoundingClientRect()
                        ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top)
                        ctx.stroke()
                      }}
                      onMouseUp={() => {
                        setIsDrawingSignature(false)
                        const canvas = signatureCanvasRef.current
                        if (canvas) setRemoteSignatureData(canvas.toDataURL('image/png'))
                      }}
                      onMouseLeave={() => {
                        if (isDrawingSignature) {
                          setIsDrawingSignature(false)
                          const canvas = signatureCanvasRef.current
                          if (canvas) setRemoteSignatureData(canvas.toDataURL('image/png'))
                        }
                      }}
                      onTouchStart={(e) => {
                        const canvas = signatureCanvasRef.current
                        if (!canvas) return
                        const ctx = canvas.getContext('2d')
                        if (!ctx) return
                        setIsDrawingSignature(true)
                        const rect = canvas.getBoundingClientRect()
                        const touch = e.touches[0]
                        ctx.beginPath()
                        ctx.moveTo(touch.clientX - rect.left, touch.clientY - rect.top)
                      }}
                      onTouchMove={(e) => {
                        if (!isDrawingSignature) return
                        const canvas = signatureCanvasRef.current
                        if (!canvas) return
                        const ctx = canvas.getContext('2d')
                        if (!ctx) return
                        const rect = canvas.getBoundingClientRect()
                        const touch = e.touches[0]
                        ctx.lineTo(touch.clientX - rect.left, touch.clientY - rect.top)
                        ctx.stroke()
                      }}
                      onTouchEnd={() => {
                        setIsDrawingSignature(false)
                        const canvas = signatureCanvasRef.current
                        if (canvas) setRemoteSignatureData(canvas.toDataURL('image/png'))
                      }}
                    />
                    {!remoteSignatureData && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <p className="text-muted-foreground">여기에 서명해 주세요</p>
                      </div>
                    )}
                  </div>
                </div>
                
                <p className="text-center text-sm text-muted-foreground mb-4">
                  위와 같이 작업하였음을 확인함.
                </p>
              </>
            )}
          </div>
          
          {/* 하단 버튼 */}
          <div className="flex gap-3 p-4 border-t">
            <button
              className="flex-1 py-4 rounded-xl border border-border bg-transparent hover:bg-muted transition-colors font-medium"
              onClick={() => {
                setShowSignaturePage(false)
                setSignatureRequestNotif(null)
                setRemoteSignatureData(null)
                setRemotePayerInfo({ companyName: "", phone: "" })
              }}
            >
              취소
            </button>
            <button
              className="flex-1 py-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white transition-colors font-medium"
              onClick={() => {
                if (!remotePayerInfo.companyName) {
                  alert("업체명(이름)을 입력해주세요.")
                  return
                }
                if (!remoteSignatureData) {
                  alert("서명을 해주세요.")
                  return
                }
                
                // 수주자에게 서명 완료 알림 전송 - NotificationService 사용
                const wcData = signatureRequestNotif.workConfirmationData
                const contractorId = wcData?.contractorId || signatureRequestNotif.senderId || "contractor-default"
                const currentUser = useAuthStore.getState().user
                const orderId = signatureRequestNotif.orderId
                const workDayId = wcData?.workDayId || ""
                
                const confirmationData = {
                  workDayId,
                  dayIndex: wcData?.dayIndex || 1,
                  totalPrice: wcData?.totalPrice || 0,
                  payerInfo: {
                    companyName: remotePayerInfo.companyName,
                    phone: remotePayerInfo.phone,
                  },
                  workDayDate: wcData?.workDayDate || "",
                  workTime: wcData?.workTime || "하루",
                  unitPrice: wcData?.unitPrice || 0,
                  nightExtension: wcData?.nightExtension || 0,
                  signatureImage: remoteSignatureData,
                  contractorId,
                }
                
                NotificationService.sendConfirmationSigned(
                  contractorId,
                  {
                    id: currentUser?.id || "orderer-001",
                    name: currentUser?.name || "발주자",
                  },
                  orderId,
                  wcData?.dayIndex || 1,
                  wcData?.totalPrice || 0,
                  confirmationData
                )
                
                // Store의 workDay도 직접 업데이트
                const { updateWorkDayConfirmation } = useOrderStore.getState()
                updateWorkDayConfirmation(orderId, workDayId, {
                  signatureImage: remoteSignatureData,
                  payerInfo: {
                    companyName: remotePayerInfo.companyName,
                    phone: remotePayerInfo.phone,
                  },
                  signedAt: new Date().toISOString(),
                })
                
                // 원본 알림 읽음 처리
                markNotificationRead(signatureRequestNotif.id)
                removeNotification(signatureRequestNotif.id)
                
                alert("서명이 완료되어 수주자에게 전송되었습니다.")
                setShowSignaturePage(false)
                setSignatureRequestNotif(null)
                setRemoteSignatureData(null)
                setRemotePayerInfo({ companyName: "", phone: "" })
              }}
            >
              전송하기
            </button>
          </div>
        </div>
      )}

      {/* 로그인 화면 팝업 */}
      {showLoginScreen && (
        <div className="fixed inset-0 z-50">
          <LoginScreen
            onClose={() => setShowLoginScreen(false)}
            onLoginSuccess={() => setShowLoginScreen(false)}
          />
        </div>
      )}
      </div>
    </>
  )
}
