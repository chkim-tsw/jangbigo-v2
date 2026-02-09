"use client"

import { useRef } from "react"

import React from "react"

import { useState, useEffect } from "react"
import { ChevronLeft, X, Copy, Phone, Plus, FileText, History, Bell, Trash2, Calendar, ChevronRight, Camera, ImagePlus, Download, Check } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { useAuthStore } from "@/lib/auth-store"
import { useMyOrders, useNotifications, useOrderActions } from "@/hooks/use-orders"
import { useCashBalance, useCashActions } from "@/hooks/use-cash"
import { useSkyPrices, useLadderPrices, calculatePrice, calculateFee } from "@/hooks/use-prices"
import { LoginScreen } from "@/components/auth/login-screen"
import { NotificationList, NotificationBell, mockNotifications } from "@/components/notifications/notification-list"
import { ladderFloorData } from "@/lib/data/ladder-spec"
import { apiPost } from "@/lib/api/client"

// Extended Notification type for schedule-tab (adds runtime fields not in base Notification type)
type ExtNotification = {
  id: string
  userId: string
  type: string
  title: string
  message: string
  isRead: boolean
  orderId: string | null
  groupId: string | null
  createdAt: string
  workConfirmationData?: {
    workDayId: string
    signatureImage: string
    payerInfo: { companyName: string; phone: string }
    dayIndex: number
  }
  actions?: Array<{ action: string; label: string }>
  timestamp?: string
}

// FeePolicy constants (local replacement for old store)
const FeePolicy = {
  BASE_RATE: 0.1,
  LADDER_TYPE_FEE: {
    onsite: 5000,
    moving: 10000,
  },
}

// Stub: addActivityLog (now server-side; fire-and-forget POST)
function addActivityLog(_orderId: string, _data: Record<string, unknown>) {
  // no-op: activity logging is handled server-side via API routes
}

// Stub: NotificationService (now server-side; fire-and-forget POSTs)
const NotificationService = {
  sendWorkEdited: (..._args: unknown[]) => {},
  sendWorkComplete: (..._args: unknown[]) => {},
  sendArrivalPhoto: (..._args: unknown[]) => {},
  sendWorkPhoto: (..._args: unknown[]) => {},
  sendConfirmationRequest: (..._args: unknown[]) => {},
  sendConfirmationSigned: (..._args: unknown[]) => {},
}

// Local sync version of calculateScheduleAddFee (old store was async/DB-based; local uses constant rate)
function calculateScheduleAddFee(
  unitPrice: number,
  nightExtension: number = 0,
  equipmentInfo?: { type: "sky" | "ladder"; subType?: string }
): number {
  const totalAmountWon = (unitPrice + nightExtension) * 10000
  const baseFee = Math.round(totalAmountWon * FeePolicy.BASE_RATE)
  let typeFee = 0
  if (equipmentInfo?.type === "ladder") {
    const sub = equipmentInfo.subType || "moving"
    typeFee = sub === "onSite" || sub === "현장"
      ? FeePolicy.LADDER_TYPE_FEE.onsite
      : FeePolicy.LADDER_TYPE_FEE.moving
  }
  return baseFee + typeFee
}

// Local sync version of calculateRefund
function calculateRefund(params: {
  cancelType: string
  totalFee: number
}): { contractorRefund: number; ordererRefund: number; platformFee: number; description: string } {
  const { cancelType, totalFee } = params
  if (cancelType === "schedule_delete") {
    return { contractorRefund: totalFee, ordererRefund: 0, platformFee: 0, description: "전액 환불" }
  }
  if (cancelType === "direct_cancel") {
    return { contractorRefund: 0, ordererRefund: totalFee, platformFee: 0, description: "수주자 수수료 몰수" }
  }
  return { contractorRefund: totalFee, ordererRefund: 0, platformFee: 0, description: "전액 환불" }
}

// Local helper: calculate ladder moving price from ladderPrices data
function calculateLadderMovingPriceLocal(
  ladderPrices: Array<{ floorMin: number; floorMax: number; moving1Ton: number; moving2_5Ton: number; moving5Ton: number; [key: string]: unknown }>,
  floor: number,
  tonnage: string,
  isLoadAndUnload: boolean = false
): number | null {
  const row = ladderPrices.find(r => floor >= r.floorMin && floor <= r.floorMax)
  if (!row) return null
  const normalized = tonnage.replace(/짐$/, "")
  const tonMap: Record<string, string> = {
    "1톤": "moving1Ton",
    "2.5톤": "moving2_5Ton",
    "5톤": "moving5Ton",
    "6톤": "moving5Ton",
    "7.5톤": "moving5Ton",
    "10톤": "moving5Ton",
    "12.5톤": "moving5Ton",
    "15톤": "moving5Ton",
    "17.5톤": "moving5Ton",
    "20톤": "moving5Ton",
  }
  const col = tonMap[normalized]
  if (!col) return null
  const price = (row as Record<string, unknown>)[col] as number
  return isLoadAndUnload ? price * 2 : price
}

// Local type definitions (previously from order-store)
interface MyOrder {
  id: string
  orderNumber?: string
  equipmentType: string
  equipmentSubType?: string
  tonnage?: string
  length?: string
  workFloors?: string
  workDuration?: string
  workContent?: string
  location: string
  district?: string
  price: number
  priceTier?: string
  paymentType?: string
  paymentDate?: string
  notes?: string
  tags?: string[]
  equipmentOptions?: string[]
  status: string
  matchingStatus?: string
  orderType?: string
  groupName?: string
  isDesignated?: boolean
  designatedTo?: string
  designatedUser?: string
  feeAmount?: number
  sitePhone?: string
  contactPhone?: string
  postedAt?: string
  workDate?: string
  workDay?: string
  relativeDays?: string
  arrivalTime?: string
  dispatchType?: string
  distanceFromGarage?: number
  isMyEquipment?: boolean
  hasEnoughPoints?: boolean
  assignedTo?: string
  ordererId?: string
  ladderWorkType?: string
  workDays?: any[]
  workConfirmation?: any
  [key: string]: any
}

// fileToCompressedBase64 helper (previously from image-utils)
async function fileToCompressedBase64(file: File, maxWidth: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement("canvas")
        const ratio = Math.min(maxWidth / img.width, 1)
        canvas.width = img.width * ratio
        canvas.height = img.height * ratio
        const ctx = canvas.getContext("2d")
        if (!ctx) { reject(new Error("Canvas context unavailable")); return }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL("image/jpeg", quality))
      }
      img.onerror = reject
      img.src = e.target?.result as string
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

type FilterType = "all" | "inProgress" | "completed"
type DetailTab = "content" | "record"

interface ScheduleTabProps {
  onDetailViewChange?: (isDetailView: boolean) => void
  onNavigateToCharge?: () => void  // 충전 화면으로 이동
  }
  
  export function ScheduleTab({ onDetailViewChange, onNavigateToCharge }: ScheduleTabProps) {
  const { orders: myOrders, mutate: mutateMyOrders } = useMyOrders()
  const { notifications, mutate: mutateNotifications } = useNotifications()
  const { updateOrder, cancelRequest, respondToCancel, completeOrder, addWorkDay: apiAddWorkDay, updateWorkDay: apiUpdateWorkDay, deleteWorkDay: apiDeleteWorkDay, saveConfirmation, savePhotos: apiSavePhotos, markAllNotificationsRead, markNotificationRead } = useOrderActions()
  const { isLoggedIn, user: currentUser } = useAuthStore()
  const isAdmin = currentUser?.role === "admin" || currentUser?.role === "subadmin"
  const { balance: cashBalance } = useCashBalance()
  const { withdraw: withdrawCash, requestDeposit } = useCashActions()
  const { skyPrices } = useSkyPrices()
  const { ladderPrices } = useLadderPrices()
  const userCashPoints = cashBalance.availableCash

  // Local price lookup helpers (replaces old store methods)
  const findPriceEntry = (tonnage: string, length: string): { prices: { fullDay: number; halfDay: number; extraHour: number; basic: number; hour5: number } } | null => {
    const entry = skyPrices.find(p => {
      const matchesTon = p.equipment.includes(tonnage)
      const matchesLen = length ? p.lengths?.some((l: number) => String(l) + "M" === length || String(l) === length.replace(/M$/i, "")) : true
      return matchesTon && matchesLen
    })
    if (!entry) return null
    return {
      prices: {
        fullDay: entry.fullDay ?? 0,
        halfDay: entry.halfDay ?? 0,
        extraHour: entry.extraHour ?? 0,
        basic: entry.basic ?? 0,
        hour5: entry.hour5 ?? 0,
      }
    }
  }

  const findLadderPriceEntry = (floorLabel: string): {
    onSite: { basic: number; halfDay: number; fullDay: number; extraHour: number };
    moving: { ton1: number; ton5: number; ton6: number; ton7_5: number; ton10: number; ton12_5: number; ton15: number; ton17_5: number; ton20: number }
  } | null => {
    const floorNum = parseInt((floorLabel || "").replace(/[^0-9]/g, ""), 10)
    if (isNaN(floorNum)) return null
    const row = ladderPrices.find(r => floorNum >= r.floorMin && floorNum <= r.floorMax)
    if (!row) return null
    return {
      onSite: {
        basic: row.onsiteHour1 ?? 0,
        halfDay: row.onsiteHour4 ?? 0,
        fullDay: row.onsiteHour8 ?? 0,
        extraHour: row.onsiteExtraHour ?? 0,
      },
      moving: {
        ton1: row.moving1Ton ?? 0,
        ton5: row.moving5Ton ?? 0,
        ton6: row.moving5Ton ?? 0,
        ton7_5: row.moving5Ton ?? 0,
        ton10: row.moving5Ton ?? 0,
        ton12_5: row.moving5Ton ?? 0,
        ton15: row.moving5Ton ?? 0,
        ton17_5: row.moving5Ton ?? 0,
        ton20: row.moving5Ton ?? 0,
      }
    }
  }

  // Wrapper for calculateLadderMovingPrice using local ladderPrices
  const calculateLadderMovingPrice = (floor: number, tonnage: string, isDouble: boolean = false): number | null => {
    return calculateLadderMovingPriceLocal(ladderPrices as any, floor, tonnage, isDouble)
  }

  // Placeholder stubs for store methods that are now API-based
  // savedPhotos is managed server-side; local state used for display
  const [savedPhotos, setSavedPhotos] = useState<Record<string, Record<string, { arrival?: string[]; work?: string[]; complete?: string[] }>>>({})
  const safePhotos = savedPhotos || {}
  
  // 캐시포인트 부족 팝업 상태
  const [showCashLackForSchedule, setShowCashLackForSchedule] = useState(false)
  const [requiredFeeForSchedule, setRequiredFeeForSchedule] = useState(0)
  
  // 작업 수정 시 수수료 변동 확인 팝업 상태
  const [showFeeConfirmPopup, setShowFeeConfirmPopup] = useState<
    null | { type: "increase" | "decrease" | "insufficient"; originalFee: number; newFee: number; diff: number }
  >(null)
  // 수정 완료 안내 팝업
  const [showFeeResultPopup, setShowFeeResultPopup] = useState<
    null | { type: "deducted" | "refunded"; amount: number }
  >(null)
  
  // savedPhotos가 undefined인 경우 빈 객체로 대체 (using safePhotos defined above)
  
  // 야간 연장 시간당 금액 계산
  const calculateNightExtensionPrice = (hours: number): number => {
    if (!selectedOrder) return 0
    
    const equipmentType = selectedOrder.equipmentType
    
    if (equipmentType === "sky") {
      // 스카이: 단가표에서 추가1시간 금액 가져오기
      const tonnage = selectedOrder.tonnage || "3.5톤"
      const length = selectedOrder.length || "25M"
      const priceEntry = findPriceEntry(tonnage, length)
      if (priceEntry) {
        return priceEntry.prices.extraHour * hours
      }
      return 10 * hours // 기본값 10만원/시간
    } else if (equipmentType === "ladder") {
      // 사다리
      const workType = selectedOrder.ladderWorkType || "onSite"
      if (workType === "onSite") {
        // 현장: 단가표에서 추가1시간 금액 가져오기
        const floor = selectedOrder.workFloors || "5층"
        const ladderEntry = findLadderPriceEntry(floor)
        if (ladderEntry) {
          return ladderEntry.onSite.extraHour * hours
        }
        return 8 * hours // 기본값 8만원/시간
      } else {
        // 이삿짐: 시간당 단가표 없음 -> 직접 입력
        return nightExtensionCustomAmount
      }
    }
    return 10 * hours // 기본값
  }
  
// 장비 유형별 야간 연장 방식 확인
  const getNightExtensionType = (): "hourly" | "custom" => {
  if (!selectedOrder) return "hourly"
  if (selectedOrder.equipmentType === "ladder" && selectedOrder.ladderWorkType === "moving") {
  return "custom" // 이삿짐은 직접 입력
  }
  return "hourly"
  }
  
// 연장 금액 계산 (단가표 기반)
  const calculateExtensionPrice = (type: "day" | "half" | "hour", halfType?: "morning" | "afternoon", hours?: number): number => {
    if (!selectedOrder) return 0
    
    const equipmentType = selectedOrder.equipmentType
    
    if (equipmentType === "sky") {
      // 스카이 단가표에서 찾기
      const skyEntry = findPriceEntry(selectedOrder.tonnage || "5톤", selectedOrder.length || "45M")
      if (!skyEntry) return 0
      
      if (type === "day") {
        return skyEntry.prices.fullDay // 하루 (만원)
      } else if (type === "half") {
        return skyEntry.prices.halfDay // 반나절 (만원)
      } else if (type === "hour" && hours) {
        return skyEntry.prices.extraHour * hours // 시간당 추가금액 x 시간
      }
    } else if (equipmentType === "ladder") {
      const subType = selectedOrder.equipmentSubType || selectedOrder.ladderWorkType
      // 사다리 단가표에서 찾기
      const ladderEntry = findLadderPriceEntry(selectedOrder.workFloors || "10~11층")
      
      if (!ladderEntry) return 0
      
      if (subType === "이삿짐" || subType === "moving") {
        // 이삿짐은 톤수별 기본 가격
        const tonnage = selectedOrder.tonnage || "5톤"
        let basePrice = ladderEntry.moving.ton5 // 기본 5톤
        
        if (tonnage.includes("1톤")) basePrice = ladderEntry.moving.ton1
        else if (tonnage.includes("20톤")) basePrice = ladderEntry.moving.ton20
        else if (tonnage.includes("17.5톤")) basePrice = ladderEntry.moving.ton17_5
        else if (tonnage.includes("15톤")) basePrice = ladderEntry.moving.ton15
        else if (tonnage.includes("12.5톤")) basePrice = ladderEntry.moving.ton12_5
        else if (tonnage.includes("10톤")) basePrice = ladderEntry.moving.ton10
        else if (tonnage.includes("7.5톤")) basePrice = ladderEntry.moving.ton7_5
        else if (tonnage.includes("6톤")) basePrice = ladderEntry.moving.ton6
        else if (tonnage.includes("5톤")) basePrice = ladderEntry.moving.ton5
        
        if (type === "day") {
          return basePrice
        } else if (type === "half") {
          return Math.round(basePrice * 0.6) // 반나절 60%
        } else if (type === "hour" && hours) {
          return Math.round(basePrice * 0.15 * hours) // 시간당 15%
        }
      } else {
        // 현장 단가
        if (type === "day") {
          return ladderEntry.onSite.fullDay // 하루 (만원)
        } else if (type === "half") {
          return ladderEntry.onSite.halfDay // 반나절 (만원)
        } else if (type === "hour" && hours) {
          return ladderEntry.onSite.extraHour * hours // 시간당 추가금액 x 시간
        }
      }
    }
    
    return 0
  }
  
  // 연장 선택 후 금액 계산 및 팝업 표시
  const handleExtensionSelect = (type: "day" | "half" | "hour", halfType?: "morning" | "afternoon", hours?: number) => {
    setExtensionType(type)
    if (halfType) setExtensionHalfType(halfType)
    if (hours) setExtensionHours(hours)
    
    const price = calculateExtensionPrice(type, halfType, hours)
    setCalculatedExtensionPrice(price)
    setShowExtensionPricePopup(true)
  }
  
  // 연장 금액 확정
  const confirmExtensionPrice = () => {
    setEditWorkDay({ ...editWorkDay, nightExtension: calculatedExtensionPrice })
    setShowExtensionPricePopup(false)
    setShowExtensionSelector(false)
    // 상태 초기화
    setExtensionType(null)
    setExtensionHalfType(null)
    setExtensionHours(0)
  }
  
  // 작업 시간에 따른 금액 계산 (단가표 기반)
  const calculatePriceByWorkTime = (workTime: string): number => {
    if (!selectedOrder) return 60 // 기본값
    
    const equipmentType = selectedOrder.equipmentType
    
    if (equipmentType === "sky") {
      const skyEntry = findPriceEntry(selectedOrder.tonnage || "5톤", selectedOrder.length || "45M")
      if (!skyEntry) return 60
      
      if (workTime === "하루") {
        return skyEntry.prices.fullDay
      } else if (workTime === "반나절") {
        return skyEntry.prices.halfDay
      } else {
        const hours = parseInt(workTime)
        if (!isNaN(hours) && hours >= 1 && hours <= 5) {
          // 시간제: 반나절 기본 + 4시간 초과분만 추가시간 금액 적용
          if (hours <= 4) {
            return skyEntry.prices.halfDay
          } else {
            return skyEntry.prices.halfDay + (skyEntry.prices.extraHour * (hours - 4))
          }
        }
      }
    } else if (equipmentType === "ladder") {
      const subType = selectedOrder.equipmentSubType || selectedOrder.ladderWorkType
      const ladderEntry = findLadderPriceEntry(selectedOrder.workFloors || "10~11층")
      
      if (!ladderEntry) return 60
      
      if (subType === "이삿짐" || subType === "moving") {
        // 이삿짐은 톤수별 기본 가격
        const tonnage = selectedOrder.tonnage || "5톤"
        let basePrice = ladderEntry.moving.ton5
        
        if (tonnage.includes("1톤")) basePrice = ladderEntry.moving.ton1
        else if (tonnage.includes("20톤")) basePrice = ladderEntry.moving.ton20
        else if (tonnage.includes("17.5톤")) basePrice = ladderEntry.moving.ton17_5
        else if (tonnage.includes("15톤")) basePrice = ladderEntry.moving.ton15
        else if (tonnage.includes("12.5톤")) basePrice = ladderEntry.moving.ton12_5
        else if (tonnage.includes("10톤")) basePrice = ladderEntry.moving.ton10
        else if (tonnage.includes("7.5톤")) basePrice = ladderEntry.moving.ton7_5
        else if (tonnage.includes("6톤")) basePrice = ladderEntry.moving.ton6
        else if (tonnage.includes("5톤")) basePrice = ladderEntry.moving.ton5
        
        if (workTime === "하루") {
          return basePrice
        } else if (workTime === "반나절") {
          return Math.round(basePrice * 0.6)
        } else {
          const hours = parseInt(workTime)
          if (!isNaN(hours) && hours >= 1 && hours <= 5) {
            return Math.round(basePrice * 0.15 * hours)
          }
        }
      } else {
        // 현장 단가: 수정 모달에서 층수 변경 시 editWorkDay.floor 우선 사용
        const onSiteFloorRef = editWorkDay.floor || selectedOrder.workFloors || "10~11층"
        const onSiteLadderEntry = findLadderPriceEntry(onSiteFloorRef) || ladderEntry
        // 현장 단가: 반나절(4시간)/하루(8시간) 패키지 기준
        if (workTime === "하루") {
          return onSiteLadderEntry.onSite.fullDay
        } else if (workTime.includes("반나절")) {
          return onSiteLadderEntry.onSite.halfDay
        } else {
          const hours = parseInt(workTime)
          if (!isNaN(hours) && hours >= 1) {
            if (hours <= 1) {
              return onSiteLadderEntry.onSite.basic
            } else if (hours <= 3) {
              return onSiteLadderEntry.onSite.basic + (onSiteLadderEntry.onSite.extraHour * (hours - 1))
            } else if (hours === 4) {
              return onSiteLadderEntry.onSite.halfDay
            } else if (hours <= 7) {
              return onSiteLadderEntry.onSite.halfDay + (onSiteLadderEntry.onSite.extraHour * (hours - 4))
            } else if (hours === 8) {
              return onSiteLadderEntry.onSite.fullDay
            } else {
              return onSiteLadderEntry.onSite.fullDay + (onSiteLadderEntry.onSite.extraHour * (hours - 8))
            }
          }
        }
      }
    }
    
    return 60 // 기본값
  }
  
  // 작업 시간 변경 핸들러 (금액 자동 계산)
  const handleWorkTimeChange = (time: string) => {
    const newPrice = calculatePriceByWorkTime(time)
    setEditWorkDay({ ...editWorkDay, workTime: time, unitPrice: newPrice })
  }
  
  // 신규 작업 추가 시 작업 시간 변경 핸들러
  const handleNewWorkTimeChange = (time: string) => {
    const newPrice = calculatePriceByWorkTime(time)
    setNewWorkDay({ ...newWorkDay, workTime: time, unitPrice: newPrice })
  }
  
  // 서명 캔버스 초기화
  const initSignatureCanvas = () => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    // 캔버스 크기 설정
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * 2
    canvas.height = rect.height * 2
    ctx.scale(2, 2)
    
    // 배경 흰색
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, rect.width, rect.height)
    
    // 선 스타일
    ctx.strokeStyle = '#000000'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
  }
  
  // 서명 캔버스 지우기
  const clearSignatureCanvas = () => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    const rect = canvas.getBoundingClientRect()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, rect.width, rect.height)
    setSignatureData(null)
  }
  
  // 터치/마우스 좌표 얻기
  const getCanvasCoordinates = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    
    const rect = canvas.getBoundingClientRect()
    
    if ('touches' in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      }
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      }
    }
  }
  
  // 그리기 시작
  const startDrawing = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    setIsDrawing(true)
    const { x, y } = getCanvasCoordinates(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }
  
  // 그리기 중
  const draw = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isDrawing) return
    const canvas = signatureCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    const { x, y } = getCanvasCoordinates(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  
  // 그리기 종료
  const stopDrawing = () => {
    if (!isDrawing) return
    setIsDrawing(false)
    
    // 서명 데이터 저장
    const canvas = signatureCanvasRef.current
    if (canvas) {
      setSignatureData(canvas.toDataURL('image/png'))
    }
  }
  
  // 전자작업확인서 저장 (직접서명)
  const saveWorkConfirmation = (workDayId: string) => {
    if (!signatureData) {
      alert("서명을 해주세요.")
      return
    }
    // 결재처 정보는 선택 사항이므로 검증하지 않음
    
    const confirmation = {
      signatureImage: signatureData,
      payerInfo: { ...payerInfo },
      signedAt: new Date().toISOString()
    }
    
    // Store에 저장 (persist)
    if (selectedOrder) {
      saveConfirmation(selectedOrder.id, workDayId, confirmation)
    }
    
    // localWorkDays도 업데이트
    setLocalWorkDays(prev => prev.map(wd => 
      wd.id === workDayId 
        ? { ...wd, workConfirmation: confirmation }
        : wd
    ))
    
    alert("전자작업확인서가 저장되었습니다.")
    setShowDirectSignature(null)
    setSignatureData(null)
    setPayerInfo({ companyName: "", phone: "" })
  }
  const [activeFilter, setActiveFilter] = useState<FilterType>("all")
  const [selectedOrder, setSelectedOrder] = useState<MyOrder | null>(null)
  const [detailTab, setDetailTab] = useState<DetailTab>("content")
  
  // 상세보기 상태 변경 시 부모에게 알림
  useEffect(() => {
    onDetailViewChange?.(!!selectedOrder)
  }, [selectedOrder, onDetailViewChange])
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState<"request" | "direct" | null>(null)
  const [showDirectCancelComplete, setShowDirectCancelComplete] = useState(false)
  const [showRequestCancelComplete, setShowRequestCancelComplete] = useState(false)
  const [activeNotification, setActiveNotification] = useState<ExtNotification | null>(null)
  const [showNotifications, setShowNotifications] = useState(false)
  
  
  // 작업 일정 관리 상태
  const [showAddWorkDay, setShowAddWorkDay] = useState(false)
  const [showEditWorkDay, setShowEditWorkDay] = useState<string | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null)
  const [showCompleteConfirm, setShowCompleteConfirm] = useState<string | null>(null)
  const [showRefundAlert, setShowRefundAlert] = useState<{ amount: number; dayNumber: number } | null>(null)
  
  // 작업시간 옵션
  const workTimeOptions = ["1시간", "2시간", "3시간", "4시간", "5시간", "하루"]
  // 사다리 현장용 작업시간 옵션 (1~3시간, 반나절, 하루, ...)
  const onSiteTimeOptions = ["1시간", "2시간", "3시간", "반나절", "하루"]
  const onSiteExtraHours = ["5시간", "6시간", "7시간", "8시간", "9시간", "10시간", "11시간", "12시간"]
  const [showExtraHoursPopup, setShowExtraHoursPopup] = useState<"edit" | "new" | null>(null)
  
  const [newWorkDay, setNewWorkDay] = useState({
    date: new Date().toISOString().split('T')[0],
    workTime: "하루",
    unitPrice: 60,
    nightExtension: 0,
    floor: "",         // 사다리 이삿짐용 층수
    tonnage: "",       // 사다리 이삿짐용 물량톤수
    workType: "하차" as "상차" | "하차" | "상·하차",  // 사다리 이삿짐 작업내용
  })
  
  const [editWorkDay, setEditWorkDay] = useState({
    id: "",
    date: "",
    workTime: "하루",
    unitPrice: 60,
    nightExtension: 0,
    floor: "",         // 사다리 이삿짐용 층수 (예: "5층")
    tonnage: "",       // 사다리 이삿짐용 물량톤수 (예: "5톤짐")
    workType: "하차" as "상차" | "하차" | "상·하차",  // 사다리 이삿짐 작업내용
  })
  // 수정 모달 열 때의 원본 사다리 이삿짐 값 (변동 내역 비교용)
  const [editOriginalLadder, setEditOriginalLadder] = useState({
    floor: "",
    tonnage: "",
    workType: "하차" as "상차" | "하차" | "상·하차",
    workTime: "",     // 사다리 현장용 원본 작업시간
  })
  
  // 작업완료 사진 업로드 상태
  const [arrivalPhotos, setArrivalPhotos] = useState<string[]>([]) // 현장도착 사진
  const [workPhotos, setWorkPhotos] = useState<string[]>([]) // 작업사진 (필수)
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null) // 사진 미리보기
  const [showArrivalModal, setShowArrivalModal] = useState<string | null>(null) // 현장도착 사진 모달
  const [arrivalPhotosTemp, setArrivalPhotosTemp] = useState<string[]>([]) // 현장도착 사진 임시 저장
  const [showWorkPhotoModal, setShowWorkPhotoModal] = useState<string | null>(null) // 작업사진 모달
  const [workPhotosTemp, setWorkPhotosTemp] = useState<string[]>([]) // 작업사진 임시 저장
  const [showNightExtensionModal, setShowNightExtensionModal] = useState(false) // 야간 연장 선택 모달
  const [nightExtensionHours, setNightExtensionHours] = useState(0) // 야간 연장 시간
  const [nightExtensionCustomAmount, setNightExtensionCustomAmount] = useState(0) // 이삿짐용 직접 입력 금액
  
  // 연장 선택 모달 상태
  const [showExtensionSelector, setShowExtensionSelector] = useState(false)
  const [extensionType, setExtensionType] = useState<"day" | "half" | "hour" | null>(null) // 일 / 반나절 / 시간
  const [extensionHalfType, setExtensionHalfType] = useState<"morning" | "afternoon" | null>(null) // 오전 / 오후
  const [extensionHours, setExtensionHours] = useState<number>(0) // 1~4시간
  const [showExtensionPricePopup, setShowExtensionPricePopup] = useState(false) // 금액 확인 팝업
  const [calculatedExtensionPrice, setCalculatedExtensionPrice] = useState(0) // 계산된 연장 금액
  
  // 사다리 이삿짐 여부 판별
  const isLadderMoving = selectedOrder?.equipmentType === "ladder" && 
    (selectedOrder?.equipmentSubType === "moving" || selectedOrder?.equipmentSubType === "이삿짐" || 
     selectedOrder?.ladderWorkType === "moving" || selectedOrder?.ladderWorkType === "이삿짐")
  // 사다리 현장 여부 판별
  const isLadderOnSite = selectedOrder?.equipmentType === "ladder" && !isLadderMoving
  
  // 전자작업확인서 상태
  const [showWorkConfirmRequest, setShowWorkConfirmRequest] = useState<string | null>(null) // 요청 선택 팝업 (workDayId)
  const [showDirectSignature, setShowDirectSignature] = useState<string | null>(null) // 직접서명 팝업
  const [showRemoteSignature, setShowRemoteSignature] = useState<string | null>(null) // 원격서명 팝업
  const [remoteSignatureTarget, setRemoteSignatureTarget] = useState<"orderer" | "phone">("orderer") // 서명 요청 대상
  const [remoteSignaturePhone, setRemoteSignaturePhone] = useState("") // 직접입력 전화번호
  const [remoteSignatureSent, setRemoteSignatureSent] = useState(false) // 서명 요청 전송 여부
  const [signatureData, setSignatureData] = useState<string | null>(null) // 서명 데이터 (base64)
  const [payerInfo, setPayerInfo] = useState({ companyName: "", phone: "" }) // 결재처 정보
  const [showSavedConfirmation, setShowSavedConfirmation] = useState<string | null>(null) // 저장된 확인서 보기
  
  // PDF 다운로드 함수
  const downloadWorkConfirmationPDF = (workDay: any, order: any, dayIndex: number) => {
    const totalPrice = ((workDay.unitPrice || 60) + (workDay.nightExtension || 0)) * 10000
    const confirmation = workDay.workConfirmation
    if (!confirmation) return
    
    // HTML 문서 생성
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>전자작업확인서 - ${dayIndex}일차</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Malgun Gothic', sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; }
          h1 { text-align: center; font-size: 24px; margin-bottom: 30px; border-bottom: 2px solid #000; padding-bottom: 10px; }
          .section { margin-bottom: 25px; }
          .section-title { font-size: 16px; font-weight: bold; margin-bottom: 10px; padding-left: 10px; border-left: 4px solid #3b82f6; }
          .info-box { background: #f8f9fa; border-radius: 8px; padding: 15px; }
          .info-row { display: flex; margin-bottom: 8px; }
          .info-label { width: 100px; color: #666; }
          .info-value { flex: 1; }
          .signature-box { border: 1px solid #ddd; border-radius: 8px; padding: 10px; text-align: center; background: #fff; }
          .signature-image { max-width: 100%; max-height: 150px; }
          .confirm-text { text-align: center; margin: 20px 0; font-size: 14px; color: #666; }
          .sign-date { text-align: center; font-size: 12px; color: #999; }
          @media print { body { padding: 20px; } }
        </style>
      </head>
      <body>
        <h1>전자작업확인서 (${dayIndex}일차)</h1>
        
        <div class="section">
          <div class="section-title">작업내용</div>
          <div class="info-box">
            <div class="info-row"><span class="info-label">장비정보</span><span class="info-value">${order.equipmentType === "sky" ? "스카이" : "사다리"}/${order.tonnage || ""}${order.length ? `/${order.length}` : ""}</span></div>
            <div class="info-row"><span class="info-label">작업일시</span><span class="info-value">${workDay.date} ${order.arrivalTime || "08:00"}</span></div>
            <div class="info-row"><span class="info-label">현장주소</span><span class="info-value">${order.location || order.address || order.siteAddress || ""}</span></div>
            <div class="info-row"><span class="info-label">작업일정</span><span class="info-value">${order.workDuration || workDay.workTime || "하루"}</span></div>
            <div class="info-row"><span class="info-label">작업내용</span><span class="info-value">${order.workContent || workDay.workContent || ""}</span></div>
            <div class="info-row"><span class="info-label">작업금액</span><span class="info-value">${totalPrice.toLocaleString()}원</span></div>
            ${order.paymentType ? `<div class="info-row"><span class="info-label">결제방법</span><span class="info-value">${order.paymentType}</span></div>` : ""}
          </div>
        </div>
        
        <div class="section">
          <div class="section-title">기사 정보</div>
          <div class="info-box">
            <div class="info-row"><span class="info-label">작업기사</span><span class="info-value">${order.assignedTo || "-"}</span></div>          </div>
        </div>
        
        <div class="section">
          <div class="section-title">결재처 정보</div>
          <div class="info-box">
            <div class="info-row"><span class="info-label">업체명(이름)</span><span class="info-value">${confirmation.payerInfo?.companyName || "-"}</span></div>
            <div class="info-row"><span class="info-label">전화번호</span><span class="info-value">${confirmation.payerInfo?.phone || "-"}</span></div>
          </div>
        </div>
        
        <div class="section">
          <div class="section-title">서명</div>
          <div class="signature-box">
            <img src="${confirmation.signatureImage}" alt="서명" class="signature-image" />
          </div>
        </div>
        
        <p class="confirm-text">위와 같이 작업하였음을 확인함.</p>
        <p class="sign-date">서명일시: ${new Date(confirmation.signedAt).toLocaleString('ko-KR')}</p>
      </body>
      </html>
    `
    
    // 새 창에서 열고 인쇄 다이얼로그 표시 (PDF 저장 가능)
    const printWindow = window.open('', '_blank')
    if (printWindow) {
      printWindow.document.write(htmlContent)
      printWindow.document.close()
      printWindow.focus()
      setTimeout(() => {
        printWindow.print()
      }, 250)
    }
  }
 const [showSignatureCompletePopup, setShowSignatureCompletePopup] = useState<{
  dayIndex: number
  workDayId: string
  orderId: string
  } | null>(null) // 원격서명 완료 알림 팝업
  const signatureCanvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  
  interface WorkDayItem {
    id: string
    dayNumber: number
    date: string
    workTime: string
    unitPrice: number
    nightExtension: number
    points: number
    isCompleted: boolean
    workRecord: string
    workContent?: string
    // 전자작업확인서 관련
    workConfirmation?: {
      signatureImage: string // base64 서명 이미지
      payerInfo: { companyName: string; phone: string }
      signedAt: string
    }
  }
  
  const [localWorkDays, setLocalWorkDays] = useState<WorkDayItem[]>([])

  // 수주 시간순(최신순)으로 정렬
  const sortedOrders = [...myOrders].sort((a, b) => {
    const aAny = a as any
    const bAny = b as any
    const timeA = aAny.acceptedAt ? new Date(aAny.acceptedAt).getTime() : 0
    const timeB = bAny.acceptedAt ? new Date(bAny.acceptedAt).getTime() : 0
    return timeB - timeA // 최신순
  })
  
  const inProgressOrders = sortedOrders.filter((o) => o.status === "working")
  const completedOrders = sortedOrders.filter((o) => o.status === "completed" || o.status === "partial_cancelled")

  // 발주자용 알림 타입은 내작업(수주자)에서 제외
  const ordererOnlyTypes = ["cancel_request", "orderer_cancel_request"]
  const filteredNotifications = notifications.filter((n) => !ordererOnlyTypes.includes(n.type))
  const unreadNotifications = filteredNotifications.filter((n) => !n.isRead)
  const [showGlobalNotifications, setShowGlobalNotifications] = useState(false)
  const globalUnreadCount = mockNotifications.filter(n => !n.read).length

  // 달력 팝업 상태
  const [showAddCalendar, setShowAddCalendar] = useState(false)
  const [showEditCalendar, setShowEditCalendar] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState(new Date())
  
  // 전체 작업 완료 상태
  const [isAllCompleted, setIsAllCompleted] = useState(false)
  const [showCompletionMessage, setShowCompletionMessage] = useState(false)

  // 알림 자동 표시는 홈 화면에서만 처리하고, 내작업에서는 종 아이콘 클릭으로만 확인

  // 서명 캔버스 초기화 (팝업 열릴 때)
  useEffect(() => {
    if (showDirectSignature || showRemoteSignature) {
      // 약간의 딜레이 후 캔버스 초기화 (DOM 렌더링 대기)
      const timer = setTimeout(() => {
        initSignatureCanvas()
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [showDirectSignature, showRemoteSignature])
  
  // 발주자가 서명한 전자작업확인서 수신 처리
  useEffect(() => {
    const extNotifs = notifications as unknown as ExtNotification[]
    // wcData가 없는 오래된 work_confirmation_signed 알림은 정리
    const staleNotifs = extNotifs.filter(
      n => n.type === "work_confirmation_signed" && !n.isRead && !n.workConfirmationData
    )
    for (const stale of staleNotifs) {
      markNotificationRead(stale.id)
    }

    // wcData가 있는 새 서명 완료 알림만 찾기
    const signedNotification = extNotifs.find(
      n => n.type === "work_confirmation_signed" && !n.isRead && !!n.workConfirmationData
    )

    if (signedNotification && signedNotification.workConfirmationData) {
      const { workDayId, signatureImage, payerInfo, dayIndex } = signedNotification.workConfirmationData
      const orderId = signedNotification.orderId

      const confirmation = {
        signatureImage: signatureImage || "",
        payerInfo: payerInfo || { companyName: "", phone: "" },
        signedAt: new Date().toISOString()
      }

      // Store에 직접 저장 (이렇게 하면 어느 화면에서든 반영됨)
      if (orderId) {
        saveConfirmation(orderId, workDayId, confirmation)
      }

      // 현재 선택된 주문이면 localWorkDays도 업데이트
      if (selectedOrder?.id === orderId) {
        setLocalWorkDays(prev => prev.map(wd =>
          wd.id === workDayId
            ? { ...wd, workConfirmation: confirmation }
            : wd
        ))
      }

      markNotificationRead(signedNotification.id)

      // 팝업으로 알림 표시 (orderId 포함)
      setShowSignatureCompletePopup({
        dayIndex: dayIndex || 1,
        workDayId: workDayId || "",
        orderId: orderId || "",
      })
    }
  }, [notifications, selectedOrder?.id, saveConfirmation, markNotificationRead])
  
  // selectedOrder 변경시 localWorkDays 초기화
  useEffect(() => {
    if (selectedOrder) {
      // 기존 workDays가 있으면 변환, 없으면 샘플 데이터 생성
      const existingDays = selectedOrder.workDays || []
      const convertedDays: WorkDayItem[] = existingDays.length > 0 
        ? existingDays.map((wd, idx) => ({
            id: wd.id || `wd-${selectedOrder.id}-${idx + 1}-${Date.now()}`,
            dayNumber: idx + 1,
            date: wd.date,
            workTime: wd.workTime || "하루",
            unitPrice: wd.unitPrice || 60,
            nightExtension: wd.nightExtension || 0,
            points: -4,
            isCompleted: wd.status === "completed", // 실제 상태 사용
            workRecord: wd.workRecord || "",
            workConfirmation: wd.workConfirmation, // store에서 전자작업확인서 데이터 불러오기
          }))
        : Array.from({ length: 5 }, (_, i) => {
            const baseDate = new Date()
            baseDate.setDate(baseDate.getDate() + i)
            const dayOfWeek = ["일", "월", "화", "수", "목", "금", "토"][baseDate.getDay()]
            return {
              id: `wd-${selectedOrder.id}-${i + 1}-${Date.now()}`,
              dayNumber: i + 1,
              date: `${String(baseDate.getMonth() + 1).padStart(2, '0')}/${String(baseDate.getDate()).padStart(2, '0')}(${dayOfWeek})`,
              workTime: "하루",
              unitPrice: 60,
              nightExtension: 0,
              points: -4,
              isCompleted: i < 2,
              workRecord: ""
            }
          })
      setLocalWorkDays(convertedDays)
      
      // 모든 작업이 완료되었는지 체크하여 isAllCompleted 초기화
      const allDone = convertedDays.length > 0 && convertedDays.every(d => d.isCompleted)
      setIsAllCompleted(allDone)
    }
  }, [selectedOrder?.id])

  // 오늘의 작업일 확인 (첫 번째 미완료 작업)
  const getCurrentWorkDay = () => {
    return localWorkDays.find(wd => !wd.isCompleted)
  }

  // Date 객체를 표시 형식으로 변환하는 헬퍼 함수
  const formatDisplayDate = (date: Date) => {
    const dayOfWeek = ["일", "월", "화", "수", "목", "금", "토"][date.getDay()]
    return `${date.getMonth() + 1}/${date.getDate()}(${dayOfWeek})`
  }
  
// 표시 형식 날짜를 Date 객체로 변환하는 헬퍼 함수
  const parseDisplayDate = (displayDate: string) => {
  // ISO 형식 (2026-02-01) 또는 표시 형식 (2/1(일)) 모두 처리
  const isoMatch = displayDate.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) {
    const year = parseInt(isoMatch[1])
    const month = parseInt(isoMatch[2]) - 1
    const day = parseInt(isoMatch[3])
    return new Date(year, month, day)
  }
  
  const displayMatch = displayDate.match(/(\d+)\/(\d+)/)
  if (displayMatch) {
    const month = parseInt(displayMatch[1]) - 1
    const day = parseInt(displayMatch[2])
    const year = new Date().getFullYear()
    return new Date(year, month, day)
  }
  return new Date()
  }

  // 작업 일정 추가 시 필요한 수수료 계산 (정책 모듈 사용)
  const getEquipmentInfo = (): { type: "sky" | "ladder"; subType?: string } | undefined => {
  if (!selectedOrder) return undefined
  if (selectedOrder.equipmentType === "ladder") {
    return { type: "ladder", subType: isLadderMoving ? "moving" : "onSite" }
  }
  if (selectedOrder.equipmentType === "sky") {
    return { type: "sky" }
  }
  return undefined
  }
  
  const calculateAdditionalFee = (unitPrice: number, nightExtension: number = 0): number => {
  return calculateScheduleAddFee(unitPrice, nightExtension, getEquipmentInfo())
  }
  
  // 작업 일정 추가 함수 (추가 위치 이후 날짜 자동 조정)
  const handleAddWorkDay = () => {
    if (!newWorkDay.date) return
    
// 캐시포인트 체크 - 수수료가 부족하면 추가 불가
  const additionalFee = calculateAdditionalFee(newWorkDay.unitPrice, newWorkDay.nightExtension)
  if (userCashPoints < additionalFee) {
  setRequiredFeeForSchedule(additionalFee)
  setShowCashLackForSchedule(true)
  return
  }
  
  // 수수료 차감 실행
  withdrawCash(additionalFee)
  
  const addedDate = new Date(newWorkDay.date)
    const formattedDate = formatDisplayDate(addedDate)
    
    const newDay: WorkDayItem = {
      id: `wd-${Date.now()}`,
      dayNumber: localWorkDays.length + 1,
      date: formattedDate,
      workTime: newWorkDay.workTime,
      unitPrice: newWorkDay.unitPrice,
      nightExtension: newWorkDay.nightExtension,
      points: -4,
      isCompleted: false,
      workRecord: ""
    }
    
    // 새 작업 추가
    const updatedWorkDays = [...localWorkDays, newDay]
    
    // 날짜 순서대로 정렬 후, 추가한 날짜 기준으로 이후 작업들 날짜 재조정
    const sortedWorkDays = updatedWorkDays.sort((a, b) => {
      const dateA = parseDisplayDate(a.date)
      const dateB = parseDisplayDate(b.date)
      return dateA.getTime() - dateB.getTime()
    })
    
    // 날짜가 겹치거나 순서가 맞지 않으면 조정
    const adjustedWorkDays = sortedWorkDays.map((wd, index) => {
      if (index === 0) {
        return { ...wd, dayNumber: 1 }
      }
      
      const prevDate = parseDisplayDate(sortedWorkDays[index - 1].date)
      const currentDate = parseDisplayDate(wd.date)
      
      // 이전 날짜와 같거나 이전이면 하루 뒤로 밀기
      if (currentDate.getTime() <= prevDate.getTime()) {
        const newDate = new Date(prevDate)
        newDate.setDate(newDate.getDate() + 1)
        return { ...wd, dayNumber: index + 1, date: formatDisplayDate(newDate) }
      }
      
      return { ...wd, dayNumber: index + 1 }
    })
    
setLocalWorkDays(adjustedWorkDays)
  setNewWorkDay({ date: new Date().toISOString().split('T')[0], workTime: "하루", unitPrice: 60, nightExtension: 0, floor: "", tonnage: "", workType: "하차" })
  setShowAddWorkDay(false)
  
  // Store에 workDays 저장 (persist via API)
  if (selectedOrder) {
    const storeWorkDays = adjustedWorkDays.map(wd => ({
      id: wd.id,
      dayNumber: wd.dayNumber,
      date: wd.date,
      workContent: wd.workRecord || "",
      workRecord: wd.workRecord || "",
      status: wd.isCompleted ? "completed" as const : "pending" as const,
      workTime: wd.workTime,
      unitPrice: wd.unitPrice,
      nightExtension: wd.nightExtension,
      workConfirmation: wd.workConfirmation, // 전자작업확인서 데이터 유지
    }))
    // Save each work day via API
    for (const wd of storeWorkDays) {
      apiUpdateWorkDay(selectedOrder.id, wd.id, wd).catch(() => {})
    }

    // 사다리 이삿짐: 층수/물량톤수/작업내용 발주 정보 업데이트
    if (isLadderMoving) {
      const floorLabel = newWorkDay.floor || selectedOrder.workFloors || ""
      const tonnageVal = newWorkDay.tonnage || selectedOrder.tonnage || ""
      const newOpts = [...(selectedOrder.equipmentOptions || [])]
      const workTypeIdx = newOpts.findIndex((o: string) => o === "상차" || o === "하차" || o === "상·하차")
      if (workTypeIdx !== -1) {
        newOpts[workTypeIdx] = newWorkDay.workType
      } else {
        newOpts.push(newWorkDay.workType)
      }
      const tonIdx = newOpts.findIndex((o: string) => o.includes("톤짐"))
      if (tonIdx !== -1) {
        newOpts[tonIdx] = tonnageVal
      }
      updateOrder(selectedOrder.id, {
        tonnage: tonnageVal,
        workFloors: floorLabel,
        equipmentOptions: newOpts,
      } as any).catch(() => {})
      mutateMyOrders()
      setSelectedOrder({
        ...selectedOrder,
        tonnage: tonnageVal,
        workFloors: floorLabel,
        equipmentOptions: newOpts,
      } as any)
    }

    // 사다리 현장: 층수 변경 시 발주 정보 업데이트
    if (isLadderOnSite && editWorkDay.floor) {
      updateOrder(selectedOrder.id, {
        workFloors: editWorkDay.floor,
      } as any).catch(() => {})
      mutateMyOrders()
      setSelectedOrder({
        ...selectedOrder,
        workFloors: editWorkDay.floor,
      } as any)
    }
  }
  
  // 활동 로그 기록
  if (selectedOrder) {
    addActivityLog(selectedOrder.id, {
      type: "work_add",
      message: `${adjustedWorkDays.length}일차 작업일정 추가`,
      dayNumber: adjustedWorkDays.length,
      details: `날짜: ${formattedDate}`,
    })
  }
  }

  // 작업 일정 수정 함수 (날짜 변경 시 다음 작업들도 자동으로 밀림)
  // 수수료 계산 헬퍼 (작업금액 + 야간연장 + 장비유형 기반)
  const calcWorkDayFee = (unitPrice: number, nightExtension: number): number => {
  return calculateScheduleAddFee(unitPrice, nightExtension, getEquipmentInfo())
  }
  
  // 수정 전 수수료 변동 확인
  const handleEditWorkDayPreCheck = () => {
    const originalWd = localWorkDays.find(wd => wd.id === editWorkDay.id)
    if (!originalWd) return
    
    const originalFee = calcWorkDayFee(originalWd.unitPrice, originalWd.nightExtension)
    const newFee = calcWorkDayFee(editWorkDay.unitPrice, editWorkDay.nightExtension)
    const diff = newFee - originalFee
    
    if (diff === 0) {
      // 수수료 변동 없음 -> 바로 수정
      handleEditWorkDay()
      return
    }
    
    if (diff > 0) {
      // 수수료 증가 -> 포인트 차감 필요
      const available = userCashPoints
      if (available < diff) {
        // 포인트 부족
        setShowFeeConfirmPopup({ type: "insufficient", originalFee, newFee, diff })
      } else {
        // 차감 확인
        setShowFeeConfirmPopup({ type: "increase", originalFee, newFee, diff })
      }
    } else {
      // 수수료 감소 -> 환불
      setShowFeeConfirmPopup({ type: "decrease", originalFee, newFee, diff: Math.abs(diff) })
    }
  }
  
  // 수수료 변동 확정 처리 (포인트 차감 또는 환불 후 수정 진행)
  const handleFeeConfirmAndEdit = () => {
    if (!showFeeConfirmPopup) return
    
    const { type, diff } = showFeeConfirmPopup
    
    if (type === "increase") {
      // 포인트 차감
      withdrawCash(diff).then(() => {
        setShowFeeConfirmPopup(null)
        handleEditWorkDay()
        setShowFeeResultPopup({ type: "deducted", amount: diff })
      }).catch(() => {})
    } else if (type === "decrease") {
      // 포인트 환불
      requestDeposit(diff, `작업 수정 수수료 환불 ${diff.toLocaleString()}원`).then(() => {
        setShowFeeConfirmPopup(null)
        handleEditWorkDay()
        setShowFeeResultPopup({ type: "refunded", amount: diff })
      }).catch(() => {})
    }
  }
  
  const handleEditWorkDay = () => {
    const editedIndex = localWorkDays.findIndex(wd => wd.id === editWorkDay.id)
    if (editedIndex === -1) return
    
    // editWorkDay.date는 "1/25(토)" 형식일 수 있으므로 파싱
    const newDate = parseDisplayDate(editWorkDay.date)
    
    const updatedWorkDays = localWorkDays.map((wd, index) => {
      if (wd.id === editWorkDay.id) {
        // 수정 대상 작업
        return {
          ...wd,
          date: formatDisplayDate(newDate),
          workTime: editWorkDay.workTime,
          unitPrice: editWorkDay.unitPrice,
          nightExtension: editWorkDay.nightExtension
        }
      } else if (index > editedIndex) {
        // 수정된 작업 이후의 작업들 - 하루씩 밀림
        const dayOffset = index - editedIndex
        const shiftedDate = new Date(newDate)
        shiftedDate.setDate(shiftedDate.getDate() + dayOffset)
        return {
          ...wd,
          date: formatDisplayDate(shiftedDate)
        }
      }
      return wd
    })
    
    setLocalWorkDays(updatedWorkDays)
    setShowEditWorkDay(null)
    
    // Store에 workDays 저장 (persist via API)
    if (selectedOrder) {
      const storeWorkDays = updatedWorkDays.map(wd => ({
        id: wd.id,
        dayNumber: wd.dayNumber,
        date: wd.date,
        workContent: wd.workRecord || "",
        workRecord: wd.workRecord || "",
        status: wd.isCompleted ? "completed" as const : "pending" as const,
        workTime: wd.workTime,
        unitPrice: wd.unitPrice,
        nightExtension: wd.nightExtension,
        workConfirmation: wd.workConfirmation, // 전자작업확인서 데이터 유지
      }))
      for (const wd of storeWorkDays) {
        apiUpdateWorkDay(selectedOrder.id, wd.id, wd).catch(() => {})
      }

      // 사다리 이삿짐: 층수/물량톤수/작업내용 변경 시 발주 정보도 업데이트
      if (isLadderMoving) {
        const floorLabel = editWorkDay.floor || selectedOrder.workFloors || ""
        const tonnageVal = editWorkDay.tonnage || selectedOrder.tonnage || ""
        const newOpts = [...(selectedOrder.equipmentOptions || [])]
        // equipmentOptions에서 기존 작업내용(상차/하차/상·하차) 교체
        const workTypeIdx = newOpts.findIndex((o: string) => o === "상차" || o === "하차" || o === "상·하차")
        if (workTypeIdx !== -1) {
          newOpts[workTypeIdx] = editWorkDay.workType
        } else {
          // 작업내용이 equipmentOptions에 없으면 추가
          newOpts.push(editWorkDay.workType)
        }
        // equipmentOptions에서 기존 물량톤수 교체
        const tonIdx = newOpts.findIndex((o: string) => o.includes("톤짐"))
        if (tonIdx !== -1) {
          newOpts[tonIdx] = tonnageVal
        }
        // Update via API
        updateOrder(selectedOrder.id, {
          tonnage: tonnageVal,
          workFloors: floorLabel,
          equipmentOptions: newOpts,
        } as any).catch(() => {})
        mutateMyOrders()
        // selectedOrder도 로컬에서 업데이트 (workDays 포함하여 useEffect 덮어쓰기 방지)
        setSelectedOrder({
          ...selectedOrder,
          tonnage: tonnageVal,
          workFloors: floorLabel,
          equipmentOptions: newOpts,
          workDays: storeWorkDays,
        } as any)
      }
    }
    
    // 활동 로그 기록
    const editedDay = localWorkDays.find(d => d.id === editWorkDay.id)
    if (selectedOrder && editedDay) {
      addActivityLog(selectedOrder.id, {
        type: "work_edit",
        message: `${editedDay.dayNumber}일차 작업일정 수정`,
        dayNumber: editedDay.dayNumber,
        details: `날짜: ${formatDisplayDate(newDate)}`,
      })
      
      // 발주자에게 작업 수정 알림 전송
      const ordererId = selectedOrder.ordererId || "orderer-default"
      const changes = `날짜: ${formatDisplayDate(newDate)}\n작업시간: ${editWorkDay.workTime}\n금액: ${editWorkDay.unitPrice}만원${editWorkDay.nightExtension > 0 ? `\n야간연장: ${editWorkDay.nightExtension}만원` : ""}`
      
      NotificationService.sendWorkEdited(
        ordererId,
        {
          id: currentUser?.id || "user-001",
          name: currentUser?.name || selectedOrder.assignedTo || "수주자",
        },
        selectedOrder.id,
        editedDay.dayNumber,
        changes
      )
    }
  }

  // 작업 완료 함수
  const handleCompleteWorkDay = (workDayId: string, editedData?: { workTime: string, unitPrice: number, nightExtension: number }) => {
    // 마지막 작업인지 확인
    const sortedDays = [...localWorkDays].sort((a, b) => {
      const dateA = parseDisplayDate(a.date)
      const dateB = parseDisplayDate(b.date)
      return dateA.getTime() - dateB.getTime()
    })
    const lastDay = sortedDays[sortedDays.length - 1]
    const isLastDay = lastDay?.id === workDayId
    
    const updatedWorkDays = localWorkDays.map(wd => {
      if (wd.id === workDayId) {
        return { 
          ...wd, 
          isCompleted: true,
          ...(editedData && {
            workTime: editedData.workTime,
            unitPrice: editedData.unitPrice,
            nightExtension: editedData.nightExtension
          })
        }
      }
      return wd
    })
    setLocalWorkDays(updatedWorkDays)
    setShowCompleteConfirm(null)
    
    // Store에 workDays 저장 (persist via API)
    if (selectedOrder) {
      const storeWorkDays = updatedWorkDays.map(wd => ({
        id: wd.id,
        dayNumber: wd.dayNumber,
        date: wd.date,
        workContent: wd.workRecord || "",
        workRecord: wd.workRecord || "",
        status: wd.isCompleted ? "completed" as const : "pending" as const,
        workTime: wd.workTime,
        unitPrice: wd.unitPrice,
        nightExtension: wd.nightExtension,
        workConfirmation: wd.workConfirmation, // 전자작업확인서 데이터 유지
      }))
      for (const wd of storeWorkDays) {
        apiUpdateWorkDay(selectedOrder.id, wd.id, wd).catch(() => {})
      }
    }

    // 활동 로그 기록 및 발주자 알림
    const completedDay = localWorkDays.find(d => d.id === workDayId)
    if (selectedOrder && completedDay) {
      const now = new Date()
      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
      const dateStr = `${now.getMonth() + 1}/${now.getDate()}`
      
      addActivityLog(selectedOrder.id, {
        type: "work_complete",
        message: `${completedDay.dayNumber}일차 작업완료`,
        dayNumber: completedDay.dayNumber,
        details: `완료시간: ${dateStr} ${timeStr}`,
      })
      
      // 발주자에게 작업완료 알림 (사진 포함)
      const ordererId = selectedOrder.ordererId || "orderer-default"
      const completePhotos = safePhotos[selectedOrder.id]?.[workDayId]?.complete || []
      
      NotificationService.sendWorkComplete(
        ordererId,
        {
          id: currentUser?.id || "user-001",
          name: currentUser?.name || selectedOrder.assignedTo || "수주자",
        },
        selectedOrder.id,
        completedDay.dayNumber,
        completePhotos,
        `${dateStr} ${timeStr}`
      )
    }
    
    // 마지막 작업 완료시 메시지 표시 및 상태 변경
    if (isLastDay && selectedOrder) {
      setShowCompletionMessage(true)
      setIsAllCompleted(true)
      // order 상태를 "completed"로 변경하여 종료 필터로 이동
      completeOrder(selectedOrder.id)
      // 2초 후 목록으로 이동
      setTimeout(() => {
        setShowCompletionMessage(false)
        setSelectedOrder(null)
        setActiveFilter("all")
      }, 2000)
    }
  }

// 작업 일정 삭제 함수
  const handleDeleteWorkDay = (workDayId: string) => {
  const deletedDay = localWorkDays.find(d => d.id === workDayId)
  const updatedWorkDays = localWorkDays
  .filter(wd => wd.id !== workDayId)
  .map((wd, index) => ({ ...wd, dayNumber: index + 1 }))
  setLocalWorkDays(updatedWorkDays)
  setShowDeleteConfirm(null)
  
  // 수수료 환불 (추가된 작업일정 삭제 시 정책에 따라 처리)
  if (deletedDay) {
    const totalFee = calculateAdditionalFee(deletedDay.unitPrice, deletedDay.nightExtension)
    const refundResult = calculateRefund({
      cancelType: "schedule_delete",
      totalFee,
    })
    
    // 정책에 따른 환불 처리
    requestDeposit(refundResult.contractorRefund, `작업일정 삭제 환불 (${deletedDay.dayNumber}일차)`).catch(() => {})
    
    // 환불 알림 팝업 표시
    setShowRefundAlert({
      amount: refundResult.contractorRefund,
      dayNumber: deletedDay.dayNumber
    })
  }
  
  // 활동 로그 기록
  if (selectedOrder && deletedDay) {
  addActivityLog(selectedOrder.id, {
  type: "work_delete",
  message: `${deletedDay.dayNumber}일차 작업일정 삭제`,
  dayNumber: deletedDay.dayNumber,
  details: `날짜: ${deletedDay.date}`,
  })
  }
  }
  
  // 수정 모달 열기
  const openEditModal = (workDay: WorkDayItem) => {
  // 사다리 이삿짐 작업내용(상차/하차/상·하차) 추출
  const opts = selectedOrder?.equipmentOptions || []
  const workTypeFromOpts = opts.find(o => o === "상차" || o === "하차" || o === "상·하차") as "상차" | "하차" | "상·하차" | undefined
  
  // 사다리 현장: ladderFloorData label과 매칭, 이삿짐: 숫자+층 형태
  const rawFloors = selectedOrder?.workFloors || ""
  const matchedFloorData = ladderFloorData.find(f => f.label === rawFloors)
  const initFloor = matchedFloorData ? matchedFloorData.label : (rawFloors.match(/(\d+)/)?.[1] ? (rawFloors.match(/(\d+)/)?.[1] + "층") : "")
  const initTonnage = selectedOrder?.tonnage || ""
  const initWorkType = workTypeFromOpts || "하차"
  setEditWorkDay({
  id: workDay.id,
  date: workDay.date,
  workTime: workDay.workTime,
  unitPrice: workDay.unitPrice,
  nightExtension: workDay.nightExtension,
  floor: initFloor,
  tonnage: initTonnage,
  workType: initWorkType,
  })
  setEditOriginalLadder({
  floor: initFloor,
  tonnage: initTonnage,
  workType: initWorkType,
  workTime: workDay.workTime,
  })
  setShowEditWorkDay(workDay.id)
  }
  
  // 작업사진 업로드 핸들러 (압축 적용)
  const handleWorkPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    
    const maxPhotos = 5
    const remainingSlots = maxPhotos - workPhotos.length
    const filesToProcess = Array.from(files).slice(0, remainingSlots)
    
    for (const file of filesToProcess) {
      try {
        const compressed = await fileToCompressedBase64(file, 800, 0.5)
        setWorkPhotos(prev => [...prev, compressed].slice(0, maxPhotos))
      } catch (error) {
        console.error("[v0] Error compressing work photo:", error)
      }
    }
    e.target.value = ""
  }
  
  // 현장도착 사진 업로드 핸들러 (압축 적용)
  const handleArrivalPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    
    const maxPhotos = 5
    const remainingSlots = maxPhotos - arrivalPhotosTemp.length
    const filesToProcess = Array.from(files).slice(0, remainingSlots)
    
    for (const file of filesToProcess) {
      try {
        const compressed = await fileToCompressedBase64(file, 800, 0.5)
        setArrivalPhotosTemp(prev => [...prev, compressed].slice(0, maxPhotos))
      } catch (error) {
        console.error("[v0] Error compressing arrival photo:", error)
      }
    }
    e.target.value = ""
  }
  
  // 작업사진 삭제 핸들러
  const handleDeleteWorkPhoto = (index: number) => {
    setWorkPhotos(prev => prev.filter((_, i) => i !== index))
  }
  
// 현장도착 사진 삭제 핸들러
  const handleDeleteArrivalPhoto = (index: number) => {
    setArrivalPhotosTemp(prev => prev.filter((_, i) => i !== index))
  }
  
  // 작업사진 임시 업로드 핸들러 (압축 적용)
  const handleWorkPhotoTempUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    
    const maxPhotos = 5
    const remainingSlots = maxPhotos - workPhotosTemp.length
    const filesToProcess = Array.from(files).slice(0, remainingSlots)
    
    for (const file of filesToProcess) {
      try {
        const compressed = await fileToCompressedBase64(file, 800, 0.5)
        setWorkPhotosTemp(prev => [...prev, compressed].slice(0, maxPhotos))
      } catch (error) {
        console.error("[v0] Error compressing work photo:", error)
      }
    }
    e.target.value = ""
  }
  
  // 작업사진 임시 삭제 핸들러
  const handleDeleteWorkPhotoTemp = (index: number) => {
    setWorkPhotosTemp(prev => prev.filter((_, i) => i !== index))
  }
  
  // 통합 사진 업로드 핸들러
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, type: "arrival" | "work") => {
    if (type === "arrival") {
      handleArrivalPhotoUpload(e)
    } else {
      handleWorkPhotoUpload(e)
    }
  }
  
  // 통합 사진 삭제 핸들러
  const handleDeletePhoto = (index: number, type: "arrival" | "work") => {
    if (type === "arrival") {
      setArrivalPhotos(prev => prev.filter((_, i) => i !== index))
    } else {
      handleDeleteWorkPhoto(index)
    }
  }
  
// 작업완료 모달 열 때 기존 저장된 사진 불러오기
  const openCompleteModal = (workDayId: string) => {
    // store에서 기존 저장된 작업사진 불러오기 (작업사진 버튼과 동일한 데이터)
    const existingWorkPhotos = safePhotos[selectedOrder?.id || '']?.[workDayId]?.work || []
    setWorkPhotos(existingWorkPhotos)
    setShowCompleteConfirm(workDayId)
  }
  
// 현장도착 모달 열기
  const openArrivalModal = (workDayId: string) => {
    // 기존 저장된 사진 불러오기
    const existingPhotos = safePhotos[selectedOrder?.id || '']?.[workDayId]?.arrival || []
    setArrivalPhotosTemp(existingPhotos)
    setShowArrivalModal(workDayId)
  }
  
  // 현장도착 확인 (사진 저장 + 발주자 알림)
  const handleArrivalConfirm = (workDayId: string) => {
    if (!selectedOrder) return
    
    // 기존 저장된 사진 확인 (신규 등록인지 수정인지)
    const existingPhotos = safePhotos[selectedOrder.id]?.[workDayId]?.arrival || []
    const isNewUpload = existingPhotos.length === 0
    
// 사진을 store에 저장 (주문별로 영구 저장)
  apiSavePhotos(selectedOrder.id, workDayId, arrivalPhotosTemp.map(p => ({ type: 'arrival', data: p })))
  
  // 해당 일차 번호 찾기
  const workDay = localWorkDays.find(d => d.id === workDayId)
  const dayNumber = workDay?.dayNumber || 1
  
  // 활동 로그 기록
  addActivityLog(selectedOrder.id, {
    type: "arrival_photo",
    message: isNewUpload ? `${dayNumber}일차 현장도착 사진 등록` : `${dayNumber}일차 현장도착 사진 수정`,
    dayNumber,
    details: `${arrivalPhotosTemp.length}장 등록`,
  })
    
// 신규 등록인 경우에만 발주자에게 알림 전송 - NotificationService 사용
  if (isNewUpload) {
  const ordererId = selectedOrder.ordererId || "orderer-default"
  
  // 현재 시간 정보 생성
  const now = new Date()
  const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
  const dateStr = `${now.getMonth() + 1}/${now.getDate()}`
  
  NotificationService.sendArrivalPhoto(
    ordererId,
    {
      id: currentUser?.id || "user-001",
      name: currentUser?.name || selectedOrder.assignedTo || "수주자",
    },
    selectedOrder.id,
    dayNumber,
    arrivalPhotosTemp.length,
    arrivalPhotosTemp,
    `${dateStr} ${timeStr}`
  )
      
      // 활동 로그 기록
      addActivityLog(selectedOrder.id, {
        type: "arrival",
        message: `${dayNumber}일차 현장도착`,
        dayNumber,
        details: `도착시간: ${dateStr} ${timeStr}`,
      })
    }
    
    setShowArrivalModal(null)
    setArrivalPhotosTemp([])
  }
  
// 작업완료 시 사진 저장 (발주자 알림 포함)
  const saveWorkPhotos = (workDayId: string) => {
    if (!selectedOrder) return
    
    // 기존 저장된 사진 확인 (신규 등록인지 수정인지)
    const existingPhotos = safePhotos[selectedOrder.id]?.[workDayId]?.work || []
    const isNewUpload = existingPhotos.length === 0
    
    // 사진을 store에 저장
    apiSavePhotos(selectedOrder.id, workDayId, workPhotos.map(p => ({ type: 'work', data: p })))
    
// 신규 등록인 경우에만 발주자에게 알림 전송 - NotificationService 사용
  if (isNewUpload && workPhotos.length > 0) {
  const ordererId = selectedOrder.ordererId || "orderer-default"
  const workDay = localWorkDays.find(d => d.id === workDayId)
  
  const now = new Date()
  const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
  const dateStr = `${now.getMonth() + 1}/${now.getDate()}`
  
  NotificationService.sendWorkPhoto(
    ordererId,
    {
      id: currentUser?.id || "user-001",
      name: currentUser?.name || selectedOrder.assignedTo || "수주자",
    },
    selectedOrder.id,
    workDay?.dayNumber || 1,
    workPhotos.length,
    workPhotos,
    `${dateStr} ${timeStr}`
  )
  }
  }

// 작업사진 모달 열기
  const openWorkPhotoModal = (workDayId: string) => {
    // 기존 저장된 사진 불러오기
    const existingPhotos = safePhotos[selectedOrder?.id || '']?.[workDayId]?.work || []
    setWorkPhotosTemp(existingPhotos)
    setShowWorkPhotoModal(workDayId)
  }
  
  // 작업사진 확인 (사진 저장 + 발주자 알림)
  const handleWorkPhotoConfirm = (workDayId: string) => {
    if (!selectedOrder) return
    
    // 기존 저장된 사진 확인 (신규 등록인지 수정인지)
    const existingPhotos = safePhotos[selectedOrder.id]?.[workDayId]?.work || []
    const isNewUpload = existingPhotos.length === 0
    
// 사진을 store에 저장 (주문별로 영구 저장)
  apiSavePhotos(selectedOrder.id, workDayId, workPhotosTemp.map(p => ({ type: 'work', data: p })))
  
  // 해당 일차 번호 찾기
  const workDay = localWorkDays.find(d => d.id === workDayId)
  const dayNumber = workDay?.dayNumber || 1
  
  // 활동 로그 기록
  addActivityLog(selectedOrder.id, {
    type: "work_photo",
    message: isNewUpload ? `${dayNumber}일차 작업사진 등록` : `${dayNumber}일차 작업사진 수정`,
    dayNumber,
    details: `${workPhotosTemp.length}장 등록`,
  })
  
// 신규 등록인 경우에만 발주자에게 알림 전송 - NotificationService 사용
    if (isNewUpload) {
      const ordererId = selectedOrder.ordererId || "orderer-default"
      const now = new Date()
      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
      const dateStr = `${now.getMonth() + 1}/${now.getDate()}`
      
      NotificationService.sendWorkPhoto(
        ordererId,
        {
          id: currentUser?.id || "user-001",
          name: currentUser?.name || selectedOrder.assignedTo || "수주자",
        },
        selectedOrder.id,
        dayNumber,
        workPhotosTemp.length,
        workPhotosTemp,
        `${dateStr} ${timeStr}`
      )
    }
    
    setShowWorkPhotoModal(null)
    setWorkPhotosTemp([])
  }

  const canCancel = (order: MyOrder) => {
    return order.cancelRequestStatus !== "requested"
  }

  const handleCopyAddress = (address: string) => {
    navigator.clipboard.writeText(address)
  }

  const handleCall = (phone: string) => {
    window.location.href = `tel:${phone}`
  }

  const handleNotificationAction = (notification: ExtNotification, action: string) => {
    switch (action) {
      case "reject":
        if (notification.orderId) respondToCancel(notification.orderId, "reject")
        break
      case "approve":
        if (notification.orderId) respondToCancel(notification.orderId, "approve")
        break
      case "approve_reorder":
        if (notification.orderId) respondToCancel(notification.orderId, "auto_reorder")
        break
      case "reorder":
        // 재발주 로직 (나중에 구현)
        markNotificationRead(notification.id)
        break
      case "close":
      default:
        markNotificationRead(notification.id)
        break
    }
    setActiveNotification(null)
  }

  // 상세 페이지
  if (selectedOrder) {
    return (
      <div className="flex flex-col h-full bg-background">
        {/* Header */}
        <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border/50">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedOrder(null)}
              className="w-10 h-10 flex items-center justify-center -ml-2 rounded-full hover:bg-muted"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <span className="font-bold text-lg">장비GO 발주</span>
          </div>
          <span className="text-sm text-muted-foreground">{selectedOrder.postedAt}</span>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto pb-24">
          <div className="p-4 space-y-4">
            {/* 작업 일정 */}
            <Card className="p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">작업 일정</span>
                <span className="font-bold">
                  {selectedOrder.workDate}({selectedOrder.workDay}) {selectedOrder.arrivalTime}{" "}
                  {selectedOrder.workDuration}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">장비</span>
                <span className="font-bold">
                  {selectedOrder.equipmentType === "ladder" || selectedOrder.equipmentType === "crane"
                    ? `사다리${selectedOrder.equipmentSubType ? `(${selectedOrder.equipmentSubType})` : ''} ${selectedOrder.tonnage || ''}`
                    : `스카이 ${selectedOrder.tonnage} ${selectedOrder.length || ''}`}
                </span>
              </div>
            </Card>

            {/* 현장 주소 */}
            <Card className="p-4 space-y-3">
              <div className="flex justify-between items-start">
                <span className="text-muted-foreground text-sm">현장 주소</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopyAddress((selectedOrder as any).siteAddress || selectedOrder.location || "")}
                    className="text-xs text-primary flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    주소복사
                  </button>
                </div>
              </div>
              <p className="text-primary font-medium">{(selectedOrder as any).siteAddress || selectedOrder.location}</p>

              <div className="flex justify-between items-center pt-2 border-t border-border/50">
                <span className="text-muted-foreground text-sm">현장 담당 연락처</span>
                <button
                  onClick={() => handleCall((selectedOrder as any).sitePhone || "")}
                  className="flex items-center gap-2 text-primary"
                >
                  <span>{(selectedOrder as any).sitePhone}</span>
                  <Phone className="w-4 h-4" />
                  <span className="text-xs">(클릭 시 전화걸기)</span>
                </button>
              </div>
            </Card>

            {/* 전달사항 */}
            <Card className="p-4">
              <div className="flex justify-between items-start">
                <span className="text-muted-foreground text-sm">전달사항</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed">{selectedOrder.notes || "-"}</p>
            </Card>

            {/* 금액 정보 */}
            <Card className="p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">금액</span>
                <span className="font-bold">{(selectedOrder.price * 10000).toLocaleString()}원</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">결제</span>
                <span>{selectedOrder.paymentType}/두달이내</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">수수료</span>
                <span>{selectedOrder.fee?.toLocaleString()}원</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">작업내용</span>
                <span>{selectedOrder.workContent}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">작업차량</span>
                <span>경기 12가 3456</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">수주자</span>
                <span>나(장비GO)</span>
              </div>
            </Card>

            {/* 발주자 정보 */}
            <Card className="p-4">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-sm">발주자</span>
                <button onClick={() => handleCall((selectedOrder as any).ordererPhone || "")} className="flex items-center gap-2">
                  <span>{(selectedOrder as any).ordererName || ""}</span>
                  <span className="text-primary">{(selectedOrder as any).ordererPhone}</span>
                  <Phone className="w-4 h-4 text-primary" />
                </button>
              </div>
            </Card>

            {/* 작업내용 / 작업기록 탭 */}
            <div className="flex border-b border-border">
              <button
                onClick={() => setDetailTab("content")}
                className={cn(
                  "flex-1 py-3 text-center text-sm font-medium border-b-2 transition-colors",
                  detailTab === "content" ? "border-primary text-primary" : "border-transparent text-muted-foreground",
                )}
              >
                <FileText className="w-4 h-4 inline mr-1" />
                작업내용
              </button>
              <button
                onClick={() => setDetailTab("record")}
                className={cn(
                  "flex-1 py-3 text-center text-sm font-medium border-b-2 transition-colors",
                  detailTab === "record" ? "border-primary text-primary" : "border-transparent text-muted-foreground",
                )}
              >
                <History className="w-4 h-4 inline mr-1" />
                작업기록
              </button>
            </div>

            {/* 일차별 작업 카드 - 날짜 과거순 정렬 */}
            {detailTab === "content" && (
            <div className="space-y-4">
              {[...localWorkDays]
                .sort((a, b) => {
                  const dateA = parseDisplayDate(a.date)
                  const dateB = parseDisplayDate(b.date)
                  return dateA.getTime() - dateB.getTime()
                })
                .map((day, index) => {
                  const isCurrentDay = getCurrentWorkDay()?.id === day.id
                  return (
                  <div key={day.id} className="space-y-2">
                    {/* 일차 라벨 */}
                    <p className="text-muted-foreground text-sm ml-1">{index + 1}일차</p>
                    
                    <Card className={cn(
                      "p-4 relative",
                      day.isCompleted && "opacity-60"
                    )}>
{/* 삭제 버튼 (1일차는 원본 발주이므로 삭제 불가, 수정만 가능) */}
  {!day.isCompleted && !isAllCompleted && day.dayNumber !== 1 && (
  <button
  onClick={() => setShowDeleteConfirm(day.id)}
  className="absolute top-3 right-3 w-6 h-6 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80"
  >
  <X className="w-4 h-4 text-muted-foreground" />
  </button>
  )}
                      
                      {/* 날짜와 점수 */}
                      <div className="flex items-center gap-3 mb-4">
                        <span className="text-xl font-bold">{day.date}</span>
                        <Calendar className="w-5 h-5 text-primary" />
                        <span className="text-muted-foreground">|</span>
                        <span className="text-muted-foreground">{day.points}점</span>
                      </div>
                      
                      {/* 작업 시간/층수/톤수, 금액, 야간 연장 */}
                      {isLadderMoving ? (
                      <>
                      <div className="grid grid-cols-3 gap-4 mb-2">
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground mb-1">층수</p>
                          <p className="font-semibold">{selectedOrder?.workFloors?.match(/(\d+)/)?.[1] ? (selectedOrder?.workFloors?.match(/(\d+)/)?.[1] + "층") : "-"}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground mb-1">물량톤수</p>
                          <p className="font-semibold">{selectedOrder?.tonnage || "-"}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground mb-1">금액</p>
                          <p className="font-semibold">{day.unitPrice}만원</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-center gap-2 mb-4">
                        <span className="text-xs text-muted-foreground">작업내용</span>
                        <span className="text-sm font-semibold text-primary">
                          {selectedOrder?.equipmentOptions?.find(o => o === "상차" || o === "하차" || o === "상·하차") || "-"}
                        </span>
                        {selectedOrder?.equipmentOptions?.find(o => o === "상·하차") && (
                          <span className="text-xs text-orange-500">(2배 적용)</span>
                        )}
                      </div>
                      </>
                      ) : (
                      <div className="grid grid-cols-3 gap-4 mb-4">
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground mb-1">작업 시간</p>
                          <p className="font-semibold">{day.workTime}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground mb-1">금액</p>
                          <p className="font-semibold">{day.unitPrice}만원</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground mb-1">야간 연장</p>
                          <p className="font-semibold">{day.nightExtension}만원</p>
                        </div>
                      </div>
                      )}
                      
                      {/* 버튼 영역 - 완료되지 않은 경우 */}
                      {!day.isCompleted && !isAllCompleted && (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              className="flex-1 h-12 rounded-xl border-primary text-primary bg-transparent hover:bg-primary/5 px-2"
                              onClick={() => openEditModal(day)}
                            >
                              수정
                            </Button>
                            {isCurrentDay && (
                              <>
                                {(() => {
                                  const arrivalPhotoCount = safePhotos[selectedOrder?.id || '']?.[day.id]?.arrival?.length || 0
                                  return (
                                    <Button
                                      variant="outline"
                                      className={`flex-1 h-12 rounded-xl px-2 relative ${
                                        arrivalPhotoCount > 0 
                                          ? 'border-green-500 text-green-600 bg-green-50 hover:bg-green-100' 
                                          : 'border-orange-500 text-orange-500 bg-transparent hover:bg-orange-50'
                                      }`}
                                      onClick={() => openArrivalModal(day.id)}
                                    >
                                      <Camera className="w-4 h-4 mr-1" />
                                      현장도착
                                      {arrivalPhotoCount > 0 && (
                                        <span className="absolute -top-1 -right-1 bg-green-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                                          {arrivalPhotoCount}
                                        </span>
                                      )}
                                    </Button>
                                  )
                                })()}
                                {/* 작업사진 버튼 */}
                                {(() => {
                                  const workPhotoCount = safePhotos[selectedOrder?.id || '']?.[day.id]?.work?.length || 0
                                  return (
                                    <Button
                                      variant="outline"
                                      className={`flex-1 h-12 rounded-xl px-2 relative ${
                                        workPhotoCount > 0 
                                          ? 'border-blue-500 text-blue-600 bg-blue-50 hover:bg-blue-100' 
                                          : 'border-purple-500 text-purple-500 bg-transparent hover:bg-purple-50'
                                      }`}
                                      onClick={() => openWorkPhotoModal(day.id)}
                                    >
                                      <Camera className="w-4 h-4 mr-1" />
                                      작업사진
                                      {workPhotoCount > 0 && (
                                        <span className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                                          {workPhotoCount}
                                        </span>
                                      )}
                                    </Button>
                                  )
                                })()}
                                <Button
                                  className="flex-1 h-12 rounded-xl px-2"
                                  onClick={() => {
                                    setEditWorkDay({
                                      id: day.id,
                                      date: day.date,
                                      workTime: day.workTime,
                                      unitPrice: day.unitPrice,
                                      nightExtension: day.nightExtension,
                                      floor: "",
                                      tonnage: "",
                                      workType: "하차",
                                    })
                                    openCompleteModal(day.id)
                                  }}
                                >
                                  작업 완료
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                      
                      {/* 완료된 경우 - 수정 버튼 + 사진 표시 */}
                      {day.isCompleted && !isAllCompleted && (
                        <div className="space-y-3">
                          {/* 저장된 사진 표시 */}
                          {((safePhotos[selectedOrder?.id || '']?.[day.id]?.arrival?.length ?? 0) > 0 || (safePhotos[selectedOrder?.id || '']?.[day.id]?.work?.length ?? 0) > 0) && (
                            <div className="flex gap-4">
                              {(safePhotos[selectedOrder?.id || '']?.[day.id]?.arrival?.length ?? 0) > 0 && (
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1">현장도착</p>
                                  <div className="flex gap-1">
                                    {(safePhotos[selectedOrder?.id || '']?.[day.id]?.arrival ?? []).map((photo, idx) => (
                                      <img 
                                        key={idx}
                                        src={photo || "/placeholder.svg"} 
                                        alt={`현장도착 ${idx + 1}`}
                                        className="w-10 h-10 object-cover rounded cursor-pointer"
                                        onClick={() => setPreviewPhoto(photo)}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}
                              {(safePhotos[selectedOrder?.id || '']?.[day.id]?.work?.length ?? 0) > 0 && (
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1">작업사진</p>
                                  <div className="flex gap-1">
                                    {(safePhotos[selectedOrder?.id || '']?.[day.id]?.work ?? []).map((photo, idx) => (
                                      <img 
                                        key={idx}
                                        src={photo || "/placeholder.svg"} 
                                        alt={`작업 ${idx + 1}`}
                                        className="w-10 h-10 object-cover rounded cursor-pointer"
                                        onClick={() => setPreviewPhoto(photo)}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                          <div className="flex gap-3">
                            <Button
                              variant="outline"
                              className="flex-1 h-12 rounded-xl border-muted-foreground/30 text-muted-foreground bg-transparent hover:bg-muted"
                              onClick={() => openEditModal(day)}
                            >
                              수정
                            </Button>
                            <div className="flex-1 h-12 rounded-xl bg-muted flex items-center justify-center text-sm text-muted-foreground">
                              작업 완료됨
                            </div>
                          </div>
</div>
  )}
  
  {/* 전체 완료된 경우 - 사진도 표시 */}
                      {isAllCompleted && (
                        <div className="space-y-3">
                          {/* 저장된 사진 표시 */}
                          {((safePhotos[selectedOrder?.id || '']?.[day.id]?.arrival?.length ?? 0) > 0 || (safePhotos[selectedOrder?.id || '']?.[day.id]?.work?.length ?? 0) > 0) && (
                            <div className="flex gap-4">
                              {(safePhotos[selectedOrder?.id || '']?.[day.id]?.arrival?.length ?? 0) > 0 && (
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1">현장도착</p>
                                  <div className="flex gap-1">
                                    {(safePhotos[selectedOrder?.id || '']?.[day.id]?.arrival ?? []).map((photo, idx) => (
                                      <img 
                                        key={idx}
                                        src={photo || "/placeholder.svg"} 
                                        alt={`현장도착 ${idx + 1}`}
                                        className="w-10 h-10 object-cover rounded cursor-pointer"
                                        onClick={() => setPreviewPhoto(photo)}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}
                              {(safePhotos[selectedOrder?.id || '']?.[day.id]?.work?.length ?? 0) > 0 && (
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1">작업사진</p>
                                  <div className="flex gap-1">
                                    {(safePhotos[selectedOrder?.id || '']?.[day.id]?.work ?? []).map((photo, idx) => (
                                      <img 
                                        key={idx}
                                        src={photo || "/placeholder.svg"} 
                                        alt={`작업 ${idx + 1}`}
                                        className="w-10 h-10 object-cover rounded cursor-pointer"
                                        onClick={() => setPreviewPhoto(photo)}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                          <div className="text-center text-sm text-muted-foreground">
                            작업 완료됨
                          </div>
                        </div>
                      )}
                    </Card>
                    
                    {/* 전자작업확인서 버튼 - 카드 외부에 배치하여 opacity 영향 받지 않음 */}
                    {day.isCompleted && (
                      <div className="mt-2">
                        {day.workConfirmation ? (
                          <Button
                            variant="outline"
                            className="w-full h-10 rounded-xl border-green-500 text-green-600 bg-green-50 hover:bg-green-100"
                            onClick={() => setShowSavedConfirmation(day.id)}
                          >
                            <FileText className="w-4 h-4 mr-2" />
                            전자작업확인서
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            className="w-full h-10 rounded-xl border-amber-500 text-amber-600 bg-amber-50 hover:bg-amber-100"
                            onClick={() => setShowWorkConfirmRequest(day.id)}
                          >
                            <FileText className="w-4 h-4 mr-2" />
                            전자작업확인서 요청
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}

{/* 작업 일정 추가 버튼 - 전체 완료 시 숨김 */}
                  {!isAllCompleted && (
                    <button
                      onClick={() => {
                        // 마지막 일차의 날짜 찾아서 다음 날짜로 설정 (작업완료 여부 상관없이)
                        if (localWorkDays.length > 0) {
                          // 일차(day) 순으로 정렬하여 마지막 일차 찾기
                          const sortedByDay = [...localWorkDays].sort((a, b) => a.dayNumber - b.dayNumber)
                          const lastDay = sortedByDay[sortedByDay.length - 1]
                          const lastDate = parseDisplayDate(lastDay.date)
                          const nextDate = new Date(lastDate)
                          nextDate.setDate(nextDate.getDate() + 1)
                          // 로컬 날짜로 변환 (UTC 변환 없이)
                          const year = nextDate.getFullYear()
                          const month = String(nextDate.getMonth() + 1).padStart(2, '0')
                          const day = String(nextDate.getDate()).padStart(2, '0')
                          // 직전일 작업 내용 복사 (workTime 필드 사용)
                          const ladderFloor = selectedOrder?.workFloors || ""
                          const ladderTonnage = selectedOrder?.tonnage || ""
                          const ladderWorkType = (selectedOrder?.equipmentOptions?.find((o: string) => o === "상차" || o === "하차" || o === "상·하차") || "하차") as "상차" | "하차" | "상·하차"
                          setNewWorkDay(prev => ({ 
                            ...prev, 
                            date: `${year}-${month}-${day}`,
                            unitPrice: lastDay.unitPrice || prev.unitPrice,
                            workTime: lastDay.workTime || prev.workTime,
                            nightExtension: lastDay.nightExtension || 0,
                            floor: ladderFloor,
                            tonnage: ladderTonnage,
                            workType: ladderWorkType,
                          }))
                        } else {
                          const today = new Date()
                          const year = today.getFullYear()
                          const month = String(today.getMonth() + 1).padStart(2, '0')
                          const day = String(today.getDate()).padStart(2, '0')
                          const ladderFloor = selectedOrder?.workFloors || ""
                          const ladderTonnage = selectedOrder?.tonnage || ""
                          const ladderWorkType = (selectedOrder?.equipmentOptions?.find((o: string) => o === "상차" || o === "하차" || o === "상·하차") || "하차") as "상차" | "하차" | "상·하차"
                          setNewWorkDay(prev => ({ ...prev, date: `${year}-${month}-${day}`, floor: ladderFloor, tonnage: ladderTonnage, workType: ladderWorkType }))
                        }
                        setShowAddWorkDay(true)
                      }}
                      className="w-full p-4 border-2 border-dashed border-border rounded-xl text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors flex items-center justify-center gap-2"
                    >
                      <Plus className="w-5 h-5" />
                      작업 일정 추가
                    </button>
              )}
            </div>
            )}

            {/* 작업기록 탭 - 활동 로그 표시 */}
            {detailTab === "record" && (
              <div className="space-y-3">
                {(selectedOrder.activityLogs || []).length === 0 ? (
                  <Card className="p-6 text-center">
                    <p className="text-muted-foreground">아직 활동 기록이 없습니다.</p>
                  </Card>
                ) : (
                  <div className="space-y-4">
                    {/* 일차별 그룹핑 */}
                    {(() => {
                      const logs = [...(selectedOrder.activityLogs || [])].reverse()
                      const groupedByDay: { [key: number]: typeof logs } = {}
                      const generalLogs: typeof logs = []
                      
                      logs.forEach(log => {
                        if (log.dayNumber) {
                          if (!groupedByDay[log.dayNumber]) groupedByDay[log.dayNumber] = []
                          groupedByDay[log.dayNumber].push(log)
                        } else {
                          generalLogs.push(log)
                        }
                      })
                      
                      const sortedDays = Object.keys(groupedByDay).map(Number).sort((a, b) => b - a)
                      
                      return (
                        <>
                          {/* 일반 로그 (일차 없음) */}
                          {generalLogs.length > 0 && (
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-2">일반</p>
                              <div className="relative">
                                <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />
                                {generalLogs.map((log) => {
                                  const logDate = new Date(log.timestamp)
                                  const dateStr = `${logDate.getMonth() + 1}/${logDate.getDate()}`
                                  const timeStr = `${logDate.getHours().toString().padStart(2, '0')}:${logDate.getMinutes().toString().padStart(2, '0')}`
                                  const getLogStyle = () => {
                                    switch(log.type) {
                                      case "matching_accepted": return { bg: "bg-primary/10", text: "text-primary", label: "수주승인" }
                                      case "cancel_request": return { bg: "bg-red-100", text: "text-red-600", label: "취소요청" }
                                      default: return { bg: "bg-muted", text: "text-muted-foreground", label: "기타" }
                                    }
                                  }
                                  const style = getLogStyle()
                                  return (
                                    <div key={log.id} className="relative pl-10 pb-3">
                                      <div className={cn("absolute left-2.5 w-3 h-3 rounded-full border-2 border-background", style.bg)} />
                                      <Card className="p-3">
                                        <div className="flex items-center justify-between mb-1">
                                          <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full", style.bg, style.text)}>{style.label}</span>
                                          <span className="text-xs text-muted-foreground">{dateStr} {timeStr}</span>
                                        </div>
                                        <p className="text-sm font-medium">{log.message}</p>
                                        {log.details && <p className="text-xs text-muted-foreground mt-1">{log.details}</p>}
                                      </Card>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )}
                          
                          {/* 일차별 로그 */}
                          {sortedDays.map(dayNum => (
                            <div key={dayNum}>
                              <p className="text-sm font-medium text-primary mb-2">{dayNum}일차</p>
                              <div className="relative">
                                <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />
                                {groupedByDay[dayNum].map((log) => {
                      const logDate = new Date(log.timestamp)
                      const dateStr = `${logDate.getMonth() + 1}/${logDate.getDate()}`
                      const timeStr = `${logDate.getHours().toString().padStart(2, '0')}:${logDate.getMinutes().toString().padStart(2, '0')}`
                      
                      // 로그 타입에 따른 아이콘 및 색상
                      const getLogStyle = () => {
                        switch(log.type) {
                          case "arrival":
                          case "arrival_photo":
                            return { bg: "bg-blue-100", text: "text-blue-600", label: "현장도착" }
                          case "work_photo":
                            return { bg: "bg-cyan-100", text: "text-cyan-600", label: "작업사진" }
                          case "work_complete":
                            return { bg: "bg-green-100", text: "text-green-600", label: "작업완료" }
                          case "work_add":
                            return { bg: "bg-purple-100", text: "text-purple-600", label: "일정추가" }
                          case "work_edit":
                            return { bg: "bg-amber-100", text: "text-amber-600", label: "내용수정" }
                          case "work_delete":
                            return { bg: "bg-red-100", text: "text-red-600", label: "일정삭제" }
                          case "cancel_request":
                            return { bg: "bg-red-100", text: "text-red-600", label: "취소요청" }
                          case "matching_accepted":
                            return { bg: "bg-primary/10", text: "text-primary", label: "수주승인" }
                          case "confirmation_request":
                            return { bg: "bg-indigo-100", text: "text-indigo-600", label: "확인서요청" }
                          case "confirmation_sign":
                            return { bg: "bg-emerald-100", text: "text-emerald-600", label: "확인서서명" }
                          default:
                            return { bg: "bg-muted", text: "text-muted-foreground", label: "기타" }
                        }
                      }
                      
                      const style = getLogStyle()
                      
                      return (
                        <div key={log.id} className="relative pl-10 pb-4">
                          {/* 타임라인 점 */}
                          <div className={cn("absolute left-2.5 w-3 h-3 rounded-full border-2 border-background", style.bg)} />
                          
                          <Card className="p-3">
                            <div className="flex items-center justify-between mb-1">
                              <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full", style.bg, style.text)}>
                                {style.label}
                              </span>
                              <span className="text-xs text-muted-foreground">{dateStr} {timeStr}</span>
                            </div>
                            <p className="text-sm font-medium">{log.message}</p>
                            {log.details && (
                              <p className="text-xs text-muted-foreground mt-1">{log.details}</p>
                            )}
                          </Card>
                        </div>
                      )
                    })}
                              </div>
                            </div>
                          ))}
                        </>
                      )
                    })()}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {selectedOrder.status === "working" && (
          <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t border-border z-40">
            <div className="flex gap-2">
              {selectedOrder.cancelRequestStatus === "none" && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-12 px-4 rounded-xl border-destructive text-destructive hover:bg-destructive/10 bg-transparent text-sm font-medium"
                  onClick={() => setShowCancelModal(true)}
                >
                  취소요청
                </Button>
              )}
              {selectedOrder.cancelRequestStatus === "requested" && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-12 px-4 rounded-xl border-amber-500 text-amber-600 bg-amber-50 text-sm font-medium"
                  disabled
                >
                  취소요청중
                </Button>
              )}
              {selectedOrder.cancelRequestStatus === "rejected" && (
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-12 px-4 rounded-xl text-sm font-medium"
                  onClick={() => setShowCancelConfirm("direct")}
                >
                  직접취소
                </Button>
              )}
              <Button
                className="flex-1 h-12 rounded-xl text-base font-medium"
                onClick={() => {
                  // localWorkDays를 store에 저장 (via API)
                  const workDaysToSave = localWorkDays.map(day => ({
                    id: day.id,
                    day: day.dayNumber,
                    dayNumber: day.dayNumber,
                    date: day.date,
                    workTime: day.workTime,
                    unitPrice: day.unitPrice,
                    nightExtension: day.nightExtension,
                    workContent: (selectedOrder as any).workContent || "",
                    workRecord: day.workRecord || "",
                    status: day.isCompleted ? "completed" : "pending" as const,
                    workConfirmation: day.workConfirmation, // 전자작업확인서 데이터 유지
                  }))
                  for (const wd of workDaysToSave) {
                    apiUpdateWorkDay(selectedOrder.id, wd.id, wd).catch(() => {})
                  }
setSelectedOrder(null)
  }}
  >
  목록보기
  </Button>
            </div>
          </div>
        )}

        {/* 취소 모달 */}
        {showCancelModal && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-background rounded-t-3xl sm:rounded-2xl w-full sm:w-[90%] sm:max-w-md overflow-hidden animate-slide-up">
              <div className="p-4 border-b border-border flex items-center justify-between">
                <h3 className="font-bold text-lg">수주 취소</h3>
                <button
                  onClick={() => setShowCancelModal(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* 발주자에게 요청 설명 */}
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                  <p className="text-sm text-blue-800 leading-relaxed">
                    <strong className="text-blue-900">발주자에게 수주 취소 요청</strong>
                    <br />
                    내가 수주한 작업을 발주자에게 취소요청을 합니다. 발주자가 취소를 할 경우 패널티 없이 작업이 취소가
                    됩니다.
                  </p>
                </div>

                {/* 직접취소 설명 */}
                <div className="p-4 bg-red-50 rounded-xl border border-red-200">
                  <p className="text-sm text-red-800 leading-relaxed">
                    <strong className="text-red-900">직접취소</strong>
                    <br />
                    수주자가 직접 수주를 취소할 경우 수주시 지급했던 수수료가 발주자에게 지급되고 작업이 취소가 됩니다.
                  </p>
                </div>
              </div>

              <div className="p-4 border-t border-border flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1 h-12 rounded-xl bg-transparent"
                  onClick={() => setShowCancelModal(false)}
                >
                  닫기
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 h-12 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={() => {
                    setShowCancelModal(false)
                    setShowCancelConfirm("request")
                  }}
                >
                  발주자에게 요청
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1 h-12 rounded-xl bg-destructive text-destructive-foreground"
                  onClick={() => {
                    setShowCancelModal(false)
                    setShowCancelConfirm("direct")
                  }}
                >
                  직접취소
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 작업사진 모달 */}
        {showWorkPhotoModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b">
                <button type="button" onClick={() => setShowWorkPhotoModal(null)}>
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <h2 className="text-lg font-semibold">작업사진</h2>
                <button type="button" onClick={() => setShowWorkPhotoModal(null)}>
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-6">
                <p className="text-sm text-center text-muted-foreground mb-4">
                  작업 진행 사진을 촬영하여 업로드해주세요
                </p>
                
                <div className="mb-4">
                  <p className="text-sm font-medium mb-2">작업사진 (최대 5장)</p>
                  <div className="flex gap-2 flex-wrap">
                    {workPhotosTemp.map((photo, index) => (
                      <div key={index} className="relative w-16 h-16">
                        <img 
                          src={photo || "/placeholder.svg"} 
                          alt={`작업사진 ${index + 1}`}
                          className="w-full h-full object-cover rounded-lg"
                        />
                        <div 
                          className="absolute -top-2 -right-2 w-7 h-7 flex items-center justify-center z-20 cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation()
                            e.preventDefault()
                            handleDeleteWorkPhotoTemp(index)
                          }}
                          onTouchEnd={(e) => {
                            e.stopPropagation()
                            e.preventDefault()
                            handleDeleteWorkPhotoTemp(index)
                          }}
                        >
                          <div className="w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center">
                            <X className="w-3 h-3" />
                          </div>
                        </div>
                      </div>
                    ))}
                    {workPhotosTemp.length < 5 && (
                      <label className="w-16 h-16 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 transition-colors">
                        <Camera className="w-5 h-5 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground mt-1">{workPhotosTemp.length}/5</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handleWorkPhotoTempUpload}
                        />
                      </label>
                    )}
                  </div>
                </div>
                
                <p className="text-xs text-muted-foreground text-center mb-4">
                  확인을 누르면 발주자에게 작업사진 알림이 전송됩니다
                </p>
                
                <div className="flex gap-3">
                  <Button 
                    type="button"
                    variant="outline" 
                    className="flex-1 h-14 rounded-xl bg-muted border-0 text-foreground"
                    onClick={() => setShowWorkPhotoModal(null)}
                  >
                    취소
                  </Button>
                  <Button 
                    type="button"
                    className="flex-1 h-14 rounded-xl"
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      if (showWorkPhotoModal) {
                        handleWorkPhotoConfirm(showWorkPhotoModal)
                      }
                    }}
                  >
                    확인
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* 발주자에게 요청 확인 모달 */}
        {showCancelConfirm === "request" && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center pb-20 sm:pb-0">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden">
              <div className="p-6 text-center">
                <p className="text-lg font-medium leading-relaxed">발주자에게 수주 취소를 요청하시겠습니까?</p>
                <p className="text-sm text-muted-foreground mt-2">(1분 경과 후 자동 거절)</p>
              </div>
              <div className="flex border-t border-border">
                <button
                  className="flex-1 py-4 text-center font-medium text-muted-foreground hover:bg-muted transition-colors"
                  onClick={() => setShowCancelConfirm(null)}
                >
                  취소
                </button>
                <button
                  className="flex-1 py-4 text-center font-medium text-primary bg-primary/5 hover:bg-primary/10 transition-colors border-l border-border"
                  onClick={() => {
                    cancelRequest(selectedOrder.id, "request")
                    setShowCancelConfirm(null)
                    setShowRequestCancelComplete(true)
                  }}
                >
                  요청
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* 발주자에게 요청 완료 메시지 */}
        {showRequestCancelComplete && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center pb-20 sm:pb-0">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden">
              <div className="p-6 text-center">
                <p className="text-lg font-medium leading-relaxed">발주자에게 수주 취소 요청을 보냈습니다.</p>
                <p className="text-sm text-muted-foreground mt-2">발주자가 수락하면 작업이 취소됩니다.</p>
              </div>
              <div className="flex border-t border-border">
                <button
                  className="flex-1 py-4 text-center font-medium text-primary hover:bg-muted transition-colors"
                  onClick={() => setShowRequestCancelComplete(false)}
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* 직접취소 확인 모달 */}
        {showCancelConfirm === "direct" && selectedOrder && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center pb-20 sm:pb-0">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden">
              <div className="p-6 text-center">
                <p className="text-lg font-medium leading-relaxed">직접 취소하시겠습니까?</p>
                <p className="text-sm text-destructive mt-2">
                  수수료 {(selectedOrder.fee || 30000).toLocaleString()}원이 발주자에게 지급됩니다.
                </p>
              </div>
              <div className="flex border-t border-border">
                <button
                  className="flex-1 py-4 text-center font-medium text-muted-foreground hover:bg-muted transition-colors"
                  onClick={() => setShowCancelConfirm(null)}
                >
                  취소
                </button>
                <button
                  className="flex-1 py-4 text-center font-medium text-destructive bg-destructive/5 hover:bg-destructive/10 transition-colors border-l border-border"
                  onClick={() => {
                    cancelRequest(selectedOrder.id, "direct")
                    setShowCancelConfirm(null)
                    setShowDirectCancelComplete(true)
                  }}
                >
                  직접취소
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* 직접취소 완료 팝업 */}
        {showDirectCancelComplete && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center pb-20 sm:pb-0">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden">
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <X className="w-8 h-8 text-destructive" />
                </div>
                <p className="text-lg font-bold mb-2">직접취소 완료</p>
                <p className="text-sm text-muted-foreground">
                  작업이 취소되었습니다.<br />
                  수수료가 발주자에게 지급되었습니다.
                </p>
              </div>
              <div className="flex border-t border-border">
                <button
                  className="flex-1 py-4 text-center font-medium text-primary hover:bg-muted transition-colors"
                  onClick={() => {
                    setShowDirectCancelComplete(false)
                    setSelectedOrder(null)
                  }}
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 작업 일정 추가 모달 */}
        {showAddWorkDay && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="flex-1 overflow-y-auto p-6">
                <h2 className="text-xl font-bold text-center mb-6">{localWorkDays.length + 1}일 차 작업 추가</h2>
                
                {/* 날짜 선택 */}
                <button
                  onClick={() => {
                    setCalendarMonth(newWorkDay.date ? new Date(newWorkDay.date) : new Date())
                    setShowAddCalendar(true)
                  }}
                  className="w-full bg-muted rounded-xl p-4 mb-6 flex items-center justify-center gap-2 hover:bg-muted/80 transition-colors"
                >
                  <span className="text-xl font-bold">
                    {newWorkDay.date ? (() => {
                      const d = new Date(newWorkDay.date)
                      const dayOfWeek = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()]
                      return `${d.getMonth() + 1}/${d.getDate()}(${dayOfWeek})`
                    })() : "날짜 선택"}
                  </span>
                  <Calendar className="w-5 h-5 text-muted-foreground" />
                </button>
                
                {/* 달력 팝업 */}
                {showAddCalendar && (
                  <div className="absolute inset-0 z-10 bg-card rounded-2xl p-4 flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                      <button
                        onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1))}
                        className="p-2 hover:bg-muted rounded-lg"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <span className="text-lg font-bold">
                        {calendarMonth.getFullYear()}년 {calendarMonth.getMonth() + 1}월
                      </span>
                      <button
                        onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1))}
                        className="p-2 hover:bg-muted rounded-lg"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                    
                    <div className="grid grid-cols-7 gap-1 mb-2">
                      {["일", "월", "화", "수", "목", "금", "토"].map((day, i) => (
                        <div key={day} className={cn(
                          "text-center text-sm font-medium py-2",
                          i === 0 && "text-red-500",
                          i === 6 && "text-blue-500"
                        )}>
                          {day}
                        </div>
                      ))}
                    </div>
                    
                    <div className="grid grid-cols-7 gap-1 flex-1">
                      {(() => {
                        const year = calendarMonth.getFullYear()
                        const month = calendarMonth.getMonth()
                        const firstDay = new Date(year, month, 1).getDay()
                        const daysInMonth = new Date(year, month + 1, 0).getDate()
                        const days = []
                        
                        // 빈 칸
                        for (let i = 0; i < firstDay; i++) {
                          days.push(<div key={`empty-${i}`} />)
                        }
                        
                        // 날짜
                        for (let day = 1; day <= daysInMonth; day++) {
                          const date = new Date(year, month, day)
                          const dateStr = date.toISOString().split('T')[0]
                          const isSelected = newWorkDay.date === dateStr
                          const dayOfWeek = date.getDay()
                          const isToday = new Date().toDateString() === date.toDateString()
                          
                          days.push(
                            <button
                              key={day}
                              onClick={() => {
                                setNewWorkDay({ ...newWorkDay, date: dateStr })
                                setShowAddCalendar(false)
                              }}
                              className={cn(
                                "aspect-square flex items-center justify-center rounded-lg text-sm font-medium transition-colors",
                                isSelected && "bg-primary text-primary-foreground",
                                !isSelected && isToday && "bg-primary/20 text-primary",
                                !isSelected && !isToday && "hover:bg-muted",
                                !isSelected && dayOfWeek === 0 && "text-red-500",
                                !isSelected && dayOfWeek === 6 && "text-blue-500"
                              )}
                            >
                              {day}
                            </button>
                          )
                        }
                        
                        return days
                      })()}
                    </div>
                    
                    <button
                      onClick={() => setShowAddCalendar(false)}
                      className="mt-4 w-full py-3 bg-muted rounded-xl font-medium"
                    >
                      닫기
                    </button>
                  </div>
                )}
                
                {isLadderMoving ? (
                <>
                {/* 사다리 이삿짐: 층수, 물량톤수, 금액 요약 */}
                <div className="grid grid-cols-3 gap-3 mb-2">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">층수</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">물량톤수</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">금액</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div className="rounded-lg border-2 py-3 font-bold text-center text-primary border-primary/30 bg-primary/5 text-sm">
                    {newWorkDay.floor || "-"}
                  </div>
                  <div className="rounded-lg border-2 py-3 font-bold text-center text-primary border-primary/30 bg-primary/5 text-sm">
                    {newWorkDay.tonnage || "-"}
                  </div>
                  <div className="relative">
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={newWorkDay.unitPrice}
                      onChange={(e) => setNewWorkDay({ ...newWorkDay, unitPrice: Number(e.target.value.replace(/[^0-9]/g, '')) })}
                      className="text-center font-bold h-12 pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">만원</span>
                  </div>
                </div>
                
                {/* 작업내용 선택 (상차/하차/상·하차) */}
                <p className="text-xs text-muted-foreground mb-2">작업내용</p>
                <div className="flex gap-2 mb-4">
                  {(["상차", "하차", "상·하차"] as const).map((wt) => {
                    const floorNum = parseInt((newWorkDay.floor || "5").replace(/[^0-9]/g, ""), 10) || 5
                    return (
                    <button
                      key={wt}
                      onClick={() => {
                        const isDouble = wt === "상·하차"
                        const newPrice = calculateLadderMovingPrice(floorNum, newWorkDay.tonnage, isDouble)
                        setNewWorkDay({ ...newWorkDay, workType: wt, unitPrice: newPrice ?? newWorkDay.unitPrice })
                      }}
                      className={cn(
                        "flex-1 py-3 rounded-xl border-2 font-medium transition-colors",
                        newWorkDay.workType === wt
                          ? "border-primary/30 bg-primary/5 text-primary"
                          : "border-border text-muted-foreground"
                      )}
                    >
                      {wt}
                    </button>
                    )
                  })}
                </div>
                {newWorkDay.workType === "상·하차" && (
                  <p className="text-xs text-red-500 mb-3">* 상·하차 선택 시 금액이 2배 적용됩니다</p>
                )}
                
                {/* 층수 선택 (셀렉트) */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">층수 선택</p>
                    <select
                      value={newWorkDay.floor}
                      onChange={(e) => {
                        const selected = ladderFloorData.find(f => f.label === e.target.value)
                        if (selected) {
                          const isDouble = newWorkDay.workType === "상·하차"
                          const newPrice = calculateLadderMovingPrice(selected.floor, newWorkDay.tonnage, isDouble)
                          setNewWorkDay({ ...newWorkDay, floor: selected.label, unitPrice: newPrice ?? newWorkDay.unitPrice })
                        }
                      }}
                      className="w-full h-12 rounded-xl border-2 border-border bg-background px-3 text-sm font-medium focus:border-primary focus:outline-none"
                    >
                      <option value="">층수 선택</option>
                      {ladderFloorData.map((item) => (
                        <option key={item.floor} value={item.label}>
                          {item.label}({item.height})
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  {/* 물량톤수 선택 (셀렉트) */}
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">물량톤수 선택</p>
                    <select
                      value={newWorkDay.tonnage}
                      onChange={(e) => {
                        const ton = e.target.value
                        const floorNum = parseInt((newWorkDay.floor || "5").replace(/[^0-9]/g, ""), 10) || 5
                        const isDouble = newWorkDay.workType === "상·하차"
                        const newPrice = calculateLadderMovingPrice(floorNum, ton, isDouble)
                        setNewWorkDay({ ...newWorkDay, tonnage: ton, unitPrice: newPrice ?? newWorkDay.unitPrice })
                      }}
                      className="w-full h-12 rounded-xl border-2 border-border bg-background px-3 text-sm font-medium focus:border-primary focus:outline-none"
                    >
                      <option value="">톤수 선택</option>
                      {["1톤짐", "2.5톤짐", "5톤짐", "6톤짐", "7.5톤짐", "10톤짐", "12.5톤짐", "15톤짐", "17.5톤짐", "20톤짐"].map((ton) => (
                        <option key={ton} value={ton}>{ton}</option>
                      ))}
                    </select>
                  </div>
                </div>
                </>
                ) : (
                <>
                {/* 일반: 작업 시간, 금액, 야간 연장 */}
                <div className="grid grid-cols-3 gap-3 mb-2">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">작업 시간</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">금액</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">야간 연장</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className={cn(
                    "rounded-lg border-2 py-3 font-bold text-center text-primary border-primary/30 bg-primary/5"
                  )}>
                    {newWorkDay.workTime}
                  </div>
                  <div className="relative">
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={newWorkDay.unitPrice}
                      onChange={(e) => setNewWorkDay({ ...newWorkDay, unitPrice: Number(e.target.value.replace(/[^0-9]/g, '')) })}
                      className="text-center font-bold h-12 pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">만원</span>
                  </div>
                  <div className="relative">
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={newWorkDay.nightExtension}
                      onChange={(e) => setNewWorkDay({ ...newWorkDay, nightExtension: Number(e.target.value.replace(/[^0-9]/g, '')) })}
                      className="text-center font-bold h-12 pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">만원</span>
                  </div>
                </div>
                
                {/* 작업 시간 선택 옵션 */}
                <div className="flex gap-2 mb-4">
                  {(isLadderOnSite ? onSiteTimeOptions : workTimeOptions).map((time) => (
                    <button
                      key={time}
                      onClick={() => handleNewWorkTimeChange(time)}
                      className={cn(
                        "flex-1 py-3 rounded-xl border-2 font-medium transition-colors",
                        newWorkDay.workTime === time
                          ? "border-primary/30 bg-primary/5 text-primary"
                          : "border-border text-muted-foreground"
                      )}
                    >
                      {time}
                    </button>
                  ))}
                  {isLadderOnSite && (
                    <button
                      onClick={() => setShowExtraHoursPopup("new")}
                      className={cn(
                        "flex-1 py-3 rounded-xl border-2 font-medium transition-colors",
                        onSiteExtraHours.includes(newWorkDay.workTime)
                          ? "border-primary/30 bg-primary/5 text-primary"
                          : "border-border text-muted-foreground"
                      )}
                    >
                      {onSiteExtraHours.includes(newWorkDay.workTime) ? newWorkDay.workTime : "..."}
                    </button>
                  )}
                </div>
                </>
                )}
                
                {/* 추가 수수료 표시 */}
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-amber-800">추가 수수료</span>
                      <span className="text-xs text-amber-600">(금액의 10%)</span>
                    </div>
                    <span className="font-bold text-amber-700">
                      {Math.round((newWorkDay.unitPrice + newWorkDay.nightExtension) * 10000 * 0.1).toLocaleString()}원
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1 pt-1 border-t border-amber-200">
                    <span className="text-xs text-muted-foreground">현재 보유 캐시</span>
                    <span className={cn(
                      "text-sm font-medium",
                      userCashPoints >= Math.round((newWorkDay.unitPrice + newWorkDay.nightExtension) * 10000 * 0.1)
                        ? "text-green-600"
                        : "text-red-500"
                    )}>
                      {userCashPoints.toLocaleString()}P
                    </span>
                  </div>
                </div>
              </div>
              
              {/* 하단 버튼 */}
              <div className="flex gap-3 p-4 border-t border-border shrink-0">
                <Button 
                  variant="outline" 
                  className="flex-1 h-14 rounded-xl bg-muted border-0 text-foreground"
                  onClick={() => setShowAddWorkDay(false)}
                >
                  취소
                </Button>
                <Button 
                  className="flex-1 h-14 rounded-xl"
                  onClick={handleAddWorkDay}
                  disabled={!newWorkDay.date}
                >
                  작업 일정 추가
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 작업 일정 수정 모달 */}
        {showEditWorkDay && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="flex-1 overflow-y-auto p-6">
                <h2 className="text-xl font-bold text-center mb-6">
                  {localWorkDays.find(wd => wd.id === showEditWorkDay)?.dayNumber}일 차 작업 상세 수정
                </h2>
                
                {/* 날짜 선택 */}
                <button
                  onClick={() => {
                    const match = editWorkDay.date.match(/(\d+)\/(\d+)/)
                    if (match) {
                      const month = parseInt(match[1]) - 1
                      const day = parseInt(match[2])
                      setCalendarMonth(new Date(new Date().getFullYear(), month, day))
                    }
                    setShowEditCalendar(true)
                  }}
                  className="w-full bg-muted rounded-xl p-4 mb-6 flex items-center justify-center gap-2 hover:bg-muted/80 transition-colors"
                >
                  <span className="text-xl font-bold">{editWorkDay.date}</span>
                  <Calendar className="w-5 h-5 text-muted-foreground" />
                </button>
                
                {/* 달력 팝업 */}
                {showEditCalendar && (
                  <div className="absolute inset-0 z-10 bg-card rounded-2xl p-4 flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                      <button
                        onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1))}
                        className="p-2 hover:bg-muted rounded-lg"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <span className="text-lg font-bold">
                        {calendarMonth.getFullYear()}년 {calendarMonth.getMonth() + 1}월
                      </span>
                      <button
                        onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1))}
                        className="p-2 hover:bg-muted rounded-lg"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                    
                    <div className="grid grid-cols-7 gap-1 mb-2">
                      {["일", "월", "화", "수", "목", "금", "토"].map((day, i) => (
                        <div key={day} className={cn(
                          "text-center text-sm font-medium py-2",
                          i === 0 && "text-red-500",
                          i === 6 && "text-blue-500"
                        )}>
                          {day}
                        </div>
                      ))}
                    </div>
                    
                    <div className="grid grid-cols-7 gap-1 flex-1">
                      {(() => {
                        const year = calendarMonth.getFullYear()
                        const month = calendarMonth.getMonth()
                        const firstDay = new Date(year, month, 1).getDay()
                        const daysInMonth = new Date(year, month + 1, 0).getDate()
                        const days = []
                        
                        // 현재 선택된 날짜 파싱
                        const selectedMatch = editWorkDay.date.match(/(\d+)\/(\d+)/)
                        const selectedDateStr = selectedMatch 
                          ? `${year}-${selectedMatch[1].padStart(2, '0')}-${selectedMatch[2].padStart(2, '0')}`
                          : ''
                        
                        // 빈 칸
                        for (let i = 0; i < firstDay; i++) {
                          days.push(<div key={`empty-${i}`} />)
                        }
                        
                        // 날짜
                        for (let day = 1; day <= daysInMonth; day++) {
                          const date = new Date(year, month, day)
                          const dateStr = date.toISOString().split('T')[0]
                          const isSelected = dateStr === selectedDateStr
                          const dayOfWeek = date.getDay()
                          const isToday = new Date().toDateString() === date.toDateString()
                          
                          days.push(
                            <button
                              key={day}
                              onClick={() => {
                                const dayOfWeekStr = ["일", "월", "화", "수", "목", "금", "토"][dayOfWeek]
                                const displayDate = `${month + 1}/${day}(${dayOfWeekStr})`
                                setEditWorkDay({ ...editWorkDay, date: displayDate })
                                setShowEditCalendar(false)
                              }}
                              className={cn(
                                "aspect-square flex items-center justify-center rounded-lg text-sm font-medium transition-colors",
                                isSelected && "bg-primary text-primary-foreground",
                                !isSelected && isToday && "bg-primary/20 text-primary",
                                !isSelected && !isToday && "hover:bg-muted",
                                !isSelected && dayOfWeek === 0 && "text-red-500",
                                !isSelected && dayOfWeek === 6 && "text-blue-500"
                              )}
                            >
                              {day}
                            </button>
                          )
                        }
                        
                        return days
                      })()}
                    </div>
                    
                    <button
                      onClick={() => setShowEditCalendar(false)}
                      className="mt-4 w-full py-3 bg-muted rounded-xl font-medium"
                    >
                      닫기
                    </button>
                  </div>
                )}
                
                {isLadderMoving ? (
                <>
                {/* 사다리 이삿짐: 층수, 물량톤수, 금액 요약 */}
                <div className="grid grid-cols-3 gap-3 mb-2">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">층수</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">물량톤수</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">금액</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div className="rounded-lg border-2 py-3 font-bold text-center text-primary border-primary/30 bg-primary/5 text-sm">
                    {editWorkDay.floor || "-"}
                  </div>
                  <div className="rounded-lg border-2 py-3 font-bold text-center text-primary border-primary/30 bg-primary/5 text-sm">
                    {editWorkDay.tonnage || "-"}
                  </div>
                  <div className="relative">
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={editWorkDay.unitPrice}
                      onChange={(e) => setEditWorkDay({ ...editWorkDay, unitPrice: Number(e.target.value.replace(/[^0-9]/g, '')) })}
                      className="text-center font-bold h-12 pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">만원</span>
                  </div>
                </div>
                
                {/* 작업내용 선택 (상차/하차/상·하차) */}
                <p className="text-xs text-muted-foreground mb-2">작업내용</p>
                <div className="flex gap-2 mb-4">
                  {(["상차", "하차", "상·하차"] as const).map((wt) => {
                    const floorNum = parseInt((editWorkDay.floor || "5").replace(/[^0-9]/g, ""), 10) || 5
                    return (
                    <button
                      key={wt}
                      onClick={() => {
                        const isDouble = wt === "상·하차"
                        const newPrice = calculateLadderMovingPrice(floorNum, editWorkDay.tonnage, isDouble)
                        setEditWorkDay({ ...editWorkDay, workType: wt, unitPrice: newPrice ?? editWorkDay.unitPrice })
                      }}
                      className={cn(
                        "flex-1 py-3 rounded-xl border-2 font-medium text-sm transition-colors",
                        editWorkDay.workType === wt
                          ? "border-primary/30 bg-primary/5 text-primary"
                          : "border-border text-muted-foreground"
                      )}
                    >
                      {wt}
                    </button>
                    )
                  })}
                </div>
                {editWorkDay.workType === "상·하차" && (
                  <p className="text-xs text-orange-500 mb-3 -mt-2">* 상·하차 선택 시 금액이 2배 적용됩니다</p>
                )}
                
                {/* 층수 선택 (셀렉트) */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">층수 선택</p>
                    <select
                      value={editWorkDay.floor}
                      onChange={(e) => {
                        const selected = ladderFloorData.find(f => f.label === e.target.value)
                        if (selected) {
                          const isDouble = editWorkDay.workType === "상·하차"
                          const newPrice = calculateLadderMovingPrice(selected.floor, editWorkDay.tonnage, isDouble)
                          setEditWorkDay({ ...editWorkDay, floor: selected.label, unitPrice: newPrice ?? editWorkDay.unitPrice })
                        }
                      }}
                      className="w-full h-12 rounded-xl border-2 border-border bg-background px-3 text-sm font-medium focus:border-primary focus:outline-none"
                    >
                      {ladderFloorData.map((item) => (
                        <option key={item.floor} value={item.label}>
                          {item.label}({item.height})
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  {/* 물량톤수 선택 (셀렉트) */}
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">물량톤수 선택</p>
                    <select
                      value={editWorkDay.tonnage}
                      onChange={(e) => {
                        const ton = e.target.value
                        const floorNum = parseInt((editWorkDay.floor || "5").replace(/[^0-9]/g, ""), 10) || 5
                        const isDouble = editWorkDay.workType === "상·하차"
                        const newPrice = calculateLadderMovingPrice(floorNum, ton, isDouble)
                        setEditWorkDay({ ...editWorkDay, tonnage: ton, unitPrice: newPrice ?? editWorkDay.unitPrice })
                      }}
                      className="w-full h-12 rounded-xl border-2 border-border bg-background px-3 text-sm font-medium focus:border-primary focus:outline-none"
                    >
                      {["1톤짐", "2.5톤짐", "5톤짐", "6톤짐", "7.5톤짐", "10톤짐", "12.5톤짐", "15톤짐", "17.5톤짐", "20톤짐"].map((ton) => (
                        <option key={ton} value={ton}>{ton}</option>
                      ))}
                    </select>
                  </div>
                </div>
                </>
                ) : (
                <>
                {/* 사다리 현장: 층수 선택 */}
                {isLadderOnSite && (
                <div className="mb-4">
                  <p className="text-xs text-muted-foreground mb-2">층수 선택</p>
                  <select
                    value={editWorkDay.floor}
                    onChange={(e) => {
                      const newFloor = e.target.value
                      // 층수 변경 시 현재 workTime 기준으로 금액 재계산
                      const newEntry = findLadderPriceEntry(newFloor)
                      if (newEntry) {
                        const wt = editWorkDay.workTime
                        let newPrice = editWorkDay.unitPrice
                        if (wt === "하루") {
                          newPrice = newEntry.onSite.fullDay
                        } else if (wt.includes("반나절")) {
                          newPrice = newEntry.onSite.halfDay
                        } else {
                          const h = parseInt(wt)
                          if (!isNaN(h) && h >= 1) {
                            if (h <= 1) newPrice = newEntry.onSite.basic
                            else if (h <= 3) newPrice = newEntry.onSite.basic + (newEntry.onSite.extraHour * (h - 1))
                            else if (h === 4) newPrice = newEntry.onSite.halfDay
                            else if (h <= 7) newPrice = newEntry.onSite.halfDay + (newEntry.onSite.extraHour * (h - 4))
                            else if (h === 8) newPrice = newEntry.onSite.fullDay
                            else newPrice = newEntry.onSite.fullDay + (newEntry.onSite.extraHour * (h - 8))
                          }
                        }
                        setEditWorkDay({ ...editWorkDay, floor: newFloor, unitPrice: newPrice })
                      } else {
                        setEditWorkDay({ ...editWorkDay, floor: newFloor })
                      }
                    }}
                    className="w-full h-12 rounded-xl border-2 border-border bg-background px-3 text-sm font-medium focus:border-primary focus:outline-none"
                  >
                    <option value="">층수 선택</option>
                    {ladderFloorData.map((item) => (
                      <option key={item.floor} value={item.label}>
                        {item.label}({item.height})
                      </option>
                    ))}
                  </select>
                </div>
                )}
                
                {/* 스카이/사다리 현장: 작업 시간, 금액, 연장 */}
                <div className="grid grid-cols-3 gap-3 mb-2">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">작업 시간</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">금액</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">연장</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className={cn(
                    "rounded-lg border-2 py-3 font-bold text-center text-primary border-primary/30 bg-primary/5"
                  )}>
                    {editWorkDay.workTime}
                  </div>
                  <div className="relative">
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={editWorkDay.unitPrice}
                      onChange={(e) => setEditWorkDay({ ...editWorkDay, unitPrice: Number(e.target.value.replace(/[^0-9]/g, '')) })}
                      className="text-center font-bold h-12 pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">만원</span>
                  </div>
                  <div 
                    className="relative cursor-pointer"
                    onClick={() => {
                      setShowExtensionSelector(true)
                    }}
                  >
                    <Input
                      type="text"
                      readOnly
                      value={editWorkDay.nightExtension}
                      className="text-center font-bold h-12 pr-8 cursor-pointer"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">만원</span>
                  </div>
                </div>
                
                {/* 작업 시간 선택 옵션 */}
                <div className="flex gap-2 mb-6">
                  {(isLadderOnSite ? onSiteTimeOptions : workTimeOptions).map((time) => (
                  <button
                    key={time}
                    onClick={() => handleWorkTimeChange(time)}
                    className={cn(
                      "flex-1 py-3 rounded-xl border-2 font-medium transition-colors",
                      editWorkDay.workTime === time
                        ? "border-primary/30 bg-primary/5 text-primary"
                        : "border-border text-muted-foreground"
                    )}
                  >
                    {time}
                  </button>
                  ))}
                  {isLadderOnSite && (
                  <button
                    onClick={() => setShowExtraHoursPopup("edit")}
                    className={cn(
                      "flex-1 py-3 rounded-xl border-2 font-medium transition-colors",
                      onSiteExtraHours.includes(editWorkDay.workTime)
                        ? "border-primary/30 bg-primary/5 text-primary"
                        : "border-border text-muted-foreground"
                    )}
                  >
                    {onSiteExtraHours.includes(editWorkDay.workTime) ? editWorkDay.workTime : "..."}
                  </button>
                  )}
                </div>
                </>
                )}
              </div>
              
              {/* 수수료 변동 안내 */}
              {(() => {
                const originalWd = localWorkDays.find(wd => wd.id === editWorkDay.id)
                if (!originalWd) return null
                const originalFee = calcWorkDayFee(originalWd.unitPrice, originalWd.nightExtension)
                const newFee = calcWorkDayFee(editWorkDay.unitPrice, editWorkDay.nightExtension)
                const diff = newFee - originalFee
                if (diff === 0) return null
                
                // 사다리 항목별 변동 내역 계산
                const ladderChanges: { label: string; amount: number }[] = []
                
                // 사다리 현장: 층수/작업시간 변동 상세
                if (isLadderOnSite) {
                  // 현장 가격 계산 헬퍼
                  const calcOnSitePrice = (floorLabel: string, wt: string) => {
                    const entry = findLadderPriceEntry(floorLabel)
                    if (!entry) return 0
                    if (wt === "하루") return entry.onSite.fullDay
                    if (wt === "반나절" || wt.includes("반나절")) return entry.onSite.halfDay
                    const h = parseInt(wt)
                    if (!isNaN(h) && h >= 1) {
                      if (h <= 1) return entry.onSite.basic
                      else if (h <= 3) return entry.onSite.basic + (entry.onSite.extraHour * (h - 1))
                      else if (h === 4) return entry.onSite.halfDay
                      else if (h <= 7) return entry.onSite.halfDay + (entry.onSite.extraHour * (h - 4))
                      else if (h === 8) return entry.onSite.fullDay
                      else return entry.onSite.fullDay + (entry.onSite.extraHour * (h - 8))
                    }
                    return 0
                  }
                  
                  const origFloor = editOriginalLadder.floor
                  const newFloor = editWorkDay.floor
                  const origTime = editOriginalLadder.workTime
                  const newTime = editWorkDay.workTime
                  
                  // 1) 층수 변경 효과 (원본 작업시간 기준)
                  if (origFloor && newFloor && origFloor !== newFloor) {
                    const priceOrigFloor = calcOnSitePrice(origFloor, origTime)
                    const priceNewFloor = calcOnSitePrice(newFloor, origTime)
                    const floorDiff = (priceNewFloor - priceOrigFloor) * 10000 * 0.1
                    if (floorDiff !== 0) {
                      ladderChanges.push({
                        label: `층수 변경 (${origFloor} → ${newFloor})`,
                        amount: floorDiff,
                      })
                    }
                  }
                  
                  // 2) 작업시간 변경 효과 (변경된 층수 기준)
                  if (origTime && newTime && origTime !== newTime) {
                    const currentFloor = newFloor || origFloor
                    const priceOrigTime = calcOnSitePrice(currentFloor, origTime)
                    const priceNewTime = calcOnSitePrice(currentFloor, newTime)
                    const timeDiff = (priceNewTime - priceOrigTime) * 10000 * 0.1
                    if (timeDiff !== 0) {
                      ladderChanges.push({
                        label: `작업시간 변경 (${origTime} → ${newTime})`,
                        amount: timeDiff,
                      })
                    }
                  }
                }
                
                if (isLadderMoving) {
                  const origFloorNum = parseInt((editOriginalLadder.floor || "0").replace(/[^0-9]/g, ""), 10) || 0
                  const newFloorNum = parseInt((editWorkDay.floor || "0").replace(/[^0-9]/g, ""), 10) || 0
                  const origTonnage = editOriginalLadder.tonnage
                  const newTonnage = editWorkDay.tonnage
                  const origWorkType = editOriginalLadder.workType
                  const newWorkType = editWorkDay.workType
                  
                  // 기준: 원본의 단가(상·하차 적용 전 base)
                  const origBase = calculateLadderMovingPrice(origFloorNum, origTonnage, false) || 0
                  
                  // 1) 층수 변경 효과
                  if (editOriginalLadder.floor !== editWorkDay.floor && origFloorNum > 0 && newFloorNum > 0) {
                    const priceWithNewFloor = calculateLadderMovingPrice(newFloorNum, origTonnage, false) || 0
                    const floorDiff = priceWithNewFloor - origBase
                    if (floorDiff !== 0) {
                      ladderChanges.push({
                        label: `층수 변경 (${editOriginalLadder.floor} → ${editWorkDay.floor})`,
                        amount: floorDiff * 10000 * 0.1,
                      })
                    }
                  }
                  
                  // 2) 물량톤수 변경 효과 (현재 층수 기준)
                  if (origTonnage !== newTonnage && newFloorNum > 0) {
                    const priceOldTon = calculateLadderMovingPrice(newFloorNum, origTonnage, false) || 0
                    const priceNewTon = calculateLadderMovingPrice(newFloorNum, newTonnage, false) || 0
                    const tonDiff = priceNewTon - priceOldTon
                    if (tonDiff !== 0) {
                      ladderChanges.push({
                        label: `물량톤수 변경 (${origTonnage} → ${newTonnage})`,
                        amount: tonDiff * 10000 * 0.1,
                      })
                    }
                  }
                  
                  // 3) 작업내용 변경 효과 (현재 층수/톤수 기준)
                  if (origWorkType !== newWorkType && newFloorNum > 0) {
                    const currentBase = calculateLadderMovingPrice(newFloorNum, newTonnage, false) || 0
                    const priceOldType = origWorkType === "상·하차" ? currentBase * 2 : currentBase
                    const priceNewType = newWorkType === "상·하차" ? currentBase * 2 : currentBase
                    const typeDiff = priceNewType - priceOldType
                    if (typeDiff !== 0) {
                      ladderChanges.push({
                        label: `작업내용 변경 (${origWorkType} → ${newWorkType})`,
                        amount: typeDiff * 10000 * 0.1,
                      })
                    }
                  }
                }
                
                // 수수료 산출 근거 계산
                const eqInfo = getEquipmentInfo()
                const typeFeeAmount = eqInfo?.type === "ladder" 
                  ? (eqInfo.subType === "onSite" || eqInfo.subType === "현장" ? FeePolicy.LADDER_TYPE_FEE.onsite : FeePolicy.LADDER_TYPE_FEE.moving) 
                  : 0
                const typeLabel = eqInfo?.type === "ladder" ? (eqInfo.subType === "onSite" || eqInfo.subType === "현장" ? "현장" : "이삿짐") : ""
                const origBaseFee = Math.round((originalWd.unitPrice + originalWd.nightExtension) * 10000 * FeePolicy.BASE_RATE)
                const newBaseFee = Math.round((editWorkDay.unitPrice + editWorkDay.nightExtension) * 10000 * FeePolicy.BASE_RATE)
                
                return (
                  <div className={cn(
                    "mx-4 mb-2 rounded-xl p-3 text-xs space-y-1.5",
                    diff > 0 ? "bg-red-50 border border-red-200" : "bg-blue-50 border border-blue-200"
                  )}>
                    <p className="font-semibold text-sm text-foreground">수수료 변동 내역</p>
                    {isAdmin && (
                    <>
                    <div className="flex justify-between text-muted-foreground">
                      <span>기존 수수료</span>
                      <span>{originalFee.toLocaleString()}원</span>
                    </div>
                    {eqInfo?.type === "ladder" && (
                    <div className="text-[10px] text-muted-foreground/70 pl-2">
                      {origBaseFee.toLocaleString()}원 (10%) + {typeFeeAmount.toLocaleString()}원 ({typeLabel})
                    </div>
                    )}
                    <div className="flex justify-between text-muted-foreground">
                      <span>변경 수수료</span>
                      <span>{newFee.toLocaleString()}원</span>
                    </div>
                    {eqInfo?.type === "ladder" && (
                    <div className="text-[10px] text-muted-foreground/70 pl-2">
                      {newBaseFee.toLocaleString()}원 (10%) + {typeFeeAmount.toLocaleString()}원 ({typeLabel})
                    </div>
                    )}
                    
                    {/* 사다리 항목별 변동 상세 */}
                    {(isLadderMoving || isLadderOnSite) && ladderChanges.length > 0 && (
                      <>
                        <div className="border-t border-border my-1" />
                        <p className="font-medium text-muted-foreground">변동 상세</p>
                        {ladderChanges.map((change, idx) => (
                          <div key={idx} className="flex justify-between">
                            <span className="text-muted-foreground">{change.label}</span>
                            <span className={cn(
                              "font-medium",
                              change.amount > 0 ? "text-red-500" : "text-blue-500"
                            )}>
                              {change.amount > 0 ? "+" : "-"}{Math.abs(Math.round(change.amount)).toLocaleString()}원
                            </span>
                          </div>
                        ))}
                      </>
                    )}
                    </>
                    )}
                    
                    <div className="border-t border-border my-1" />
                    <div className={cn(
                      "flex justify-between font-semibold text-sm",
                      diff > 0 ? "text-red-600" : "text-blue-600"
                    )}>
                      <span>{diff > 0 ? "추가 결제액" : "환불 예정액"}</span>
                      <span>{diff > 0 ? "+" : "-"}{Math.abs(diff).toLocaleString()}원</span>
                    </div>
                    {diff > 0 && (
                      <p className="text-muted-foreground">내 포인트: {userCashPoints.toLocaleString()}원</p>
                    )}
                  </div>
                )
              })()}
              
              {/* 하단 버튼 */}
              <div className="flex gap-3 p-4 border-t border-border shrink-0">
                <Button 
                  variant="outline" 
                  className="flex-1 h-14 rounded-xl bg-muted border-0 text-foreground"
                  onClick={() => setShowEditWorkDay(null)}
                >
                  취소
                </Button>
                <Button 
                  className="flex-1 h-14 rounded-xl"
                  onClick={handleEditWorkDayPreCheck}
                >
                  수정하기
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 수수료 변동 확인 팝업 */}
        {showFeeConfirmPopup && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" onClick={() => setShowFeeConfirmPopup(null)} />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl p-6">
              {showFeeConfirmPopup.type === "increase" && (
                <>
                  <h3 className="text-lg font-bold text-center mb-4">수수료 추가 결제 안내</h3>
                  <div className="space-y-2 text-sm mb-4">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">기존 수수료</span>
                      <span>{showFeeConfirmPopup.originalFee.toLocaleString()}원</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">변경 수수료</span>
                      <span>{showFeeConfirmPopup.newFee.toLocaleString()}원</span>
                    </div>
                    <div className="border-t border-border my-2" />
                    <div className="flex justify-between font-semibold text-red-600">
                      <span>추가 결제액</span>
                      <span>+{showFeeConfirmPopup.diff.toLocaleString()}원</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground text-xs mt-2">
                      <span>내 포인트</span>
                      <span>{userCashPoints.toLocaleString()}원</span>
                    </div>
                  </div>
                  <p className="text-sm text-center text-muted-foreground mb-6">
                    수정 시 포인트에서 {showFeeConfirmPopup.diff.toLocaleString()}원이 추가 결제됩니다.
                  </p>
                  <div className="flex gap-3">
                    <Button variant="outline" className="flex-1 h-12 rounded-xl bg-transparent" onClick={() => setShowFeeConfirmPopup(null)}>취소</Button>
                    <Button className="flex-1 h-12 rounded-xl" onClick={handleFeeConfirmAndEdit}>결제하고 수정</Button>
                  </div>
                </>
              )}
              {showFeeConfirmPopup.type === "insufficient" && (
                <>
                  <h3 className="text-lg font-bold text-center mb-4">포인트 부족</h3>
                  <div className="space-y-2 text-sm mb-4">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">추가 필요 수수료</span>
                      <span className="text-red-600 font-semibold">+{showFeeConfirmPopup.diff.toLocaleString()}원</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">내 포인트</span>
                      <span>{userCashPoints.toLocaleString()}원</span>
                    </div>
                    <div className="flex justify-between font-semibold text-red-600">
                      <span>부족 금액</span>
                      <span>{(showFeeConfirmPopup.diff - userCashPoints).toLocaleString()}원</span>
                    </div>
                  </div>
                  <p className="text-sm text-center text-muted-foreground mb-6">
                    포인트가 부족합니다. 충전 후 다시 시도해주세요.
                  </p>
                  <div className="flex gap-3">
                    <Button variant="outline" className="flex-1 h-12 rounded-xl bg-transparent" onClick={() => setShowFeeConfirmPopup(null)}>닫기</Button>
                    <Button className="flex-1 h-12 rounded-xl bg-green-600 hover:bg-green-700" onClick={() => {
                      setShowFeeConfirmPopup(null)
                      setShowEditWorkDay(null)
                      if (onNavigateToCharge) onNavigateToCharge()
                    }}>충전하기</Button>
                  </div>
                </>
              )}
              {showFeeConfirmPopup.type === "decrease" && (
                <>
                  <h3 className="text-lg font-bold text-center mb-4">수수료 환불 안내</h3>
                  <div className="space-y-2 text-sm mb-4">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">기존 수수료</span>
                      <span>{showFeeConfirmPopup.originalFee.toLocaleString()}원</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">변경 수수료</span>
                      <span>{showFeeConfirmPopup.newFee.toLocaleString()}원</span>
                    </div>
                    <div className="border-t border-border my-2" />
                    <div className="flex justify-between font-semibold text-blue-600">
                      <span>환불 예정액</span>
                      <span>{showFeeConfirmPopup.diff.toLocaleString()}원</span>
                    </div>
                  </div>
                  <p className="text-sm text-center text-muted-foreground mb-6">
                    수정 시 {showFeeConfirmPopup.diff.toLocaleString()}원이 포인트로 환불됩니다.
                  </p>
                  <div className="flex gap-3">
                    <Button variant="outline" className="flex-1 h-12 rounded-xl bg-transparent" onClick={() => setShowFeeConfirmPopup(null)}>취소</Button>
                    <Button className="flex-1 h-12 rounded-xl" onClick={handleFeeConfirmAndEdit}>환불받고 수정</Button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        
        {/* 수수료 처리 결과 안내 팝업 */}
        {showFeeResultPopup && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl p-6 text-center">
              <div className={cn(
                "w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4",
                showFeeResultPopup.type === "deducted" ? "bg-red-100" : "bg-blue-100"
              )}>
                <Check className={cn(
                  "w-7 h-7",
                  showFeeResultPopup.type === "deducted" ? "text-red-600" : "text-blue-600"
                )} />
              </div>
              <h3 className="text-lg font-bold mb-2">
                {showFeeResultPopup.type === "deducted" ? "수수료 추가 결제 완료" : "수수료 환불 완료"}
                </h3>
                <p className="text-sm text-muted-foreground">
                {showFeeResultPopup.type === "deducted"
                ? `${showFeeResultPopup.amount.toLocaleString()}원이 포인트에서 추가 결제되었습니다.`
                : `${showFeeResultPopup.amount.toLocaleString()}원이 포인트로 환불되었습니다.`
                }
              </p>
              <Button className="w-full h-12 rounded-xl" onClick={() => setShowFeeResultPopup(null)}>
                확인
              </Button>
            </div>
          </div>
        )}

        {/* 야간 연장 선택 모달 */}
        {showNightExtensionModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
              <div className="p-6">
                <h2 className="text-xl font-bold text-center mb-6">야간 연장</h2>
                
                {getNightExtensionType() === "hourly" ? (
                  <>
                    {/* 시간당 단가 방식 (스카이, 사다리-현장) */}
                    <p className="text-sm text-muted-foreground text-center mb-4">
                      추가 시간을 선택해주세요
                    </p>
                    
                    <div className="flex flex-wrap gap-2 mb-6">
                      {[1, 2, 3, 4, 5].map((hour) => (
                        <button
                          key={hour}
                          onClick={() => setNightExtensionHours(hour)}
                          className={cn(
                            "flex-1 min-w-[60px] py-3 rounded-xl border-2 font-medium transition-colors",
                            nightExtensionHours === hour 
                              ? "border-primary bg-primary/10 text-primary" 
                              : "border-border text-muted-foreground"
                          )}
                        >
                          {hour}시간
                        </button>
                      ))}
                    </div>
                    
                    {/* 계산된 금액 표시 */}
                    <div className="bg-muted rounded-xl p-4 mb-6">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">추가 시간</span>
                        <span className="font-bold">{nightExtensionHours}시간</span>
                      </div>
                      <div className="flex justify-between items-center mt-2">
                        <span className="text-muted-foreground">시간당 단가</span>
                        <span className="font-bold">
                          {nightExtensionHours > 0 ? Math.round(calculateNightExtensionPrice(nightExtensionHours) / nightExtensionHours) : 0}만원
                        </span>
                      </div>
                      <div className="border-t border-border mt-3 pt-3 flex justify-between items-center">
                        <span className="font-medium">총 금액</span>
                        <span className="text-xl font-bold text-primary">
                          {calculateNightExtensionPrice(nightExtensionHours)}만원
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* 직접 입력 방식 (사다리-이삿짐) */}
                    <p className="text-sm text-muted-foreground text-center mb-4">
                      이삿짐 작업은 시간당 단가가 없습니다.<br />
                      추가 금액을 직접 입력해주세요.
                    </p>
                    
                    <div className="relative mb-6">
                      <Input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={nightExtensionCustomAmount || ""}
                        onChange={(e) => setNightExtensionCustomAmount(Number(e.target.value.replace(/[^0-9]/g, '')))}
                        placeholder="금액 입력"
                        className="text-center font-bold h-14 pr-12 text-xl"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground">만원</span>
                    </div>
                  </>
                )}
                
                <div className="flex gap-3">
                  <Button 
                    variant="outline" 
                    className="flex-1 h-14 rounded-xl bg-muted border-0 text-foreground"
                    onClick={() => setShowNightExtensionModal(false)}
                  >
                    취소
                  </Button>
                  <Button 
                    className="flex-1 h-14 rounded-xl"
                    onClick={() => {
                      const amount = getNightExtensionType() === "hourly" 
                        ? calculateNightExtensionPrice(nightExtensionHours)
                        : nightExtensionCustomAmount
                      setEditWorkDay({ ...editWorkDay, nightExtension: amount })
                      setShowNightExtensionModal(false)
                    }}
                  >
                    확인
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 연장 선택 모달 (일/반나절/시간) */}
        {showExtensionSelector && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
              <div className="p-6">
                <h2 className="text-xl font-bold text-center mb-6">연장</h2>
                
                {/* 일 (하루) */}
                <div className="mb-4">
                  <p className="text-sm font-medium text-destructive mb-2">일</p>
                  <button
                    onClick={() => handleExtensionSelect("day")}
                    className="w-full py-3 rounded-xl border-2 border-border text-center font-medium hover:border-primary/30 hover:bg-primary/5 transition-colors"
                  >
                    하루
                  </button>
                </div>
                
                {/* 반나절 (오전/오후) */}
                <div className="mb-4">
                  <p className="text-sm font-medium text-destructive mb-2">반나절</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleExtensionSelect("half", "morning")}
                      className="flex-1 py-3 rounded-xl border-2 border-border text-center font-medium hover:border-primary/30 hover:bg-primary/5 transition-colors"
                    >
                      오전
                    </button>
                    <button
                      onClick={() => handleExtensionSelect("half", "afternoon")}
                      className="flex-1 py-3 rounded-xl border-2 border-border text-center font-medium hover:border-primary/30 hover:bg-primary/5 transition-colors"
                    >
                      오후
                    </button>
                  </div>
                </div>
                
                {/* 시간 (1시간~4시간) */}
                <div className="mb-6">
                  <p className="text-sm font-medium text-destructive mb-2">시간</p>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4].map((hour) => (
                      <button
                        key={hour}
                        onClick={() => handleExtensionSelect("hour", undefined, hour)}
                        className="flex-1 py-3 rounded-xl border-2 border-border text-center font-medium hover:border-primary/30 hover:bg-primary/5 transition-colors"
                      >
                        {hour}시간
                      </button>
                    ))}
                  </div>
                </div>
                
                <Button 
                  variant="outline" 
                  className="w-full h-14 rounded-xl bg-muted border-0 text-foreground"
                  onClick={() => setShowExtensionSelector(false)}
                >
                  취소
                </Button>
              </div>
            </div>
          </div>
        )}
        
        {/* 사다리 현장 추가 시간 선택 팝업 (5~12시간) */}
        {showExtraHoursPopup && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" onClick={() => setShowExtraHoursPopup(null)} />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden shadow-xl">
              <div className="p-6">
                <h2 className="text-lg font-bold text-center mb-5">시간 선택</h2>
                <div className="grid grid-cols-4 gap-2 mb-6">
                  {onSiteExtraHours.map((time) => (
                    <button
                      key={time}
                      onClick={() => {
                        if (showExtraHoursPopup === "edit") {
                          handleWorkTimeChange(time)
                        } else {
                          handleNewWorkTimeChange(time)
                        }
                        setShowExtraHoursPopup(null)
                      }}
                      className={cn(
                        "py-3 rounded-xl border-2 font-medium transition-colors text-sm",
                        (showExtraHoursPopup === "edit" ? editWorkDay.workTime : newWorkDay.workTime) === time
                          ? "border-primary/30 bg-primary/5 text-primary"
                          : "border-border text-muted-foreground hover:border-primary/30 hover:bg-primary/5"
                      )}
                    >
                      {time}
                    </button>
                  ))}
                </div>
                <Button 
                  variant="outline" 
                  className="w-full h-14 rounded-xl bg-muted border-0 text-foreground"
                  onClick={() => setShowExtraHoursPopup(null)}
                >
                  취소
                </Button>
              </div>
            </div>
          </div>
        )}
        
        {/* 연장 금액 확인 팝업 */}
        {showExtensionPricePopup && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <button 
                    onClick={() => setShowExtensionPricePopup(false)}
                    className="p-2 hover:bg-muted rounded-lg"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-lg font-bold">작업 비용</h2>
                  <button 
                    onClick={() => {
                      // 금액 재계산 (초기화)
                      const price = calculateExtensionPrice(extensionType!, extensionHalfType || undefined, extensionHours || undefined)
                      setCalculatedExtensionPrice(price)
                    }}
                    className="p-2 text-primary hover:bg-muted rounded-lg"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
                
                {/* 금액 표시 및 조정 */}
                <div className="bg-muted rounded-xl p-6 mb-6">
                  <div className="flex items-center justify-center gap-4">
                    <button
                      onClick={() => setCalculatedExtensionPrice(Math.max(0, calculatedExtensionPrice - 1))}
                      className="w-12 h-12 rounded-lg bg-primary/80 text-white font-bold text-2xl flex items-center justify-center hover:bg-primary transition-colors"
                    >
                      -
                    </button>
                    <div className="text-center">
                      <span className="text-3xl font-bold">{(calculatedExtensionPrice * 10000).toLocaleString()}</span>
                      <span className="text-lg ml-1">원</span>
                    </div>
                    <button
                      onClick={() => setCalculatedExtensionPrice(calculatedExtensionPrice + 1)}
                      className="w-12 h-12 rounded-lg bg-primary/80 text-white font-bold text-2xl flex items-center justify-center hover:bg-primary transition-colors"
                    >
                      +
                    </button>
                  </div>
                  <p className="text-center text-sm text-muted-foreground mt-2">
                    {calculatedExtensionPrice}만원
                  </p>
                </div>
                
                <Button 
                  className="w-full h-14 rounded-xl bg-primary hover:bg-primary/90"
                  onClick={confirmExtensionPrice}
                >
                  확인
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 전자작업확인서 요청 선택 팝업 */}
        {showWorkConfirmRequest && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
            <div className="absolute inset-0 bg-black/50" onClick={() => setShowWorkConfirmRequest(null)} />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
              <div className="p-6">
                {(() => {
                  const workDay = localWorkDays.find(wd => wd.id === showWorkConfirmRequest)
                  if (!workDay) return null
                  const dayIndex = localWorkDays.findIndex(wd => wd.id === showWorkConfirmRequest) + 1
                  const totalPrice = (workDay.unitPrice || 60) + (workDay.nightExtension || 0)
                  
                  return (
                    <>
                      <h2 className="text-xl font-bold text-center mb-6">{dayIndex}일차 전자작업확인서</h2>
                      
                      {/* 작업 정보 요약 */}
                      <div className="bg-muted/50 rounded-xl p-4 mb-6">
                        <div className="grid grid-cols-3 gap-4 text-center">
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">작업시간</p>
                            <p className="font-semibold">{workDay.workTime || "하루"}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">금액</p>
                            <p className="font-semibold">{workDay.unitPrice || 60}만원</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">연장</p>
                            <p className="font-semibold">{workDay.nightExtension || 0}만원</p>
                          </div>
                        </div>
                        <div className="border-t border-border mt-3 pt-3">
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-muted-foreground">총 금액</span>
                            <span className="text-lg font-bold text-primary">{totalPrice}만원</span>
                          </div>
                        </div>
                      </div>
                      
                      {/* 직접서명 / 원격서명 버튼 */}
                      <div className="space-y-3">
                        <Button
                          className="w-full h-14 rounded-xl bg-primary hover:bg-primary/90"
                          onClick={() => {
                            setShowWorkConfirmRequest(null)
                            setShowDirectSignature(showWorkConfirmRequest)
                            setPayerInfo({ companyName: "", phone: "" })
                            setSignatureData(null)
                          }}
                        >
                          직접서명
                        </Button>
                        <Button
                          variant="outline"
                          className="w-full h-14 rounded-xl border-primary text-primary bg-transparent hover:bg-primary/5"
                          onClick={() => {
                            setShowWorkConfirmRequest(null)
                            setShowRemoteSignature(showWorkConfirmRequest)
                            setPayerInfo({ companyName: "", phone: "" })
                            setSignatureData(null)
                          }}
                        >
                          원격서명
                        </Button>
                        <Button
                          variant="ghost"
                          className="w-full h-12 text-muted-foreground"
                          onClick={() => setShowWorkConfirmRequest(null)}
                        >
                          취소
                        </Button>
                      </div>
                    </>
                  )
                })()}
              </div>
            </div>
          </div>
        )}
        
        {/* 직접서명 팝업 */}
        {showDirectSignature && (
          <div className="fixed inset-0 z-[60] flex flex-col bg-background">
            {/* 헤더 */}
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold">작업확인서 서명하기</h2>
              <button
                onClick={() => setShowDirectSignature(null)}
                className="p-2 hover:bg-muted rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4">
              {(() => {
                const workDay = localWorkDays.find(wd => wd.id === showDirectSignature)
                if (!workDay || !selectedOrder) return null
                const dayIndex = localWorkDays.findIndex(wd => wd.id === showDirectSignature) + 1
                const totalPrice = ((workDay.unitPrice || 60) + (workDay.nightExtension || 0)) * 10000
                
                return (
                  <>
                    {/* 작업내용 섹션 */}
                    <div className="mb-6">
                      <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">작업내용</h3>
                      <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
                        <p>장비정보: {selectedOrder.equipmentType === "sky" ? "스카이" : "사다리"}/{selectedOrder.tonnage || ""}{selectedOrder.length ? `/${selectedOrder.length}` : ""}</p>
                        <p>작업일시: {workDay.date} {selectedOrder.arrivalTime || "08:00"}</p>
                        <p>현장주소: {selectedOrder.location || selectedOrder.address || selectedOrder.siteAddress || ""}</p>
                        <p>작업일정: {selectedOrder.workDuration || workDay.workTime || "하루"}</p>
                        <p>작업내용: {selectedOrder.workContent || workDay.workContent || ""}</p>
                        <p>작업금액: {(selectedOrder.price || totalPrice).toLocaleString()}원</p>
                        {selectedOrder.paymentType && <p>결제방법: {selectedOrder.paymentType}</p>}
                      </div>
                    </div>

                    {/* 기사 정보 */}
                    <div className="mb-6">
                      <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">기사 정보</h3>
                      <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
                        <p>작업기사: {selectedOrder.assignedTo || "-"}</p>
                      </div>
                    </div>
                    
{/* 결재처 정보 (선택) */}
  <div className="mb-6">
  <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">결재처 정보 <span className="text-sm font-normal text-muted-foreground">(선택)</span></h3>
  <div className="space-y-3">
  <Input
  placeholder="업체명(이름)"
                          value={payerInfo.companyName}
                          onChange={(e) => setPayerInfo({ ...payerInfo, companyName: e.target.value })}
                          className="h-12"
                        />
                        <Input
                          placeholder="전화번호"
                          value={payerInfo.phone}
                          onChange={(e) => setPayerInfo({ ...payerInfo, phone: e.target.value })}
                          className="h-12"
                        />
                      </div>
                    </div>
                    
                    {/* 서명 영역 */}
                    <div className="mb-6">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold border-l-4 border-primary pl-2">서명</h3>
                        <button 
                          onClick={clearSignatureCanvas}
                          className="text-sm text-muted-foreground hover:text-foreground"
                        >
                          지우기
                        </button>
                      </div>
                      <div className="relative border-2 border-dashed border-border rounded-xl overflow-hidden bg-white">
                        <canvas
                          ref={signatureCanvasRef}
                          className="w-full h-40 touch-none"
                          onMouseDown={startDrawing}
                          onMouseMove={draw}
                          onMouseUp={stopDrawing}
                          onMouseLeave={stopDrawing}
                          onTouchStart={startDrawing}
                          onTouchMove={draw}
                          onTouchEnd={stopDrawing}
                        />
                        {!signatureData && (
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
                )
              })()}
            </div>
            
            {/* 하단 버튼 */}
            <div className="flex gap-3 p-4 border-t">
              <Button
                variant="outline"
                className="flex-1 h-14 rounded-xl bg-transparent"
                onClick={() => {
                  setShowDirectSignature(null)
                  setSignatureData(null)
                  setPayerInfo({ companyName: "", phone: "" })
                }}
              >
                취소
              </Button>
              <Button
                className="flex-1 h-14 rounded-xl"
                onClick={() => saveWorkConfirmation(showDirectSignature)}
              >
                저장
              </Button>
            </div>
          </div>
        )}
        
        {/* 원격서명 팝업 */}
        {showRemoteSignature && (
          <div className="fixed inset-0 z-[60] flex flex-col bg-background">
            {/* 헤더 */}
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold">작업확인서 서명하기</h2>
              <button
                onClick={() => setShowRemoteSignature(null)}
                className="p-2 hover:bg-muted rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4">
              {(() => {
                const workDay = localWorkDays.find(wd => wd.id === showRemoteSignature)
                if (!workDay || !selectedOrder) return null
                
                const dayIndex = localWorkDays.findIndex(wd => wd.id === showRemoteSignature) + 1
                const totalPrice = ((workDay.unitPrice || 60) + (workDay.nightExtension || 0)) * 10000
                
                return (
                  <>
                    {/* 작업 정보 요약 */}
                    <div className="mb-6">
                      <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">작업내용</h3>
                      <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
                        <p>장비정보: {selectedOrder.equipmentType === "sky" ? "스카이" : "사다리"}/{selectedOrder.tonnage || ""}{selectedOrder.length ? `/${selectedOrder.length}` : ""}</p>
                        <p>작업일시: {workDay.date} {selectedOrder.arrivalTime || "08:00"}</p>
                        <p>현장주소: {selectedOrder.location || selectedOrder.address || selectedOrder.siteAddress || ""}</p>
                        <p>작업일정: {selectedOrder.workDuration || workDay.workTime || "하루"}</p>
                        <p>작업내용: {selectedOrder.workContent || workDay.workContent || ""}</p>
                        <p>작업금액: {(selectedOrder.price || totalPrice).toLocaleString()}원</p>
                        {selectedOrder.paymentType && <p>결제방법: {selectedOrder.paymentType}</p>}
                      </div>
                    </div>

                    {/* 기사 정보 */}
                    <div className="mb-6">
                      <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">기사 정보</h3>
                      <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
                        <p>작업기사: {selectedOrder.assignedTo || "-"}</p>
                      </div>
                    </div>
                    
                    {/* 서명 요청 대상 선택 */}
                    <div className="mb-6">
                      <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">서명 요청 대상</h3>
                      <div className="space-y-3">
                        <button
                          type="button"
                          onClick={() => setRemoteSignatureTarget("orderer")}
                          className={`w-full p-4 rounded-xl border-2 text-left transition-colors ${
                            remoteSignatureTarget === "orderer" 
                              ? "border-primary bg-primary/5" 
                              : "border-border bg-muted/30"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                              remoteSignatureTarget === "orderer" ? "border-primary" : "border-muted-foreground"
                            }`}>
                              {remoteSignatureTarget === "orderer" && (
                                <div className="w-3 h-3 rounded-full bg-primary" />
                              )}
                            </div>
                            <div>
                              <p className="font-medium">발주자에게 요청</p>
                              <p className="text-sm text-muted-foreground">앱 알림으로 서명 요청</p>
                            </div>
                          </div>
                        </button>
                        
                        <button
                          type="button"
                          onClick={() => setRemoteSignatureTarget("phone")}
                          className={`w-full p-4 rounded-xl border-2 text-left transition-colors ${
                            remoteSignatureTarget === "phone" 
                              ? "border-primary bg-primary/5" 
                              : "border-border bg-muted/30"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                              remoteSignatureTarget === "phone" ? "border-primary" : "border-muted-foreground"
                            }`}>
                              {remoteSignatureTarget === "phone" && (
                                <div className="w-3 h-3 rounded-full bg-primary" />
                              )}
                            </div>
                            <div>
                              <p className="font-medium">전화번호로 요청</p>
                              <p className="text-sm text-muted-foreground">문자로 서명 링크 전송</p>
                            </div>
                          </div>
                        </button>
                        
                        {remoteSignatureTarget === "phone" && (
                          <div className="mt-3">
                            <Input
                              placeholder="전화번호 입력 (예: 010-1234-5678)"
                              value={remoteSignaturePhone}
                              onChange={(e) => setRemoteSignaturePhone(e.target.value)}
                              className="h-12"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
                      <p className="text-sm text-amber-700 text-center">
                        {remoteSignatureTarget === "orderer" ? (
                          <>
                            발주자에게 서명 요청이 전송됩니다.<br />
                            발주자가 서명을 완료하면 알림으로 알려드립니다.
                          </>
                        ) : (
                          <>
                            입력한 전화번호로 서명 링크가 전송됩니다.<br />
                            링크를 통해 로그인 없이 서명할 수 있습니다.
                          </>
                        )}
                        <span className="text-xs text-amber-600 mt-1 block">
                          (결재처 정보는 서명자가 서명 시 입력합니다)
                        </span>
                      </p>
                    </div>
                    
                    {remoteSignatureSent && (
                      <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4">
                        <p className="text-sm text-green-700 text-center">
                          서명 요청이 전송되었습니다.<br />
                          서명 완료 전까지 전화번호를 수정하여 재전송할 수 있습니다.
                        </p>
                      </div>
                    )}
                  </>
                )
              })()}
            </div>
            
            {/* 하단 버튼 */}
            <div className="flex gap-3 p-4 border-t">
<Button
  variant="outline"
  className="flex-1 h-14 rounded-xl bg-transparent"
  onClick={() => {
  // 상태 유지하며 팝업만 닫기 (서명 완료 전까지 상태 유지)
  setShowRemoteSignature(null)
  }}
  >
  저장닫기
  </Button>
              <Button
                className="flex-1 h-14 rounded-xl bg-amber-500 hover:bg-amber-600"
                onClick={() => {
                  const workDay = localWorkDays.find(wd => wd.id === showRemoteSignature)
                  if (!workDay || !selectedOrder) return
                  
                  // 전화번호 입력 검증
                  if (remoteSignatureTarget === "phone" && !remoteSignaturePhone.trim()) {
                    alert("전화번호를 입력해주세요.")
                    return
                  }
                  
                  const dayIndex = localWorkDays.findIndex(wd => wd.id === showRemoteSignature) + 1
                  const totalPrice = ((workDay.unitPrice || 60) + (workDay.nightExtension || 0)) * 10000
                  
                  // 서명 토큰 생성 (실제 서비스에서는 백엔드에서 생성)
                  const signatureToken = `sign-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
                  
// 활동 로그 기록 - 전자작업확인서 요청
  addActivityLog(selectedOrder.id, {
    type: "confirmation_request",
    message: `${dayIndex}일차 전자작업확인서 요청`,
    dayNumber: dayIndex,
    details: remoteSignatureTarget === "orderer" ? "발주자에게 서명 요청" : "수주자에게 서명 요청",
  })
  
if (remoteSignatureTarget === "orderer") {
  // 발주자에게 알림 추가 - NotificationService 사용
  const ordererId = selectedOrder.ordererId || "orderer-default"
  
  NotificationService.sendConfirmationRequest(
    ordererId,
    {
      id: currentUser?.id || "user-001",
      name: currentUser?.name || selectedOrder.assignedTo || "수주자",
    },
    selectedOrder.id,
    dayIndex,
    totalPrice,
    {
      workDayId: showRemoteSignature,
      dayIndex,
      totalPrice,
      payerInfo: { companyName: "", phone: "" },
      workDayDate: workDay.date,
      workTime: workDay.workTime || "하루",
      unitPrice: workDay.unitPrice || 60,
      nightExtension: workDay.nightExtension || 0,
      contractorId: currentUser?.id || "user-001",
      operator: currentUser?.name || selectedOrder.assignedTo || "수주자",
      vehicleNumber: selectedOrder.vehicleNumber || "",
      equipment: `${selectedOrder.equipmentType || selectedOrder.equipment} ${selectedOrder.tonnage}`,
      address: selectedOrder.location || selectedOrder.address || "",
      workRecord: workDay.workRecord || "",
    }
  )
  alert("발주자에게 서명 요청이 전송되었습니다.")
                  } else {
                    // 전화번호로 문자 전송 (실제 서비스에서는 SMS API 호출)
                    // 서명 데이터를 로컬스토리지에 저장 (실제 서비스에서는 DB)
                    const signatureRequest = {
                      token: signatureToken,
                      orderId: selectedOrder.id,
                      workDayId: showRemoteSignature,
                      dayIndex,
                      totalPrice,
                      phone: remoteSignaturePhone,
                      workInfo: {
                        assignedTo: selectedOrder.assignedTo || currentUser?.name || "수주자",
                        vehicleNumber: selectedOrder.vehicleNumber || "",
                        equipmentType: selectedOrder.equipmentType,
                        tonnage: selectedOrder.tonnage,
                        length: selectedOrder.length,
                        date: workDay.date,
                        arrivalTime: selectedOrder.arrivalTime || "08:00",
                        location: selectedOrder.location || selectedOrder.address || selectedOrder.siteAddress || "",
                        workDuration: selectedOrder.workDuration || workDay.workTime || "하루",
                        workContent: selectedOrder.workContent || workDay.workContent || "",
                        price: selectedOrder.price || totalPrice,
                        paymentType: selectedOrder.paymentType || "",
                      },
                      createdAt: new Date().toISOString(),
                      status: "pending",
                    }
                    
                    // 기존 요청 목록에 추가
                    const existingRequests = JSON.parse(localStorage.getItem("remoteSignatureRequests") || "[]")
                    // 같은 workDayId의 이전 요청 제거 (재전송 시)
                    const filteredRequests = existingRequests.filter((r: any) => r.workDayId !== showRemoteSignature)
                    filteredRequests.push(signatureRequest)
                    localStorage.setItem("remoteSignatureRequests", JSON.stringify(filteredRequests))
                    
                    // 실제 서비스에서는 여기서 SMS API 호출
                    // 데모에서는 URL 복사 가능하도록 알림 표시
                    const signUrl = `${window.location.origin}/sign/${signatureToken}`
                    alert(`서명 요청이 전송되었습니다.\n\n전화번호: ${remoteSignaturePhone}\n서명 링크: ${signUrl}\n\n(데모: 링크가 클립보드에 복사되었습니다)`)
                    navigator.clipboard.writeText(signUrl).catch(() => {})
                  }
                  
                  setRemoteSignatureSent(true)
                  // 발주자 선택 시에만 팝업 닫기, 전화번호 선택 시에는 재전송 가능하도록 유지
                  if (remoteSignatureTarget === "orderer") {
                    setShowRemoteSignature(null)
                    setRemoteSignatureTarget("orderer")
                    setRemoteSignaturePhone("")
                    setRemoteSignatureSent(false)
                  }
                }}
              >
                {remoteSignatureSent ? "재전송" : "전송하기"}
              </Button>
            </div>
          </div>
        )}
        
        {/* 원격서명 완료 알림 팝업 */}
        {showSignatureCompletePopup && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden shadow-xl">
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold mb-2">작업확인서 서명 완료</h3>
                <p className="text-muted-foreground mb-6">
                  발주자가 {showSignatureCompletePopup.dayIndex}일차 작업확인서에 서명하여 회신하였습니다.
                </p>
                <Button
                  className="w-full h-12 rounded-xl"
                  onClick={() => {
                    const targetOrder = myOrders.find(o => o.id === showSignatureCompletePopup.orderId)
                    if (targetOrder) {
                      setSelectedOrder(targetOrder as unknown as MyOrder)
                    }
                    setShowSignatureCompletePopup(null)
                  }}
                >
                  확인
                </Button>
              </div>
            </div>
          </div>
        )}
        
        {/* 저장된 전자작업확인서 보기 팝업 */}
        {showSavedConfirmation && (
          <div className="fixed inset-0 z-[60] flex flex-col bg-background">
            {/* 헤더 */}
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold">전자작업확인서</h2>
              <button
                onClick={() => setShowSavedConfirmation(null)}
                className="p-2 hover:bg-muted rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4">
              {(() => {
                const workDay = localWorkDays.find(wd => wd.id === showSavedConfirmation)
                if (!workDay || !selectedOrder || !workDay.workConfirmation) return null
                const dayIndex = localWorkDays.findIndex(wd => wd.id === showSavedConfirmation) + 1
                const totalPrice = ((workDay.unitPrice || 60) + (workDay.nightExtension || 0)) * 10000
                
                return (
                  <>
                    {/* 작업내용 섹션 */}
                    <div className="mb-6">
                      <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">작업내용</h3>
                      <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
                        <p>장비정보: {selectedOrder.equipmentType === "sky" ? "스카이" : "사다리"}/{selectedOrder.tonnage || ""}{selectedOrder.length ? `/${selectedOrder.length}` : ""}</p>
                        <p>작업일시: {workDay.date} {selectedOrder.arrivalTime || "08:00"}</p>
                        <p>현장주소: {selectedOrder.location || selectedOrder.address || selectedOrder.siteAddress || ""}</p>
                        <p>작업일정: {selectedOrder.workDuration || workDay.workTime || "하루"}</p>
                        <p>작업내용: {selectedOrder.workContent || workDay.workContent || ""}</p>
                        <p>작업금액: {(selectedOrder.price || totalPrice).toLocaleString()}원</p>
                        {selectedOrder.paymentType && <p>결제방법: {selectedOrder.paymentType}</p>}
                      </div>
                    </div>

                    {/* 기사 정보 */}
                    <div className="mb-6">
                      <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">기사 정보</h3>
                      <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
                        <p>작업기사: {selectedOrder.assignedTo || "-"}</p>
                      </div>
                    </div>

                    {/* 결재처 정보 */}
                    <div className="mb-6">
                      <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">결재처 정보</h3>
                      <div className="bg-muted/30 rounded-xl p-4 text-sm space-y-1">
                        <p>업체명(이름): {workDay.workConfirmation.payerInfo.companyName}</p>
                        <p>전화번호: {workDay.workConfirmation.payerInfo.phone || "-"}</p>
                      </div>
                    </div>
                    
                    {/* 서명 이미지 */}
                    <div className="mb-6">
                      <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">서명</h3>
                      <div className="border rounded-xl overflow-hidden bg-white">
                        <img 
                          src={workDay.workConfirmation.signatureImage || "/placeholder.svg"} 
                          alt="서명" 
                          className="w-full h-40 object-contain"
                        />
                      </div>
                    </div>
                    
                    <p className="text-center text-sm text-muted-foreground mb-4">
                      위와 같이 작업하였음을 확인함.
                    </p>
                    
                    <p className="text-center text-xs text-muted-foreground">
                      서명일시: {new Date(workDay.workConfirmation.signedAt).toLocaleString('ko-KR')}
                    </p>
                  </>
                )
              })()}
            </div>
            
            {/* 하단 버튼 */}
            <div className="p-4 border-t flex gap-3">
              {(() => {
                const workDay = localWorkDays.find(wd => wd.id === showSavedConfirmation)
                const dayIndex = localWorkDays.findIndex(wd => wd.id === showSavedConfirmation) + 1
                return (
                  <Button
                    variant="outline"
                    className="flex-1 h-14 rounded-xl bg-transparent gap-2"
                    onClick={() => {
                      if (workDay && selectedOrder) {
                        downloadWorkConfirmationPDF(workDay, selectedOrder, dayIndex)
                      }
                    }}
                  >
                    <Download className="w-5 h-5" />
                    PDF 다운로드
                  </Button>
                )
              })()}
              <Button
                className="flex-1 h-14 rounded-xl"
                onClick={() => setShowSavedConfirmation(null)}
              >
                확인
              </Button>
            </div>
          </div>
        )}

        {/* 작업 완료 확인 모달 */}
        {showCompleteConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
              <div className="p-6">
                {(() => {
                  const workDay = localWorkDays.find(wd => wd.id === showCompleteConfirm)
                  if (!workDay) return null
                  
                  // 정렬된 목록에서 마지막인지 확인
                  const sortedDays = [...localWorkDays].sort((a, b) => {
                    const dateA = parseDisplayDate(a.date)
                    const dateB = parseDisplayDate(b.date)
                    return dateA.getTime() - dateB.getTime()
                  })
                  const sortedIndex = sortedDays.findIndex(d => d.id === workDay.id)
                  const isLastWorkDay = sortedIndex === sortedDays.length - 1
                  
                  return (
                    <>
                      <h2 className="text-xl font-bold text-center mb-6">
                        {sortedIndex + 1}일 차 작업완료
                      </h2>
                      
                      {/* 날짜 */}
                      <div className="bg-muted rounded-xl p-4 mb-6 flex items-center justify-center gap-2">
                        <span className="text-xl font-bold">{editWorkDay.date || workDay.date}</span>
                        <Calendar className="w-5 h-5 text-muted-foreground" />
                      </div>
                      
                      {/* 작업 시간, 금액, 야간 연장 - 읽기 전용 */}
                      <div className="grid grid-cols-3 gap-3 mb-2">
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground mb-2">작업 시간</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground mb-2">금액</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-muted-foreground mb-2">연장</p>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-3 mb-6">
                        <div className="rounded-lg border py-3 font-bold text-center bg-muted/50">
                          {workDay.workTime || "하루"}
                        </div>
                        <div className="rounded-lg border py-3 font-bold text-center bg-muted/50">
                          {workDay.unitPrice || 60}만원
                        </div>
                        <div className="rounded-lg border py-3 font-bold text-center bg-muted/50">
                          {workDay.nightExtension || 0}만원
                        </div>
                      </div>
                      
                      <p className="text-sm text-muted-foreground mb-4">
                        *작업 내용 수정은 수정 버튼을 이용해주세요
                      </p>
                      
                      {/* 작업 사진 업로드 (필수) */}
                      <div className="mb-4">
                        <p className="text-sm font-medium mb-2">
                          작업 사진 <span className="text-destructive">*필수</span>
                        </p>
                        <div className="flex gap-2 flex-wrap">
                          {workPhotos.map((photo, index) => (
                            <div key={index} className="relative w-16 h-16">
                              <img 
                                src={photo || "/placeholder.svg"} 
                                alt={`작업 ${index + 1}`}
                                className="w-full h-full object-cover rounded-lg cursor-pointer"
                                onClick={() => setPreviewPhoto(photo)}
                              />
                              <button
                                onClick={() => handleDeleteWorkPhoto(index)}
                                className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                          {workPhotos.length < 5 && (
                            <label className="w-16 h-16 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 transition-colors">
                              <ImagePlus className="w-5 h-5 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground mt-1">{workPhotos.length}/5</span>
<input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handleWorkPhotoUpload}
                        />
                            </label>
                          )}
                        </div>
                        {workPhotos.length === 0 && (
                          <p className="text-xs text-destructive mt-1">작업 사진을 최소 1장 이상 업로드해주세요</p>
                        )}
                      </div>
                      
                      {isLastWorkDay && (
                        <p className="text-sm text-destructive mb-4">
                          *마지막 작업일입니다. 완료 시 작업이 종료됩니다.
                        </p>
                      )}
                      
                      <div className="flex gap-3">
                        <Button 
                          variant="outline" 
                          className="flex-1 h-14 rounded-xl bg-muted border-0 text-foreground"
                          onClick={() => setShowCompleteConfirm(null)}
                        >
                          취소
                        </Button>
                        <Button 
                          className="flex-1 h-14 rounded-xl"
                          disabled={workPhotos.length === 0}
                          onClick={() => {
                            if (workPhotos.length === 0) return
                            saveWorkPhotos(showCompleteConfirm)
                            handleCompleteWorkDay(showCompleteConfirm, {
                              workTime: editWorkDay.workTime,
                              unitPrice: editWorkDay.unitPrice,
                              nightExtension: editWorkDay.nightExtension
                            })
                          }}
                        >
                          작업 완료
                        </Button>
                      </div>
                    </>
                  )
                })()}
              </div>
            </div>
          </div>
        )}

        {/* 현장도착 사진 모달 */}
        {showArrivalModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b">
                <button type="button" onClick={() => setShowArrivalModal(null)}>
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <h2 className="text-lg font-semibold">현장도착</h2>
                <button type="button" onClick={() => setShowArrivalModal(null)}>
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-6">
                <p className="text-sm text-center text-muted-foreground mb-4">
                  현장 도착 사진을 촬영하여 업로드해주세요
                </p>
                
                <div className="mb-4">
                  <p className="text-sm font-medium mb-2">현장도착 사진 (최대 5장)</p>
                  <div className="flex gap-2 flex-wrap">
                    {arrivalPhotosTemp.map((photo, index) => (
                      <div key={index} className="relative w-16 h-16">
                        <img 
                          src={photo || "/placeholder.svg"} 
                          alt={`현장도착 ${index + 1}`}
                          className="w-full h-full object-cover rounded-lg"
                        />
                        <div 
                          className="absolute -top-2 -right-2 w-7 h-7 flex items-center justify-center z-20 cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation()
                            e.preventDefault()
                            handleDeleteArrivalPhoto(index)
                          }}
                          onTouchEnd={(e) => {
                            e.stopPropagation()
                            e.preventDefault()
                            handleDeleteArrivalPhoto(index)
                          }}
                        >
                          <div className="w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center">
                            <X className="w-3 h-3" />
                          </div>
                        </div>
                      </div>
                    ))}
                    {arrivalPhotosTemp.length < 5 && (
                      <label className="w-16 h-16 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 transition-colors">
                        <Camera className="w-5 h-5 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground mt-1">{arrivalPhotosTemp.length}/5</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handleArrivalPhotoUpload}
                        />
                      </label>
                    )}
                  </div>
                </div>
                
                <p className="text-xs text-muted-foreground text-center mb-4">
                  확인을 누르면 발주자에게 현장도착 알림이 전송됩니다
                </p>
                
                <div className="flex gap-3">
                  <Button 
                    type="button"
                    variant="outline" 
                    className="flex-1 h-14 rounded-xl bg-muted border-0 text-foreground"
                    onClick={() => setShowArrivalModal(null)}
                  >
                    취소
                  </Button>
                  <Button 
                    type="button"
                    className="flex-1 h-14 rounded-xl"
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      if (showArrivalModal) {
                        handleArrivalConfirm(showArrivalModal)
                      }
                    }}
                  >
                    확인
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 사진 미리보기 모달 */}
        {previewPhoto && (
          <div 
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90"
            onClick={() => setPreviewPhoto(null)}
          >
            <button
              className="absolute top-4 right-4 w-10 h-10 bg-white/20 rounded-full flex items-center justify-center"
              onClick={() => setPreviewPhoto(null)}
            >
              <X className="w-6 h-6 text-white" />
            </button>
            <img 
              src={previewPhoto || "/placeholder.svg"} 
              alt="미리보기" 
              className="max-w-[90vw] max-h-[90vh] object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}

        {/* 전체 작업 완료 메시지 모달 */}
        {showCompletionMessage && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold mb-2">작업 완료</h3>
                <p className="text-muted-foreground mb-6">
                  모든 작업 일정이 완료되었습니다.<br />
                  더 이상 작업 일정을 추가할 수 없습니다.
                </p>
                <Button 
                  className="w-full h-14 rounded-xl"
                  onClick={() => setShowCompletionMessage(false)}
                >
                  확인
                </Button>
              </div>
            </div>
          </div>
        )}

{/* 캐시포인트 부족 팝업 */}
  {showCashLackForSchedule && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
  <div className="absolute inset-0 bg-black/50" onClick={() => setShowCashLackForSchedule(false)} />
  <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
  <div className="p-6 text-center">
  <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
  <span className="text-3xl">💰</span>
  </div>
  <h3 className="text-xl font-bold mb-2">캐시포인트 부족</h3>
  <p className="text-muted-foreground mb-4">
  작업 일정을 추가하려면<br />
  수수료 캐시포인트가 필요합니다.
  </p>
  <div className="bg-muted/50 rounded-lg p-3 mb-4">
  <div className="flex justify-between text-sm mb-1">
  <span>필요 수수료</span>
  <span className="font-bold text-destructive">{requiredFeeForSchedule.toLocaleString()}P</span>
  </div>
  <div className="flex justify-between text-sm">
  <span>현재 보유</span>
  <span className="font-bold">{userCashPoints.toLocaleString()}P</span>
  </div>
  </div>
  <div className="flex gap-3">
  <Button
  variant="outline"
  className="flex-1 bg-transparent"
  onClick={() => setShowCashLackForSchedule(false)}
  >
  취소
  </Button>
  <Button
  className="flex-1"
  onClick={() => {
  setShowCashLackForSchedule(false)
  // 충전 화면으로 이동
  if (onNavigateToCharge) {
    onNavigateToCharge()
  }
  }}
  >
  충전하기
  </Button>
  </div>
  </div>
  </div>
  </div>
  )}
  
  {/* 수수료 환불 알림 팝업 */}
  {showRefundAlert && (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
      <div className="absolute inset-0 bg-black/50" onClick={() => setShowRefundAlert(null)} />
      <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
        <div className="p-6 text-center">
          <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Check className="w-7 h-7 text-green-600" />
          </div>
          <p className="text-lg font-semibold mb-2">수수료 환불 완료</p>
          <p className="text-sm text-muted-foreground mb-3">
            {showRefundAlert.dayNumber}일차 작업일정 삭제로<br/>
            수수료가 환불되었습니다.
          </p>
          <div className="bg-green-50 rounded-xl py-3 px-4 mb-4">
            <p className="text-2xl font-bold text-green-600">
              +{showRefundAlert.amount.toLocaleString()}P
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              현재 보유 캐시: {userCashPoints.toLocaleString()}P
            </p>
          </div>
        </div>
        <div className="border-t border-border">
          <button
            className="w-full py-4 text-center font-medium text-primary hover:bg-muted/50 transition-colors"
            onClick={() => setShowRefundAlert(null)}
          >
            확인
          </button>
        </div>
      </div>
    </div>
  )}
  
  {/* 작업 일정 삭제 확인 모달 */}
  {showDeleteConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-card w-full max-w-sm rounded-2xl overflow-hidden">
              <div className="p-6 text-center">
                <div className="w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 className="w-6 h-6 text-destructive" />
                </div>
                <p className="text-lg font-medium mb-2">작업 일정 삭제</p>
                <p className="text-sm text-muted-foreground">
                  해당 작업 일정을 삭제하시겠습니까?<br/>
                  삭제된 일정은 복구할 수 없습니다.
                </p>
              </div>
              <div className="flex border-t border-border">
                <button
                  className="flex-1 py-4 text-center font-medium text-muted-foreground hover:bg-muted transition-colors"
                  onClick={() => setShowDeleteConfirm(null)}
                >
                  취소
                </button>
                <button
                  className="flex-1 py-4 text-center font-medium text-destructive bg-destructive/5 hover:bg-destructive/10 transition-colors border-l border-border"
                  onClick={() => handleDeleteWorkDay(showDeleteConfirm)}
                >
                  삭제
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

// 비로그인 시 로그인 화면 표시
  if (!isLoggedIn) {
    return (
      <LoginScreen
        onClose={() => {}}
        onLoginSuccess={() => {}}
        dismissable={false}
      />
    )
  }
  
  // 목록 페이지
  return (
  <>
  {/* 전역 알림 목록 */}
<NotificationList
	isOpen={showGlobalNotifications}
	onClose={() => setShowGlobalNotifications(false)}
	markAllStoreNotificationsRead={markAllNotificationsRead}
	/>
      
      <div className="flex flex-col h-full bg-background">
        <header className="px-4 py-4 bg-card flex items-center justify-between">
          <h1 className="text-2xl font-bold text-primary">내작업</h1>
          <NotificationBell 
            onClick={() => setShowGlobalNotifications(true)}
            unreadCount={globalUnreadCount}
          />
        </header>

        {/* 필터 탭 */}
        <div className="flex gap-2 px-4 py-3 bg-card border-b border-border">
          <Button
            variant={activeFilter === "all" ? "default" : "outline"}
            size="sm"
            className={cn("rounded-full", activeFilter === "all" && "bg-primary text-primary-foreground")}
            onClick={() => setActiveFilter("all")}
          >
            전체 {sortedOrders.length}
          </Button>
          <Button
            variant={activeFilter === "inProgress" ? "default" : "outline"}
            size="sm"
            className={cn("rounded-full", activeFilter === "inProgress" && "bg-primary text-primary-foreground")}
            onClick={() => setActiveFilter("inProgress")}
          >
            진행중 {inProgressOrders.length}
          </Button>
          <Button
            variant={activeFilter === "completed" ? "default" : "outline"}
            size="sm"
            className={cn("rounded-full", activeFilter === "completed" && "bg-primary text-primary-foreground")}
            onClick={() => setActiveFilter("completed")}
          >
            종료 {completedOrders.length}
          </Button>
        </div>

        <p className="px-4 py-2 text-sm text-muted-foreground">*작업완료가 되면 점수와 수수료가 정산됩니다.</p>

        {/* 오더 목록 */}
        <div className="flex-1 overflow-y-auto px-4 pb-24 space-y-3">
          {/* 필터에 따라 표시할 목록 선택 */}
          {(() => {
            const ordersToShow = activeFilter === "all" 
              ? sortedOrders 
              : activeFilter === "inProgress" 
                ? inProgressOrders 
                : completedOrders
            
            if (ordersToShow.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                  <p className="text-sm">
                    {activeFilter === "all" && "작업이 없습니다."}
                    {activeFilter === "inProgress" && "진행중인 작업이 없습니다."}
                    {activeFilter === "completed" && "완료된 작업이 없습니다."}
                  </p>
                </div>
              )
            }
            
            return ordersToShow.map((order: any) => (
              <Card
                key={order.id}
                className="overflow-hidden border border-border cursor-pointer hover:border-primary/30 transition-colors"
                onClick={() => setSelectedOrder(order as unknown as MyOrder)}
              >
                {/* Header */}
                <div className="flex items-center justify-between px-4 pt-4 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">
                      {order.ordererName} {">"} {order.equipmentType === "ladder" 
                        ? `사다리${order.equipmentSubType ? `(${order.equipmentSubType})` : ''}`
                        : order.equipmentType === "crane"
                        ? `사다리${order.equipmentSubType ? `(${order.equipmentSubType})` : ''}`
                        : "스카이"}
                    </span>
                  </div>
                  <span className="text-sm text-muted-foreground">{order.postedAt}</span>
                </div>

                {/* Content */}
                <div className="px-4 pb-3 space-y-1">
                  <p className="text-primary font-bold">
                    {order.relativeDays} {order.workDate}({order.workDay}) {order.arrivalTime} {order.workDuration}
                  </p>
                  <p className="font-bold text-lg">
                    {order.tonnage} {order.length}
                    <span className="ml-4 font-normal text-base">{order.workContent}</span>
                  </p>
                  <p className="text-sm">
                    <span className="text-primary">(현장 약{order.distanceFromGarage || 0}km)</span>
                    <span className="ml-1">{order.location}</span>
                    <span className="ml-2">
                      {((order.price || 0) * 10000).toLocaleString()}/{order.paymentType}
                    </span>
                  </p>
                  <p className="text-sm text-primary">{order.notes}</p>
                </div>

<div className="border-t border-border">
  <div className={`px-4 py-3 text-center ${
    order.status === "completed" ? "bg-muted" : 
    order.status === "partial_cancelled" ? "bg-orange-50" : 
    "bg-primary/5"
  }`}>
  <span className={`font-bold ${
    order.status === "completed" ? "text-muted-foreground" : 
    order.status === "partial_cancelled" ? "text-orange-600" : 
    "text-primary"
  }`}>
  {order.status === "completed" ? "작업종료" : 
   order.status === "partial_cancelled" ? "부분취소" : 
   "작업중"}
  </span>
  </div>
  </div>
              </Card>
            ))
          })()}
        </div>

        {activeNotification && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center pb-20 sm:pb-0">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-background rounded-2xl w-[90%] max-w-sm overflow-hidden shadow-xl">
              <div className="p-5">
                <p className="text-sm text-muted-foreground mb-1">
                  알림({activeNotification.type === "orderer_cancel_request" ? "발주자에게 알림" : "수주자에게 알림"})
                </p>
                <p className="leading-relaxed whitespace-pre-line">{activeNotification.message}</p>
              </div>

              {activeNotification.actions ? (
                <div className="flex border-t border-border">
                  {activeNotification.actions.map((action, idx) => (
                    <button
                      key={action.action}
                      className={cn(
                        "flex-1 py-4 text-center font-medium transition-colors",
                        idx > 0 && "border-l border-border",
                        action.action === "reject" && "text-muted-foreground hover:bg-muted",
                        action.action === "approve" && "text-primary hover:bg-primary/5",
                        action.action === "approve_reorder" && "text-primary bg-primary/5 hover:bg-primary/10",
                        action.action === "reorder" && "text-primary bg-primary/5 hover:bg-primary/10",
                        action.action === "close" && "text-muted-foreground hover:bg-muted",
                      )}
                      onClick={() => handleNotificationAction(activeNotification, action.action)}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex border-t border-border">
                  <button
                    className="flex-1 py-4 text-center font-medium text-muted-foreground hover:bg-muted transition-colors"
                    onClick={() => {
                      markNotificationRead(activeNotification.id)
                      setActiveNotification(null)
                    }}
                  >
                    닫기
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {showNotifications && (
          <div className="fixed inset-0 z-[100] flex items-end justify-center">
            <div className="absolute inset-0 bg-black/50" />
            <div className="relative z-10 bg-background rounded-t-3xl w-full max-h-[70vh] overflow-hidden animate-slide-up mb-16 sm:mb-0">
              <div className="p-4 border-b border-border flex items-center justify-between">
                <h3 className="font-bold text-lg">알림</h3>
                <button
                  onClick={() => setShowNotifications(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto max-h-[60vh]">
                {filteredNotifications.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground">
                    <Bell className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>알림이 없습니다.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {filteredNotifications.map((notif) => (
                      <div
                        key={notif.id}
                        className="p-4 hover:bg-muted/50 cursor-pointer"
                        onClick={() => {
                          setActiveNotification(notif as unknown as ExtNotification)
                          setShowNotifications(false)
                        }}
                      >
                        <p className="font-medium">{notif.title}</p>
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{notif.message}</p>
                        <p className="text-xs text-muted-foreground mt-2">{new Date(notif.createdAt).toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
