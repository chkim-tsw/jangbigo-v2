"use client"

import React from "react"
import { useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  X,
  Mic,
  Search,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Truck,
  CreditCard,
  FileText,
  User,
  UserPlus,
  Check,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { cn, formatWonToMan } from "@/lib/utils"
import { EquipmentSelector } from "./equipment-selector"
import { LadderSelector } from "./ladder-selector"
import { useOrderStore } from "@/lib/order-store"
import { useAuthStore } from "@/lib/auth-store"
import { usePriceStore } from "@/lib/price-store"
import { LoginScreen } from "@/components/auth/login-screen"
  import { FeePolicy, calculateGroupFee, calculatePublicFee, priceTierToFeeTableKey, priceTierToPublicTier, workDurationToFeeTableKey } from "@/lib/policies/matching-policy"
  import { useGroupStore } from "@/lib/group-store"
import { type PriceTier as PriceTierType } from "@/lib/price-tables"
  import {
  calculateLadderOnsitePrice,
  calculateLadderMovingPrice,
  parseHoursFromDuration,
  extractDaysFromWorkDuration,
  calculateSkyPriceForOrder,
  calculateLadderOnsitePriceForOrder,
  getLadderPriceRow,
  } from "@/lib/price-calculator"
import { PriceService } from "@/lib/services/price-service"
import { feePolicyData } from "@/app/api/price-tables/route"

type PriceTier = "premium" | "standard" | "economy"

interface OrderFormData {
  group: string
  vehicleType: string
  arrivalDate: string
  arrivalTime: string
  workSchedule: string
  totalAmount: string
  priceTier: PriceTier | null
  payment: string
  address: string
  addressDetail: string
  workContent: string
  tags: string[]
  pointVehicle: string
  designatedDriver: string
  privateAddress: string
  privatePhone: string
  privateNote: string
  privateNotes: string
  sitePhone?: string
  designatedUser?: string
  designatedPhone?: string
  }

const tagOptions = ["친절하신분", "영업금지", "시간예민X", "경력자", "1군서류", "거래처"]

const vehicleOptions = [
  { id: "1", label: "3톤 경기98바6779" },
  { id: "2", label: "5톤 경기98바7325" },
]

function BottomSheet({
  open,
  onClose,
  children,
  title,
  height = "auto",
  onBack,
  hideClose = false,
  preventOutsideClick = false,
}: {
  open: boolean
  onClose: () => void
  children: React.ReactNode
  title?: string
  height?: "auto" | "full" | "half"
  onBack?: () => void
  hideClose?: boolean
  preventOutsideClick?: boolean
}) {
  if (!open) return null

  const heightClass = {
    auto: "max-h-[85vh]",
    full: "h-[90vh]",
    half: "h-[50vh]",
  }[height]

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/40 animate-fade-in" 
        onClick={preventOutsideClick ? undefined : onClose} 
      />
      {/* Sheet */}
      <div className={cn("absolute bottom-0 left-0 right-0 bg-card rounded-t-[20px] animate-slide-up flex flex-col", heightClass)}>
        {/* Drag Handle */}
        <div className="pt-3 pb-2 shrink-0">
          <div className="drag-handle" />
        </div>
        {/* Header */}
        {title && (
          <div className="flex items-center justify-between px-5 pb-4 border-b border-border shrink-0">
            <div className="flex items-center gap-2">
              {onBack && (
                <button
                  onClick={onBack}
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors -ml-2"
                >
                  <ChevronLeft className="w-5 h-5 text-muted-foreground" />
                </button>
              )}
              <h3 className="text-lg font-bold">{title}</h3>
            </div>
            {!hideClose && (
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            )}
          </div>
        )}
        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

function CenterModal({
  open,
  onClose,
  children,
  title,
  onBack,
}: {
  open: boolean
  onClose: () => void
  children: React.ReactNode
  title?: string
  onBack?: () => void
}) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-5">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 animate-fade-in" onClick={onClose} />
      {/* Modal */}
      <div className="relative w-full max-w-sm bg-card rounded-2xl animate-scale-in card-shadow-lg overflow-hidden">
        {/* Header with back button and close button */}
        <div className="flex items-center justify-between px-4 pt-4">
          {onBack ? (
            <button
              onClick={onBack}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-muted-foreground" />
            </button>
          ) : (
            <div className="w-8" />
          )}
          {title && <h3 className="text-lg font-bold">{title}</h3>}
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function GridCard({
  label,
  subLabel,
  value,
  hasValue,
  icon: Icon,
  onClick,
}: {
  label: string
  subLabel?: string
  value?: string
  hasValue?: boolean
  icon?: React.ComponentType<{ className?: string }>
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-start p-4 bg-card rounded-2xl card-shadow touch-feedback text-left transition-all",
        "hover:card-shadow-lg active:scale-[0.98]",
      )}
    >
      <div className="flex items-center gap-1.5 mb-2">
        {Icon && <Icon className="w-4 h-4 text-muted-foreground" />}
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
      </div>
      {subLabel && <span className="text-[10px] text-muted-foreground/70 mb-1">{subLabel}</span>}
      <span className={cn("text-sm font-semibold", hasValue ? "text-primary" : "text-muted-foreground")}>
        {value || "선택"}
      </span>
    </button>
  )
}

function ListCard({
  label,
  subLabel,
  value,
  hasValue,
  showArrow = true,
  extra,
  onClick,
}: {
  label: string
  subLabel?: string
  value?: string
  hasValue?: boolean
  showArrow?: boolean
  extra?: React.ReactNode
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center justify-between p-4 bg-card rounded-2xl card-shadow touch-feedback text-left transition-all",
        "hover:card-shadow-lg active:scale-[0.99]",
      )}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <span className="text-sm text-muted-foreground font-medium">{label}</span>
          {subLabel && <span className="text-xs text-muted-foreground/60">{subLabel}</span>}
        </div>
        <p className={cn("text-sm font-semibold mt-0.5 truncate", hasValue ? "text-primary" : "text-muted-foreground")}>
          {value || "선택"}
        </p>
      </div>
      {extra}
      {showArrow && <ChevronRight className="w-5 h-5 text-muted-foreground/50 shrink-0 ml-2" />}
    </button>
  )
}

interface OrderTabProps {
  onNavigate?: (tab: string) => void
}

export function OrderTab({ onNavigate }: OrderTabProps) {
  const [formData, setFormData] = useState<OrderFormData>({
    group: "",
    vehicleType: "",
    arrivalDate: "",
    arrivalTime: "",
    workSchedule: "",
    totalAmount: "",
    priceTier: null,
    payment: "",
    address: "",
    addressDetail: "",
    workContent: "",
    tags: [],
    pointVehicle: "",
    designatedDriver: "",
    privateAddress: "",
    privatePhone: "",
    privateNote: "",
    privateNotes: "",
  })

  // Auth state
  const { isLoggedIn, user } = useAuthStore()
  const isAdmin = user?.role === "admin" || user?.role === "subadmin"
  const [showLoginScreen, setShowLoginScreen] = useState(false)
  
  // Modal states
  const [showTimeModal, setShowTimeModal] = useState(false)
  const [showVehicleModal, setShowVehicleModal] = useState(false)
  const [showTagModal, setShowTagModal] = useState(false)
  const [showPrivateModal, setShowPrivateModal] = useState(false)
  const [showDesignatedModal, setShowDesignatedModal] = useState(false)

  // 발주대상 선택 플로우 상태 - 초기값 false, 임시저장 확인 후 열림
  const [showOrderTargetModal, setShowOrderTargetModal] = useState(false)
  const [initialCheckDone, setInitialCheckDone] = useState(false)
  const [showEquipmentTypeModal, setShowEquipmentTypeModal] = useState(false)
  const [showLadderTypeModal, setShowLadderTypeModal] = useState(false)
  const [showVehicleTonnageModal, setShowVehicleTonnageModal] = useState(false)
  const [showMoimListModal, setShowMoimListModal] = useState(false)
  const [showDesignatedUserModal, setShowDesignatedUserModal] = useState(false)
  const [showArrivalDateModal, setShowArrivalDateModal] = useState(false)
  const [showWorkScheduleModal, setShowWorkScheduleModal] = useState(false)
  const [showTotalAmountModal, setShowTotalAmountModal] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showAddressModal, setShowAddressModal] = useState(false)
  const [showWorkContentModal, setShowWorkContentModal] = useState(false)
  const [showSkyContactModal, setShowSkyContactModal] = useState(false)
  const [skyContact, setSkyContact] = useState("")
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [isEditMode, setIsEditMode] = useState(false) // 수정 모드 여부 추적
  
  // 사다리 전용 플로우 모달 상태
  const [showLadderTonnageModal, setShowLadderTonnageModal] = useState(false)
  const [showLadderAmountModal, setShowLadderAmountModal] = useState(false)
  const [showLadderPaymentModal, setShowLadderPaymentModal] = useState(false)
  const [showLadderContactModal, setShowLadderContactModal] = useState(false)
  const [showLadderNotesModal, setShowLadderNotesModal] = useState(false)
  const [showLadderWorkDurationModal, setShowLadderWorkDurationModal] = useState(false)
  const [showLadderWorkContentModal, setShowLadderWorkContentModal] = useState(false)
  const [showDaysExpandModal, setShowDaysExpandModal] = useState(false)
  
  // 사다리 전용 상태
  const [ladderMovingTonnage, setLadderMovingTonnage] = useState("")
  const [ladderMovingWorkType, setLadderMovingWorkType] = useState<"상차" | "하차" | "상·하차">("하차") // 이삿짐 작업내용
  const [ladderWorkDuration, setLadderWorkDuration] = useState("") // 작업소요
  const [ladderWorkContent, setLadderWorkContent] = useState("") // 작업내용
  const [ladderAmount, setLadderAmount] = useState("")
  const [ladderPaymentMethod, setLadderPaymentMethod] = useState("")
  const [ladderPaymentDate, setLadderPaymentDate] = useState("")
  const [ladderContact, setLadderContact] = useState("")
  const [ladderNotes, setLadderNotes] = useState("")
  const [ladderNoteTags, setLadderNoteTags] = useState<string[]>([])
  const [ladderFeeEnabled, setLadderFeeEnabled] = useState(true)
  const [ladderCalculatedFee, setLadderCalculatedFee] = useState(0) // 사다리 수수료 (10% + 유형별)
  
  // 수정 모드 상태
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null)
  
  // 지정발주 상태
  const [showDesignatedOrderModal, setShowDesignatedOrderModal] = useState(false)
  const [designatedSearchQuery, setDesignatedSearchQuery] = useState("")
  const [selectedDesignatedUser, setSelectedDesignatedUser] = useState<{id: string, name: string, phone: string, lastDate: string, workInfo: string} | null>(null)
  const [designatedListCount, setDesignatedListCount] = useState(20) // 무한 스크롤용 표시 개수
  
  // 사다리 선택 정보 저장 (층수, 높이, 선택 톤수)
  const [ladderFloorInfo, setLadderFloorInfo] = useState<{ floor: string; height: string; tonnage?: string } | null>(null)
  
  // 스카이 결제 상태 (사다리와 동일한 형식)
  const [skyFeeEnabled, setSkyFeeEnabled] = useState(true)
  const [skyCalculatedFee, setSkyCalculatedFee] = useState(20000) // 단가 등급에 따른 수수료
  const [skyPriceTier, setSkyPriceTier] = useState<PriceTierType>("mid") // 단가 등급
  const [skyPaymentMethod, setSkyPaymentMethod] = useState("")
  const [skyPaymentDate, setSkyPaymentDate] = useState("")
  const [showSkyPaymentCalendar, setShowSkyPaymentCalendar] = useState(false)
  const [showLadderPaymentCalendar, setShowLadderPaymentCalendar] = useState(false)
  const [skyPaymentCalMonth, setSkyPaymentCalMonth] = useState(new Date())
  const [ladderPaymentCalMonth, setLadderPaymentCalMonth] = useState(new Date())
  const [skyAmountInput, setSkyAmountInput] = useState("") // 스카이 금액 입력
  const [skyWorkDuration, setSkyWorkDuration] = useState("") // 스카이 작업소요
  // 가격 산출 내역 (스카이)
  const [skyPriceBreakdown, setSkyPriceBreakdown] = useState<{
    basePrice: number
    totalPrice: number
    hourlyRate: number
    workHours: number
    dayHours: number
    nightHours: number
    lateNightHours: number
    nightSurcharge: number
    lateNightSurcharge: number
    arrivalTime: string
    durationLabel: string
    tonnageLabel: string
    days?: number        // 다일 발주 시 일수
    dailyRate?: number   // 다일 발주 시 하루 단가
  } | null>(null)
  // 가격 산출 내역 (사다리)
  const [ladderPriceBreakdown, setLadderPriceBreakdown] = useState<{
    type: "onSite" | "moving"
    floor: string
    basePrice: number
    totalPrice: number
    // 현장: 시간제 상세
    hour1Price?: number
    hour4Price?: number   // 반나절(4시간) 패키지 가격
    hour8Price?: number   // 하루(8시간) 패키지 가격
    extraHourPrice?: number
    extraHours?: number
    days?: number         // 일 단위 선택 시 일수
    // 이삿짐: 톤수 상세
    tonnage?: string
    durationLabel?: string
  } | null>(null)
  const [showSkyDaysExpandModal, setShowSkyDaysExpandModal] = useState(false)
  const [showLadderHoursExpandModal, setShowLadderHoursExpandModal] = useState(false)
  
  // 주소 입력 상태
  const [addressInput, setAddressInput] = useState("")
  const [addressDetail, setAddressDetail] = useState("")
  
  // 작업내용 입력 상태
  const [workContentInput, setWorkContentInput] = useState("")
  
  // 선택된 값들
  const [selectedOrderTarget, setSelectedOrderTarget] = useState<"전체" | "모임방" | "지정" | "">("")
  const [showMissingFieldAlert, setShowMissingFieldAlert] = useState(false)
  const [missingFieldMessage, setMissingFieldMessage] = useState("")
  const [showDraftSavedModal, setShowDraftSavedModal] = useState(false)
  const [showDraftExistsModal, setShowDraftExistsModal] = useState(false)
  
  // 이전 수주자 목록 (최신순 정렬)
  const previousContractors = [
    { id: "1", name: "김철수", company: "철수운송", phone: "010-1234-5678", lastOrderDate: "2026-01-30" },
    { id: "2", name: "이영희", company: "영희물류", phone: "010-2345-6789", lastOrderDate: "2026-01-28" },
    { id: "3", name: "박민수", company: "민수크레인", phone: "010-3456-7890", lastOrderDate: "2026-01-25" },
    { id: "4", name: "최�����은", company: "지은스카이", phone: "010-4567-8901", lastOrderDate: "2026-01-20" },
    { id: "5", name: "정대호", company: "대호사다리", phone: "010-5678-9012", lastOrderDate: "2026-01-15" },
  ]
  const [selectedEquipmentType, setSelectedEquipmentType] = useState<"스카이" | "사다리" | "">("")
  const [selectedLadderType, setSelectedLadderType] = useState<"이삿짐" | "현장" | "">("")
  const [selectedMoim, setSelectedMoim] = useState("")
  // 모임방 발주: 수수료 및 전체발주 전환
  const [groupFeeAmount, setGroupFeeAmount] = useState(0)
  const [groupFeeIsZero, setGroupFeeIsZero] = useState(false)
  const [expandToPublicChecked, setExpandToPublicChecked] = useState(false)
  const [publicFallbackFee, setPublicFallbackFee] = useState(0)
  
  // 순차 프로세스 진행 여부 (발주대상 모달이 처음부터 열려있으므로 true로 시작)
  const [isSequentialFlow, setIsSequentialFlow] = useState(true)
  
  // 자동 플로우 단계 (CASE1: 스카이, CASE2: 사다리 이삿짐)
  // CASE1 스카이: 장비기종 → 작업날짜 → 도착시간 → 작업소요 → 금액 → 결제 → 주소 → 작업내용 → 전달사항 → 완료
  // CASE2-1 사다리 이삿짐: 기종/옵션 → 작업날짜 → 도착시간 → 톤수 → 금액 → 결제 → 주소 → 현장담당연락처 → 전달사항 → 완료
  const [autoFlowStep, setAutoFlowStep] = useState(0)
  const [isAutoFlowActive, setIsAutoFlowActive] = useState(false)
  
  // 샘플 모임 데이터
  const moimList = [
    { id: "1", name: "연습용배차방", icon: "yellow" },
    { id: "2", name: "서울스카이팀", icon: "orange" },
    { id: "3", name: "경기사다리모임", icon: "blue" },
  ]
  
  // 톤수/길이 데이터 (스카이용)
  const skyTonnageData = [
    { ton: "1톤", lengths: ["16M", "18M", "20M", "21M"] },
    { ton: "2.5톤", lengths: ["22M", "24M", "25M"] },
    { ton: "3.5톤", lengths: ["28M", "30M", "32M", "35M"] },
    { ton: "5톤", lengths: ["38M", "40M", "45M", "50M", "54M"] },
    { ton: "18톤", lengths: ["58M", "60M", "65M", "70M"] },
    { ton: "19톤", lengths: ["75M"] },
    { ton: "굴절", lengths: ["28M", "40M", "60M", "70M"] },
  ]
  
  // 층수 데이터 (사다리용)
  const floorData = Array.from({ length: 24 }, (_, i) => ({
    floor: `${i + 2}층`,
    height: `${(i + 2) * 3 - 1}m`
  }))
  
// 사다리 톤수 데이터
  const ladderTonnageData = ["1톤", "1.4톤", "2.5톤", "3.5톤", "4.5톤", "5톤"]
  
  // 사다리 이삿짐 톤수 옵션
  const ladderMovingTonnageOptions = ["1톤짐", "2.5톤짐", "5톤짐", "6톤짐", "7.5톤짐", "10톤짐", "12.5톤짐", "15톤짐", "17.5톤짐", "20톤짐"]
  
  
  
  // 사다리 가격 계산 - price-calculator.ts의 함수 사용
  // 층수에서 숫자만 추출
  const extractFloorNumber = (floor: string): number => {
  const match = floor.match(/(\d+)/)
  return match ? parseInt(match[1], 10) : 5
  }
  
  // 사다리 이삿짐 가격 계산 (층수 & 톤수)
  const calculateLadderMovingPriceLocal = (floor: string, tonnage: string, isLoadAndUnload: boolean = false): number => {
  const floorNum = extractFloorNumber(floor)
  const price = calculateLadderMovingPrice(floorNum, tonnage, isLoadAndUnload)
  return price ?? 15 // 기본값
  }
  
  // 사다리 현장 가격 계산 (층수 & 시간)
  const calculateLadderOnsitePriceLocal = (floor: string, duration: string): number => {
  const floorNum = extractFloorNumber(floor)
  const hours = parseHoursFromDuration(duration)
  const price = calculateLadderOnsitePrice(floorNum, hours)
  return price ?? 12 // 기본값
  }
  
  // 스카이 기본 가격 계산 (톤수, 길이, 작업소요)
  const calculateBasePrice = (tonnage: string, length: string, duration: string): number => {
    // 기본 가격 테이블 (예시)
    // 실제로는 price-calculator에서 가져와야 하지만, 여기서는 간단한 계산으로 대체
    const basePrice = 30 // 기본 30만원
    return basePrice
  }
  


  const [timeInput, setTimeInput] = useState("")
  const [selectedHour, setSelectedHour] = useState<string | null>(null)
  const [selectedMinute, setSelectedMinute] = useState<string | null>(null)
  const [tempTags, setTempTags] = useState<string[]>([])
  const [designatedTab, setDesignatedTab] = useState<"recent" | "practice">("recent")
  const [designatedOrderTab, setDesignatedOrderTab] = useState<"recent" | "group">("recent")
  const [calMonth, setCalMonth] = useState(new Date())
  const today = new Date()

  // Time input handler
  const handleTimeDigit = (digit: string) => {
    if (timeInput.length < 4) {
      setTimeInput((prev) => prev + digit)
    }
  }

  const handleTimeDelete = () => {
    setTimeInput((prev) => prev.slice(0, -1))
  }

  const handleTimeConfirm = () => {
    if (timeInput.length === 4) {
      const formatted = `${timeInput.slice(0, 2)}:${timeInput.slice(2, 4)}`
      setFormData((prev) => ({ ...prev, arrivalTime: formatted }))
      setShowTimeModal(false)
      setTimeInput("")
    }
  }

  const formatTimeDisplay = (input: string) => {
    if (input.length <= 2) return input.padEnd(2, "_") + " : __"
    return `${input.slice(0, 2)} : ${input.slice(2).padEnd(2, "_")}`
  }

  // Tag toggle
  const handleTagToggle = (tag: string) => {
    setTempTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

const confirmTags = () => {
  setFormData((prev) => ({ ...prev, tags: tempTags }))
  setShowTagModal(false)
  }

const handleSubmit = () => {
  // 로그인 체크 - 비로그인 시 로그인 화면 표시
  if (!isLoggedIn) {
    setShowLoginScreen(true)
    return
  }
  
  // 필수 입력 사항 검증
  const missingFields: string[] = []
  
  // 공통 필수 필드
  if (!selectedOrderTarget) missingFields.push("발주대상")
    if (!selectedEquipmentType) missingFields.push("장비유형")
    if (!formData.vehicleType) missingFields.push("장비기종")
    if (!formData.arrivalDate) missingFields.push("도착일")
    if (!formData.arrivalTime) missingFields.push("도착시간")
    if (!formData.address) missingFields.push("주소")
    
    if (selectedEquipmentType === "스카이") {
      // CASE1: 스카이 필수 필드
      if (!skyWorkDuration && !formData.workSchedule) missingFields.push("작업소요")
      if (!formData.totalAmount) missingFields.push("금액")
      if (!skyPaymentMethod) missingFields.push("결제방식")
    } else if (selectedEquipmentType === "사다리") {
      // CASE2: 사다리 필수 필드
      if (selectedLadderType === "이삿짐") {
        if (!ladderMovingTonnage) missingFields.push("톤수")
      } else {
        if (!ladderWorkDuration) missingFields.push("작업소요")
      }
      if (!ladderAmount) missingFields.push("금액")
      if (!ladderPaymentMethod) missingFields.push("결제방식")
      if (!ladderContact) missingFields.push("현장담당연락처")
    }
    
    if (missingFields.length > 0) {
      setMissingFieldMessage(`다음 정보를 입력해주세요:\n${missingFields.join(", ")}`)
      setShowMissingFieldAlert(true)
      return
    }
    
    // 발주 등록
    const { registerOrder } = useOrderStore.getState()
    
// 수수료 계산 - 모임방 발주 시 모임방 feeTable 기반, 전체발주 시 기존 방식
  let feeAmount: number
  if (selectedOrderTarget === "모임방" && groupFeeAmount > 0) {
    feeAmount = groupFeeAmount
  } else if (selectedOrderTarget === "모임방" && groupFeeIsZero) {
    feeAmount = 0
  } else {
    feeAmount = selectedEquipmentType === "스카이"
      ? (skyFeeEnabled ? skyCalculatedFee : 0)
      : (ladderFeeEnabled ? ladderCalculatedFee : 0)
  }
  
  // 모임방 발주 시 추가 정보 준비
  const groupStore = useGroupStore.getState()
  const selectedGroup = selectedOrderTarget === "모임방" 
    ? groupStore.myGroups.find(g => g.name === selectedMoim) 
    : undefined
  const groupRule = selectedGroup 
    ? groupStore.getMatchingRule(selectedGroup.id) 
    : undefined
    
const orderData = {
  orderNumber: String(Date.now()).slice(-5),
  ordererName: user?.name || "��",
  ordererId: user?.id || "guest",
  equipmentType: selectedEquipmentType === "스카이" ? "sky" : "ladder" as "sky" | "ladder",
      equipmentSubType: selectedLadderType || undefined,
      postedAt: new Date().toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }),
      workDate: formData.arrivalDate,
      workDay: new Date().toLocaleDateString("ko-KR", { weekday: "short" }),
      relativeDays: "오늘",
      arrivalTime: formData.arrivalTime,
      workDuration: selectedEquipmentType === "스카이" ? skyWorkDuration : ladderWorkDuration,
      tonnage: formData.vehicleType.split(" ")[0] || "3.5톤",
      length: selectedEquipmentType === "스카이" ? formData.vehicleType.split(" ").slice(1).join(" ") : undefined,
      workFloors: selectedEquipmentType === "사다리" && ladderFloorInfo ? `${ladderFloorInfo.floor}~${ladderFloorInfo.height}` : undefined,
      workContent: formData.workContent || ladderWorkContent,
      location: formData.address,
      district: formData.address.split(" ")[0] || "서울",
      price: parseInt(selectedEquipmentType === "스카이" ? formData.totalAmount : ladderAmount) || 0,
      priceTier: "standard" as "standard" | "premium" | "economy",
      paymentType: selectedEquipmentType === "스카이" ? skyPaymentMethod : ladderPaymentMethod,
      notes: formData.privateNotes || ladderNotes,
      equipmentOptions: selectedEquipmentType === "스카이" 
        ? [formData.vehicleType].filter(Boolean) 
        : selectedEquipmentType === "사다리" 
          ? [selectedLadderType, ladderMovingWorkType, ladderWorkDuration].filter(Boolean) 
          : [],
      dispatchType: "advance" as "advance" | "urgent" | "same_day",
      distanceFromGarage: 0,
      isMyEquipment: true,
      matchingStatus: "pending" as "pending" | "matched" | "completed",
      hasEnoughPoints: true,
orderType: formData.designatedUser ? "designated" : (selectedOrderTarget === "전체" ? "normal" : selectedOrderTarget === "모임방" ? "group" : "normal"),
      groupId: selectedGroup?.id,
      groupName: selectedOrderTarget === "모임방" ? selectedMoim : undefined,
      isGroupOrder: selectedOrderTarget === "모임방",
      isDesignated: !!formData.designatedUser,
      designatedTo: formData.designatedUser,
      designatedUser: formData.designatedUser,
      feeAmount,
      sitePhone: selectedEquipmentType === "사다리" ? ladderContact : skyContact,
      contactPhone: selectedEquipmentType === "사다리" ? ladderContact : skyContact,
      // 모임방 발주 확장 필드
      sourceGroupId: selectedGroup?.id,
      sourceGroupName: selectedGroup?.name,
      sourceGroupFeeTable: groupRule?.feeTable,
      currentGroupId: selectedGroup?.id,
      groupFeeAmount: selectedOrderTarget === "모임방" ? feeAmount : undefined,
      expandToPublicChecked: selectedOrderTarget === "모임방" ? expandToPublicChecked : undefined,
      publicFallbackFee: selectedOrderTarget === "모임방" && expandToPublicChecked ? publicFallbackFee : undefined,
      allianceGroupIds: selectedGroup?.allianceGroupIds,
      alliancePhase: 0,
    }
    
    // 사다리의 경우 톤수 재설정
    if (selectedEquipmentType === "사다리") {
      orderData.tonnage = selectedLadderType === "이삿짐" ? ladderMovingTonnage : (ladderFloorInfo?.tonnage || "")
      orderData.equipmentOptions = [selectedLadderType, ladderMovingTonnage, ladderMovingWorkType, ladderWorkDuration].filter(Boolean)
    }
  
  if (editingOrderId) {
  // 기존 발주 수정
  const { updateOrder } = useOrderStore.getState()
  updateOrder(editingOrderId, orderData as any)
  sessionStorage.removeItem("editingOrderId")
  setEditingOrderId(null)
  setIsEditMode(true) // 수정 모드 표시
  } else {
  // 새 발주 등록
  registerOrder(orderData as any)
  setIsEditMode(false)
  }
  
  // 발주 완료 후 진행중 상태 플래그 제거
  sessionStorage.removeItem("orderInProgress")
  window.dispatchEvent(new CustomEvent("orderProgressChanged"))
  localStorage.removeItem("orderDraft")
  
  setShowSuccessModal(true)
  }
  
  // 지정발주용 제출 함수 - 지정된 사용자 이름을 직접 전달받음
  const handleSubmitWithDesignated = (designatedUserName: string) => {
    const { registerOrder, updateOrder } = useOrderStore.getState()
    
    const feeAmount = selectedEquipmentType === "스카이"
      ? (skyFeeEnabled ? skyCalculatedFee : 0)
      : (ladderFeeEnabled ? ladderCalculatedFee : 0)
    
const orderData = {
  orderNumber: String(Date.now()).slice(-5),
  ordererName: user?.name || "나",
  ordererId: user?.id || "guest",
  equipmentType: selectedEquipmentType === "스카이" ? "sky" : "ladder" as "sky" | "ladder",
  equipmentSubType: selectedLadderType || undefined,
  postedAt: new Date().toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }),
      workDate: formData.arrivalDate,
      workDay: new Date().toLocaleDateString("ko-KR", { weekday: "short" }),
      relativeDays: "오늘",
      arrivalTime: formData.arrivalTime,
      workDuration: selectedEquipmentType === "스카이" ? skyWorkDuration : ladderWorkDuration,
      tonnage: formData.vehicleType.split(" ")[0] || "3.5톤",
      length: selectedEquipmentType === "스카이" ? formData.vehicleType.split(" ").slice(1).join(" ") : undefined,
      workFloors: selectedEquipmentType === "사다리" && ladderFloorInfo ? `${ladderFloorInfo.floor}~${ladderFloorInfo.height}` : undefined,
      workContent: formData.workContent || ladderWorkContent,
      location: formData.address,
      district: formData.address.split(" ")[0] || "서울",
      price: parseInt(selectedEquipmentType === "스카이" ? formData.totalAmount : ladderAmount) || 0,
      priceTier: "standard" as "standard" | "premium" | "economy",
      paymentType: selectedEquipmentType === "스카이" ? skyPaymentMethod : ladderPaymentMethod,
      notes: formData.privateNotes || ladderNotes,
      equipmentOptions: selectedEquipmentType === "스카이" 
        ? [formData.vehicleType].filter(Boolean) 
        : selectedEquipmentType === "사다리" 
          ? [selectedLadderType, ladderMovingWorkType, ladderWorkDuration].filter(Boolean) 
          : [],
      dispatchType: "advance" as "advance" | "urgent" | "same_day",
      distanceFromGarage: 0,
      isMyEquipment: true,
      matchingStatus: "pending" as "pending" | "matched" | "completed",
      hasEnoughPoints: true,
      orderType: "designated",
      groupName: selectedOrderTarget === "모임방" ? selectedMoim : undefined,
      isDesignated: true,
      designatedTo: designatedUserName,
      designatedUser: designatedUserName,
      feeAmount,
      sitePhone: selectedEquipmentType === "사다리" ? ladderContact : skyContact,
      contactPhone: selectedEquipmentType === "사다리" ? ladderContact : skyContact,
    }
    
    // 사다리의 경우 톤수 재설정
    if (selectedEquipmentType === "사다리") {
      orderData.tonnage = selectedLadderType === "이삿짐" ? ladderMovingTonnage : (ladderFloorInfo?.tonnage || "")
      orderData.equipmentOptions = [selectedLadderType, ladderMovingTonnage, ladderMovingWorkType, ladderWorkDuration].filter(Boolean)
    }
    
    // 수정 모드인지 확인
    const editingOrderId = sessionStorage.getItem("editingOrderId")
    
    if (editingOrderId) {
      // 기존 발주 수정
      updateOrder(editingOrderId, orderData as any)
      sessionStorage.removeItem("editingOrderId")
      setEditingOrderId(null)
      setIsEditMode(true) // 수정 모드 표시
    } else {
      // 새 발주 등록
      registerOrder(orderData as any)
      setIsEditMode(false)
    }
    
    sessionStorage.removeItem("orderInProgress")
    window.dispatchEvent(new CustomEvent("orderProgressChanged"))
    localStorage.removeItem("orderDraft")
    
    setShowSuccessModal(true)
  }

  const handleSuccessConfirm = () => {
    setShowSuccessModal(false)
    // 완료 후 폼 초기화
    setFormData({
      group: "",
      vehicleType: "",
      arrivalDate: "",
      arrivalTime: "",
      workSchedule: "",
      totalAmount: "",
      priceTier: null,
      payment: "",
      address: "",
      addressDetail: "",
      workContent: "",
      tags: [],
      pointVehicle: "",
      designatedDriver: "",
      privateAddress: "",
      privatePhone: "",
      privateNote: "",
      privateNotes: "",
    })
    // 임시저장 및 진행중 상태 정리
    localStorage.removeItem("orderDraft")
    sessionStorage.removeItem("orderInProgress")
    window.dispatchEvent(new CustomEvent("orderProgressChanged"))
    // Navigate to home
    if (onNavigate) {
      onNavigate("home")
    }
  }

  const handleSaveDraft = () => {
    // 임시저장 데이터 저장
    const draftData = {
      selectedOrderTarget,
      selectedMoim,
      selectedDesignatedUser,
      selectedEquipmentType,
      selectedLadderType,
      formData,
      skyWorkDuration,
      skyPaymentMethod,
      skyPaymentDate,
      ladderAmount,
      ladderPaymentMethod,
      ladderPaymentDate,
      ladderMovingTonnage,
      ladderWorkDuration,
      ladderContact,
      ladderNotes,
      ladderNoteTags,
      ladderWorkContent,
      savedAt: new Date().toISOString(),
    }
    localStorage.setItem("orderDraft", JSON.stringify(draftData))
    setShowDraftSavedModal(true)
  }
  
  const handleCancel = () => {
    // 모든 상태 초기화
    setSelectedOrderTarget("")
    setSelectedMoim("")
    setSelectedDesignatedUser("")
    setSelectedEquipmentType("")
    setSelectedLadderType("")
    setFormData({
      group: "",
      vehicleType: "",
      arrivalDate: "",
      arrivalTime: "",
      workSchedule: "",
      totalAmount: "",
      priceTier: null,
      payment: "",
      address: "",
      addressDetail: "",
      workContent: "",
      tags: [],
      pointVehicle: "",
      designatedDriver: "",
      privateAddress: "",
      privatePhone: "",
      privateNote: "",
      privateNotes: "",
    })
    setSkyWorkDuration("")
    setSkyPaymentMethod("")
    setSkyPaymentDate("")
    setLadderAmount("")
    setLadderPaymentMethod("")
    setLadderPaymentDate("")
    setLadderMovingTonnage("")
    setLadderWorkDuration("")
    setLadderContact("")
    setLadderNotes("")
    setLadderNoteTags([])
    setLadderWorkContent("")
    setIsAutoFlowActive(false)
    setAutoFlowStep(0)
    
    if (onNavigate) {
      onNavigate("home")
    }
  }
  
  // 임시저장 데이터 불러오기
  const loadDraft = () => {
    const saved = localStorage.getItem("orderDraft")
    if (saved) {
      const draft = JSON.parse(saved)
      setSelectedOrderTarget(draft.selectedOrderTarget || "")
      setSelectedMoim(draft.selectedMoim || "")
      setSelectedDesignatedUser(draft.selectedDesignatedUser || null)
      setSelectedEquipmentType(draft.selectedEquipmentType || "")
      setSelectedLadderType(draft.selectedLadderType || "")
setFormData(draft.formData || {
      group: "",
      vehicleType: "",
      arrivalDate: "",
      arrivalTime: "",
      workSchedule: "",
      totalAmount: "",
      priceTier: null,
      payment: "",
      address: "",
      addressDetail: "",
      workContent: "",
      tags: [],
      pointVehicle: "",
      designatedDriver: "",
      privateAddress: "",
      privatePhone: "",
      privateNote: "",
      privateNotes: "",
    })
      setSkyWorkDuration(draft.skyWorkDuration || "")
      setSkyPaymentMethod(draft.skyPaymentMethod || "")
      setSkyPaymentDate(draft.skyPaymentDate || "")
      setLadderAmount(draft.ladderAmount || "")
      setLadderPaymentMethod(draft.ladderPaymentMethod || "")
      setLadderPaymentDate(draft.ladderPaymentDate || "")
      setLadderMovingTonnage(draft.ladderMovingTonnage || "")
      setLadderWorkDuration(draft.ladderWorkDuration || "")
      setLadderContact(draft.ladderContact || "")
      setLadderNotes(draft.ladderNotes || "")
      setLadderNoteTags(draft.ladderNoteTags || [])
      setLadderWorkContent(draft.ladderWorkContent || "")
      
      // 어디까지 입력되었는지 확인하고 해당 단계 팝업 열기
      if (!draft.selectedEquipmentType) {
        setShowOrderTargetModal(true)
      } else if (!draft.formData?.vehicleType) {
        setShowVehicleTonnageModal(true)
      } else if (!draft.formData?.arrivalDate) {
        setShowArrivalDateModal(true)
      } else if (!draft.formData?.arrivalTime) {
        setShowTimeModal(true)
      } else if (draft.selectedEquipmentType === "스카이") {
        if (!draft.skyWorkDuration && !draft.formData?.workSchedule) {
          setShowWorkScheduleModal(true)
        } else if (!draft.formData?.totalAmount) {
          setShowTotalAmountModal(true)
        } else if (!draft.skyPaymentMethod) {
          setShowPaymentModal(true)
        } else if (!draft.formData?.address) {
          setShowAddressModal(true)
        }
      } else if (draft.selectedEquipmentType === "사다리") {
        if (draft.selectedLadderType === "이삿짐" && !draft.ladderMovingTonnage) {
          setShowLadderTonnageModal(true)
        } else if (draft.selectedLadderType === "현장" && !draft.ladderWorkDuration) {
          setShowLadderWorkDurationModal(true)
        } else if (!draft.ladderAmount) {
          setShowLadderAmountModal(true)
        } else if (!draft.ladderPaymentMethod) {
          setShowLadderPaymentModal(true)
        } else if (!draft.formData?.address) {
          setShowAddressModal(true)
        } else if (!draft.ladderContact) {
          setShowLadderContactModal(true)
        }
      }
      
      return true
    }
    return false
  }

  // 발주대상 선택 핸들러
  const handleOrderTargetSelect = (target: "전체" | "모임방" | "지정") => {
    setSelectedOrderTarget(target)
    setShowOrderTargetModal(false)
    
    if (target === "전체") {
      setShowEquipmentTypeModal(true)
    } else if (target === "모임방") {
      setShowMoimListModal(true)
    } else if (target === "지정") {
      setShowDesignatedUserModal(true)
    }
  }
  
  // 장비유형 선택 핸들러
  const handleEquipmentTypeSelect = (type: "스카이" | "사다리") => {
    setSelectedEquipmentType(type)
    setShowEquipmentTypeModal(false)
    
    if (type === "사다리") {
      setShowLadderTypeModal(true)
    } else {
      // CASE1: 스카이 선택 - 자동 플로우 시작
      setIsAutoFlowActive(true)
      setAutoFlowStep(1) // 장비기종 단계
      setTimeout(() => setShowVehicleTonnageModal(true), 300)
    }
  }
  
  // 사다리유형 선택 핸들러
  const handleLadderTypeSelect = (type: "이삿짐" | "현장") => {
    setSelectedLadderType(type)
    setShowLadderTypeModal(false)
    // CASE2-1: 사다리 이삿짐 선택 - 자동 플로우 시작
    setIsAutoFlowActive(true)
    setAutoFlowStep(1) // 기종/옵션 단계
    setTimeout(() => setShowVehicleTonnageModal(true), 300)
  }
  
  // 모임방 선택 핸들러
  const handleMoimSelect = (moimName: string) => {
    setSelectedMoim(moimName)
    setShowMoimListModal(false)
    setShowEquipmentTypeModal(true)
  }
  
  // 톤수/길이 선택 완료 핸들러
  const handleVehicleTonnageSelect = (tonnage: string, length?: string) => {
    const vehicleValue = length ? `${tonnage} ${length}` : tonnage
    setFormData((prev) => ({ 
      ...prev, 
      vehicleType: vehicleValue,
      group: selectedOrderTarget === "모임방" ? selectedMoim : selectedOrderTarget
    }))
    setShowVehicleTonnageModal(false)
    
    // 순차 프로세스면 다음 단계로
    if (isSequentialFlow) {
      setTimeout(() => setShowArrivalDateModal(true), 300)
    }
  }
  
  // 도착일 선택 핸들러
  const handleArrivalDateSelect = (date: string) => {
    setFormData((prev) => ({ ...prev, arrivalDate: date }))
    setShowArrivalDateModal(false)
    
if (isSequentialFlow) {
        setTimeout(() => {
          setTimeInput("")
          setSelectedHour(null)
          setSelectedMinute(null)
          setShowTimeModal(true)
        }, 300)
      }
  }
  
  // 도착시간 선택 완료 후 다음 단계
  const handleTimeConfirmSequential = () => {
    if (timeInput.length === 4) {
      const hours = timeInput.slice(0, 2)
      const minutes = timeInput.slice(2)
      setFormData((prev) => ({ ...prev, arrivalTime: `${hours}:${minutes}` }))
      setShowTimeModal(false)
      
      if (isSequentialFlow) {
        setTimeout(() => setShowWorkScheduleModal(true), 300)
      }
    }
  }

  // 시 선택 핸들러
  const handleHourSelect = (hour: string) => {
    setSelectedHour(hour)
  }

  // 분 선택 핸들러 - 선택 후 자동으로 다음 단계로 이동
  const handleMinuteSelect = (minute: string) => {
    setSelectedMinute(minute)
    if (selectedHour) {
      const formattedTime = `${selectedHour}:${minute}`
      setFormData((prev) => ({ ...prev, arrivalTime: formattedTime }))
      setShowTimeModal(false)
      setSelectedHour(null)
      setSelectedMinute(null)
      
      if (isSequentialFlow) {
        // 사다리인 경우 별도 플로우
        if (selectedEquipmentType === "사다리") {
          if (selectedLadderType === "이삿짐") {
            // 이삿짐: 톤수 선택으로 이동
            setTimeout(() => setShowLadderTonnageModal(true), 300)
          } else {
            // 현장: 작업소요 선택으로 이동
            setTimeout(() => setShowLadderWorkDurationModal(true), 300)
          }
        } else {
          // 스카이인 경우 기존 플로우
          setTimeout(() => setShowWorkScheduleModal(true), 300)
        }
      }
    }
  }
  
  // 사다리 이삿짐 톤수 선택 핸들러
  const handleLadderTonnageSelect = (tonnage: string) => {
    setLadderMovingTonnage(tonnage)
  }
  
  // 사다리 이삿짐 톤수 확인 핸들러 (톤수 + 작업내용 선택 후)
  const handleLadderTonnageConfirm = () => {
    if (!ladderMovingTonnage) return
    
    setShowLadderTonnageModal(false)
    
  // 선택한 층수와 톤수로 가격 계산 - price-calculator 함수 사용
  if (ladderFloorInfo) {
  const isLoadAndUnload = ladderMovingWorkType === "상·하차"
  const price = calculateLadderMovingPriceLocal(ladderFloorInfo.floor, ladderMovingTonnage, isLoadAndUnload)
  setLadderAmount(String(price))
  setLadderPriceBreakdown({
    type: "moving",
    floor: ladderFloorInfo.floor,
    basePrice: price,
    totalPrice: price,
    tonnage: ladderMovingTonnage,
    durationLabel: isLoadAndUnload ? "상·하차" : "편도",
  })
  }
  
  setTimeout(() => setShowLadderAmountModal(true), 300)
  }
  
// 사다리 현장 작업소요 선택 핸들러 (선택만, 자동 이동 안함)
  const handleLadderWorkDurationSelect = (duration: string) => {
  setLadderWorkDuration(duration)
  // 확장 모달에서 선택한 경우 확장 모달 닫기
  setShowDaysExpandModal(false)
  }
  
// 사다리 현장 작업소요 확인 핸들러 (완료 버튼)
  const handleLadderWorkDurationConfirm = () => {
  if (!ladderWorkDuration) return
  
  setShowLadderWorkDurationModal(false)
  
  // 선택한 층수와 작업소요로 가격 계산 - 통합 함수 사용
  if (ladderFloorInfo) {
  const price = calculateLadderOnsitePriceForOrder(ladderFloorInfo.floor, ladderWorkDuration)
  if (price !== null) {
  setLadderAmount(String(price))
  // 사다리 현장 breakdown 저장
  const floorNum = extractFloorNumber(ladderFloorInfo.floor)
  const row = getLadderPriceRow(floorNum)
  if (row) {
    const dayMatch = ladderWorkDuration.match(/^(\d+)일$/)
    const hourMatch = ladderWorkDuration.match(/^(\d+)시간$/)
    const isHalfDay = ladderWorkDuration.includes("반나절") || ladderWorkDuration === "오전" || ladderWorkDuration === "오후"
    
    if (dayMatch) {
      // 일 단위: 하루 가격 x 일수
      const days = parseInt(dayMatch[1], 10)
      setLadderPriceBreakdown({
        type: "onSite",
        floor: ladderFloorInfo.floor,
        basePrice: row.onsite.hour8,
        totalPrice: price,
        hour1Price: row.onsite.hour8,
        extraHourPrice: row.onsite.extraHour,
        extraHours: 0,
        durationLabel: ladderWorkDuration,
        days: days,
        hour4Price: row.onsite.hour4,
        hour8Price: row.onsite.hour8,
      })
    } else if (isHalfDay) {
      // 반나절: 4시간 패키지
      setLadderPriceBreakdown({
        type: "onSite",
        floor: ladderFloorInfo.floor,
        basePrice: row.onsite.hour4,
        totalPrice: price,
        hour1Price: row.onsite.hour1,
        extraHourPrice: row.onsite.extraHour,
        extraHours: 0,
        durationLabel: ladderWorkDuration,
        hour4Price: row.onsite.hour4,
        hour8Price: row.onsite.hour8,
      })
    } else if (hourMatch) {
      const hours = parseInt(hourMatch[1], 10)
      if (hours <= 3) {
        // 1~3시간: 기본 + 추가
        setLadderPriceBreakdown({
          type: "onSite",
          floor: ladderFloorInfo.floor,
          basePrice: row.onsite.hour1,
          totalPrice: price,
          hour1Price: row.onsite.hour1,
          extraHourPrice: row.onsite.extraHour,
          extraHours: hours > 1 ? hours - 1 : 0,
          durationLabel: ladderWorkDuration,
          hour4Price: row.onsite.hour4,
          hour8Price: row.onsite.hour8,
        })
      } else if (hours === 4) {
        // 4시간: 반나절 패키지
        setLadderPriceBreakdown({
          type: "onSite",
          floor: ladderFloorInfo.floor,
          basePrice: row.onsite.hour4,
          totalPrice: price,
          hour1Price: row.onsite.hour1,
          extraHourPrice: row.onsite.extraHour,
          extraHours: 0,
          durationLabel: ladderWorkDuration,
          hour4Price: row.onsite.hour4,
          hour8Price: row.onsite.hour8,
        })
      } else if (hours <= 7) {
        // 5~7시간: 반나절 + 추가
        setLadderPriceBreakdown({
          type: "onSite",
          floor: ladderFloorInfo.floor,
          basePrice: row.onsite.hour4,
          totalPrice: price,
          hour1Price: row.onsite.hour1,
          extraHourPrice: row.onsite.extraHour,
          extraHours: hours - 4,
          durationLabel: ladderWorkDuration,
          hour4Price: row.onsite.hour4,
          hour8Price: row.onsite.hour8,
        })
      } else {
        // 8시간 이상: 하루 + 추가
        setLadderPriceBreakdown({
          type: "onSite",
          floor: ladderFloorInfo.floor,
          basePrice: row.onsite.hour8,
          totalPrice: price,
          hour1Price: row.onsite.hour1,
          extraHourPrice: row.onsite.extraHour,
          extraHours: hours > 8 ? hours - 8 : 0,
          durationLabel: ladderWorkDuration,
          hour4Price: row.onsite.hour4,
          hour8Price: row.onsite.hour8,
        })
      }
    } else {
      // 기본
      setLadderPriceBreakdown({
        type: "onSite",
        floor: ladderFloorInfo.floor,
        basePrice: row.onsite.hour1,
        totalPrice: price,
        hour1Price: row.onsite.hour1,
        extraHourPrice: row.onsite.extraHour,
        extraHours: 0,
        durationLabel: ladderWorkDuration,
        hour4Price: row.onsite.hour4,
        hour8Price: row.onsite.hour8,
      })
    }
  }
  }
  }
  
  setTimeout(() => setShowLadderAmountModal(true), 300)
  }
  
  // 사다리 현장 작업내용 확인 핸들러
  const handleLadderWorkContentConfirm = () => {
    setShowLadderWorkContentModal(false)
    setTimeout(() => setShowLadderNotesModal(true), 300)
  }
  
// 사다리 금액 확인 핸들러
  const handleLadderAmountConfirm = () => {
// 수수료 계산 - PriceService 통합 함수 사용
  const price = parseFloat(ladderAmount) || 0
  const priceInWon = price * 10000 // 만원 -> 원 변환
  const workType = selectedLadderType === "이삿짐" ? "moving" : "onSite"
  const feeResult = PriceService.calculateLadderFee(priceInWon, workType as "moving" | "onSite")
  setLadderCalculatedFee(feeResult.totalFee)
  
  // 모임방 발주 시 모임방 수수료 계산
  if (selectedOrderTarget === "모임방" && selectedMoim) {
    const gs = useGroupStore.getState()
    const group = gs.myGroups.find(g => g.name === selectedMoim)
    if (group) {
      const rule = gs.getMatchingRule(group.id)
      if (rule?.feeTable) {
        const workTimeKey = workDurationToFeeTableKey(ladderWorkDuration || "하루", "사다리")
        const priceTierKey = selectedLadderType === "이삿짐" ? "이삿짐" : "현장"
        const groupFeeResult = calculateGroupFee({
          equipmentType: "사다리",
          workTime: workTimeKey,
          priceTier: priceTierKey as any,
          amount: price,
          feeTable: rule.feeTable,
        })
        setGroupFeeAmount(groupFeeResult.feeAmount)
        setGroupFeeIsZero(groupFeeResult.isZeroFee)
      } else {
        setGroupFeeAmount(0)
        setGroupFeeIsZero(true)
      }
      // 전체발주 전환 시 예상 수수료
      const publicResult = calculatePublicFee({
        equipmentType: "사다리",
        tier: "mid",
        amount: price,
        workType: selectedLadderType === "이삿짐" ? "moving" : "onsite",
      })
      setPublicFallbackFee(publicResult.feeAmount)
    }
  }
  
  setShowLadderAmountModal(false)
  setTimeout(() => setShowLadderPaymentModal(true), 300)
  }
  
  // 사다리 ���제방식 확인 핸들러
  const handleLadderPaymentConfirm = () => {
    // 결제방식 필수 (결제일자는 선택사항)
    if (!ladderPaymentMethod) return
    
    setShowLadderPaymentModal(false)
    setTimeout(() => setShowAddressModal(true), 300)
  }
  
  // 결제 확인 버튼 활성화 여부 (결제방식만 필수)
  const isPaymentConfirmEnabled = () => {
    if (!ladderPaymentMethod) return false
    return true
  }
  
  // 사다리 주소 확인 후 연락처로 이동
  const handleLadderAddressConfirm = () => {
    if (addressInput) {
      const fullAddress = addressDetail ? `${addressInput} ${addressDetail}` : addressInput
      setFormData((prev) => ({ ...prev, address: fullAddress }))
    }
    setShowAddressModal(false)
    setTimeout(() => setShowLadderContactModal(true), 300)
  }
  
  // 사다리 연락처 확인 핸들러
  const handleLadderContactConfirm = () => {
    setShowLadderContactModal(false)
    // 현장인 경우 작업내용 모달로 이동, 이삿짐은 전달사항으로 이동
    if (selectedLadderType === "현장") {
      setTimeout(() => setShowLadderWorkContentModal(true), 300)
    } else {
      setTimeout(() => setShowLadderNotesModal(true), 300)
    }
  }
  
// 사다리 전달사항 확인 핸들러
  const handleLadderNotesConfirm = () => {
  setShowLadderNotesModal(false)
  }
  
  // 작업일정 선택 핸들러
  const handleWorkScheduleSelect = (schedule: string) => {
    setFormData((prev) => ({ ...prev, workSchedule: schedule }))
    setShowWorkScheduleModal(false)
    
    if (isSequentialFlow) {
      setTimeout(() => setShowTotalAmountModal(true), 300)
    }
  }
  
  // 총액 선택 핸들러
  const handleTotalAmountSelect = (amount: string) => {
    setFormData((prev) => ({ ...prev, totalAmount: amount }))
    setShowTotalAmountModal(false)
    
    if (isSequentialFlow) {
      setTimeout(() => setShowPaymentModal(true), 300)
    }
  }
  
// 스카이 작업소요 선택 핸들러 (선택만, 자동 이동 안함)
  const handleSkyWorkDurationSelect = (duration: string) => {
  setSkyWorkDuration(duration)
  // 확장 모달에서 선택한 경우 확장 모달 닫기
  setShowSkyDaysExpandModal(false)
  }
  
// 스카이 작업소요 확인 핸들러 (완료 버튼)
  const handleSkyWorkDurationConfirm = () => {
  if (!skyWorkDuration) return
  
  setFormData((prev) => ({ ...prev, workSchedule: skyWorkDuration }))
  setShowWorkScheduleModal(false)
  
  if (isSequentialFlow) {
  // 금액 팝업이 열리기 전에 기본 가격 자동 계산
  // 통합 함수 사용: calculateSkyPriceForOrder(vehicleType, workDuration, arrivalTime)
  const vehicleType = formData.vehicleType || ""
  const arrivalTime = formData.arrivalTime || ""
  
  // 통합 함수로 가격 계산 (야간/심야 할증 포함)
  const priceResult = calculateSkyPriceForOrder(vehicleType, skyWorkDuration, arrivalTime)
  
  if (priceResult && priceResult.totalPrice > 0) {
  setSkyAmountInput(priceResult.totalPrice.toString())
  
  // 가격 산출 내역 저장
  const days = extractDaysFromWorkDuration(skyWorkDuration)
  const isMultiDay = days >= 2
  const hours = parseHoursFromDuration(skyWorkDuration)
  const hourlyRate = isMultiDay 
    ? (priceResult.dailyRate ?? priceResult.basePrice / days) / 8
    : (hours > 0 ? priceResult.basePrice / hours : 0)
  setSkyPriceBreakdown({
    basePrice: priceResult.basePrice,
    totalPrice: priceResult.totalPrice,
    hourlyRate,
    workHours: hours,
    dayHours: priceResult.nightInfo?.dayHours ?? hours,
    nightHours: priceResult.nightInfo?.nightHours ?? 0,
    lateNightHours: priceResult.nightInfo?.lateNightHours ?? 0,
    nightSurcharge: priceResult.totalPrice - priceResult.basePrice > 0 
      ? Math.round(hourlyRate * (priceResult.nightInfo?.nightHours ?? 0) * 0.5) : 0,
    lateNightSurcharge: priceResult.totalPrice - priceResult.basePrice > 0 
      ? Math.round(hourlyRate * (priceResult.nightInfo?.lateNightHours ?? 0) * 1.0) : 0,
    arrivalTime: arrivalTime,
    durationLabel: skyWorkDuration,
    tonnageLabel: vehicleType,
    days: isMultiDay ? days : undefined,
    dailyRate: isMultiDay ? (priceResult.dailyRate ?? priceResult.basePrice / days) : undefined,
  })
  } else {
  setSkyPriceBreakdown(null)
  }
  setTimeout(() => setShowTotalAmountModal(true), 300)
  }
  }

  // 스카이 결제 확인 핸들러
  const handleSkyPaymentConfirm = () => {
    // 결제방식 필수 (결제일자는 선택사항)
    if (!skyPaymentMethod) return
    
    setFormData((prev) => ({ ...prev, payment: skyPaymentMethod }))
    setShowPaymentModal(false)
    
    if (isSequentialFlow) {
      setTimeout(() => setShowAddressModal(true), 300)
    }
  }
  
  // 스카이 결제 방식 선택 핸들러
  const handlePaymentSelect = (method: string) => {
    setSkyPaymentMethod(method)
    setShowPaymentModal(false)
    
    if (isSequentialFlow) {
      setTimeout(() => setShowAddressModal(true), 300)
    }
  }
  
  // 스카이 결제 확인 버튼 활성화 여부 (결제방식만 필수)
  const isSkyPaymentConfirmEnabled = () => {
    if (!skyPaymentMethod) return false
    return true
  }
  
// 주소 입력 핸들러
  const handleAddressConfirm = () => {
  if (addressInput) {
  const fullAddress = addressDetail ? `${addressInput} ${addressDetail}` : addressInput
  setFormData((prev) => ({ ...prev, address: fullAddress }))
  setShowAddressModal(false)
  setAddressInput("")
  
  // 사다리인 경우 연락처 모달로 이동
  if (selectedEquipmentType === "사다리" && isSequentialFlow) {
  setTimeout(() => setShowLadderContactModal(true), 300)
  return
  }
  
  // 스카이/크레인인 경우 연락처 모달로 이동
  if (isSequentialFlow) {
  setTimeout(() => setShowSkyContactModal(true), 300)
  return
  }
  
  setAddressDetail("")
  }
  }
  
  // 작업내용 입력 핸들러 (필수 입력 아님)
  const handleWorkContentConfirm = () => {
    if (workContentInput) {
      setFormData((prev) => ({ ...prev, workContent: workContentInput }))
    }
    setShowWorkContentModal(false)
    // 전달 및 특이사항 팝업 열기
    setTimeout(() => setShowTagModal(true), 300)
  }
  
// 발주대상 버튼 클릭시 순차 프로세스 시작
  const startOrderProcess = () => {
    // 임시저장 데이터가 있는지 확인
    const saved = localStorage.getItem("orderDraft")
    if (saved) {
      setShowDraftExistsModal(true)
    } else {
      setIsSequentialFlow(true)
      setShowOrderTargetModal(true)
    }
  }
  
  // 임시저장 불러오기 선택 시
  const handleLoadDraft = () => {
    setShowDraftExistsModal(false)
    loadDraft()
  }
  
  // 새로 시작 선택 시
  const handleStartNew = () => {
    setShowDraftExistsModal(false)
    localStorage.removeItem("orderDraft")
    sessionStorage.removeItem("editingOrderId")
    setEditingOrderId(null)
    // 모든 상태 초기화
    setSelectedOrderTarget("")
    setSelectedMoim("")
    setSelectedDesignatedUser("")
    setSelectedEquipmentType("")
    setSelectedLadderType("")
    setFormData({
      group: "",
      vehicleType: "",
      arrivalDate: "",
      arrivalTime: "",
      workSchedule: "",
      totalAmount: "",
      priceTier: null,
      payment: "",
      address: "",
      addressDetail: "",
      workContent: "",
      tags: [],
      pointVehicle: "",
      designatedDriver: "",
      privateAddress: "",
      privatePhone: "",
      privateNote: "",
      privateNotes: "",
    })
    setSkyWorkDuration("")
    setSkyPaymentMethod("")
    setSkyPaymentDate("")
    setLadderAmount("")
    setLadderPaymentMethod("")
    setLadderPaymentDate("")
    setLadderMovingTonnage("")
    setLadderWorkDuration("")
    setLadderContact("")
    setLadderNotes("")
    setLadderNoteTags([])
    setLadderWorkContent("")
    setIsAutoFlowActive(false)
    setAutoFlowStep(0)
    setIsSequentialFlow(true)
    setShowOrderTargetModal(true)
  }

// 컴포넌트 마운트 시 수정 모드 또는 임시저장 확인
  React.useEffect(() => {
    if (!initialCheckDone) {
      setInitialCheckDone(true)
      
      // 수정할 발주 정보가 있는지 확인
      const editOrderData = localStorage.getItem("editOrderData")
      if (editOrderData) {
        const order = JSON.parse(editOrderData)
        localStorage.removeItem("editOrderData")
        
        // 발주 정보로 상태 설정
        setSelectedEquipmentType(order.equipmentType === "sky" ? "스카이" : "사다리")
        const ladderTypeKo = order.equipmentSubType === "moving" ? "이삿짐" : order.equipmentSubType === "onSite" ? "현장" : (order.equipmentSubType || "")
        setSelectedLadderType(ladderTypeKo)
        setSelectedOrderTarget(order.orderType === "normal" ? "전체" : order.orderType === "group" ? "모임방" : "지정")
        setSelectedMoim(order.groupName || "")
setSelectedDesignatedUser(order.designatedTo ? { name: order.designatedTo, phone: "" } : null)
        
        // 장비기종 표시값 설정 (스카이: "톤수 길이", 사다리: "사다리/서브타입")
        let vehicleTypeDisplay = order.tonnage || ""
        if (order.equipmentType === "sky") {
          vehicleTypeDisplay = [order.tonnage, order.length].filter(Boolean).join(" ") || ""
        } else {
          const subTypeLabel = order.equipmentSubType === "moving" ? "이삿짐" : order.equipmentSubType === "onSite" ? "현장" : (order.equipmentSubType || "")
          vehicleTypeDisplay = `사다리/${subTypeLabel}`
          if (order.workFloors) vehicleTypeDisplay += ` ${order.workFloors}`
        }
        
  setFormData(prev => ({
  ...prev,
  vehicleType: vehicleTypeDisplay,
  arrivalDate: order.workDate || "",
  arrivalTime: order.arrivalTime || "",
  address: order.location || "",
  workContent: order.workContent || "",
  totalAmount: String(order.price) || "",
  designatedUser: order.designatedTo || order.designatedUser || undefined,
  privateNotes: order.equipmentType === "sky" ? (order.notes || "") : "",
  tags: order.tags || [],
  }))
        
        if (order.equipmentType === "sky") {
          setSkyWorkDuration(order.workDuration || "")
          setSkyPaymentMethod(order.paymentType || "")
          setSkyPaymentDate(order.paymentDate || "")
          setFormData(prev => ({ ...prev, payment: order.paymentType || "" }))
          
          // 스카이 수수료 재계산 (order.price는 만원 단위)
          const priceVal = order.price || 0
          if (priceVal > 0) {
            const priceInWon = priceVal * 10000
            const tonnage = order.tonnage || ""
            const lengthStr = order.length || ""
            const parsedLength = parseInt(lengthStr.replace(/[^0-9]/g, ""), 10) || 0
            const parsedHours = parseHoursFromDuration(order.workDuration || "")
            const basePrice = calculateSkyPriceForOrder(tonnage + " " + lengthStr, order.workDuration || "", "12:00")?.totalPrice || priceVal
            let equipment = tonnage.split(" ")[0] || tonnage.split("(")[0].trim()
            if (tonnage.includes("굴절")) {
              const subTypeMatch = tonnage.match(/\(([^)]+)\)/)
              if (subTypeMatch) {
                const subType = subTypeMatch[1].split("~")[0].trim()
                if (subType.includes("3.5톤")) { equipment = "굴절3.5톤" }
                else if (subType.includes("5톤")) { equipment = "굴절5톤" }
                else if (subType.includes("60M")) { equipment = "굴절60M" }
                else if (subType.includes("70M")) { equipment = "굴절70M" }
              }
            }
            const gradeResult = usePriceStore.getState().determineSkyGrade(equipment, parsedLength, parsedHours, basePrice)
            const tier: "old" | "mid" | "new" = gradeResult?.grade || "mid"
            const feeResult = PriceService.calculateSkyFee(priceInWon, tonnage, parsedLength, parsedHours, tier)
            setSkyPriceTier(tier)
            setSkyCalculatedFee(feeResult.totalFee)
          }
        } else {
          // ladderFloorInfo 복원 (톤수 변경 시 가격 재계산에 필수)
          if (order.workFloors) {
            const floorMatch = order.workFloors.match(/(\d+)/)
            const heightMatch = order.workFloors.match(/(\d+m)/)
            if (floorMatch) {
              setLadderFloorInfo({
                floor: floorMatch[1] + "층",
                height: heightMatch ? heightMatch[1] : "",
                tonnage: order.tonnage || "",
              })
            }
          } else {
            // workFloors 없는 경우 기본값으로 설정 (가격 재계산 가능하도록)
            setLadderFloorInfo({
              floor: "5층",
              height: "14m",
              tonnage: order.tonnage || "",
            })
          }
          
          setLadderWorkDuration(order.workDuration || "")
          setLadderAmount(String(order.price) || "")
          setLadderPaymentMethod(order.paymentType || "")
          setLadderPaymentDate(order.paymentDate || "")
          setLadderWorkContent(order.workContent || "")
          setLadderMovingTonnage(order.tonnage || "")
          setLadderContact(order.sitePhone || order.contactPhone || "")
          // 사다리 전달사항 로드
          setLadderNotes(order.notes || "")
          // 사다리 태그 로드
          if (order.notes) {
            const tagMatches = order.notes.match(/#([^\s#]+)/g)
            if (tagMatches) {
              setLadderNoteTags(tagMatches.map((t: string) => t.replace("#", "")))
              setLadderNotes(order.notes.replace(/#[^\s#]+/g, "").trim())
            }
          }
          
          // 사다리 수수료 재계산 (order.price는 만원 단위, PriceService는 원 단위)
          const ladderPrice = order.price || 0
          if (ladderPrice > 0) {
            const ladderPriceInWon = ladderPrice * 10000
            const workType = order.equipmentSubType === "moving" ? "moving" : "onSite"
            const feeResult = PriceService.calculateLadderFee(ladderPriceInWon, workType as "moving" | "onSite")
            setLadderCalculatedFee(feeResult.totalFee)
          }
        }
        
        // 수정할 발주 ID 저장
        sessionStorage.setItem("editingOrderId", order.id)
        setEditingOrderId(order.id)
        
        return // 발주 수정 모드이므로 다른 모달 열지 않음
      }
      
      const saved = localStorage.getItem("orderDraft")
      if (saved) {
        setShowDraftExistsModal(true)
      } else {
        setShowOrderTargetModal(true)
      }
    }
  }, [initialCheckDone])
  
// 발주 작성 중 상태 추적 - 발주대상 선택 후에만 설정
  React.useEffect(() => {
  if (selectedEquipmentType || selectedOrderTarget) {
  sessionStorage.setItem("orderInProgress", "true")
  window.dispatchEvent(new CustomEvent("orderProgressChanged"))
  }
  }, [selectedEquipmentType, selectedOrderTarget])
  
  // saveDraftAndLeave 이벤트 리스너
  React.useEffect(() => {
    const handleSaveDraftAndLeave = () => {
      // 임시저장 데이터 저장
      const draftData = {
        selectedOrderTarget,
        selectedMoim,
        selectedDesignatedUser,
        selectedEquipmentType,
        selectedLadderType,
        formData,
        skyWorkDuration,
        skyPaymentMethod,
        skyPaymentDate,
        ladderAmount,
        ladderPaymentMethod,
        ladderPaymentDate,
        ladderMovingTonnage,
        ladderWorkDuration,
        ladderContact,
        ladderNotes,
        ladderNoteTags,
        ladderWorkContent,
        savedAt: new Date().toISOString(),
      }
      localStorage.setItem("orderDraft", JSON.stringify(draftData))
    }
    
    window.addEventListener("saveDraftAndLeave", handleSaveDraftAndLeave)
    return () => {
      window.removeEventListener("saveDraftAndLeave", handleSaveDraftAndLeave)
    }
  }, [selectedOrderTarget, selectedMoim, selectedDesignatedUser, selectedEquipmentType, selectedLadderType, formData, skyWorkDuration, skyPaymentMethod, skyPaymentDate, ladderAmount, ladderPaymentMethod, ladderPaymentDate, ladderMovingTonnage, ladderWorkDuration, ladderContact, ladderNotes, ladderNoteTags, ladderWorkContent])

  return (
    <div className="flex flex-col h-full bg-muted/30">
      <header className="flex items-center px-4 py-3 bg-card border-b border-border/50">
        <h1 className="text-lg font-bold text-foreground">{editingOrderId ? "발주 수정" : "발주하기"}</h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-36">
        {/* 장비��형�� 선택된 경우에만 BOX 표시 */}
        {selectedEquipmentType && (
          <>
            <div className="p-4">
              <div className="grid grid-cols-3 gap-3">
                {/* 발주대상 */}
                <GridCard
                  icon={User}
                  label="발주대상"
value={
  selectedOrderTarget === "모임방" && selectedMoim
  ? selectedMoim
  : selectedOrderTarget === "지정" && selectedDesignatedUser
  ? selectedDesignatedUser.name
  : selectedOrderTarget === "전체"
  ? "전체"
  : "선택"
  }
                  hasValue={!!selectedOrderTarget}
                  onClick={startOrderProcess}
                />
                {/* 장비기종 */}
                <GridCard
                  icon={Truck}
                  label="장비기종"
                  value={formData.vehicleType || "선택하세요"}
                  hasValue={!!formData.vehicleType}
                  onClick={() => setShowVehicleTonnageModal(true)}
                />
                {/* 도착일 */}
                <GridCard
                  icon={CalendarIcon}
                  label="도착일"
                  value={formData.arrivalDate || "오늘(01/18)"}
                  hasValue={!!formData.arrivalDate}
                  onClick={() => setShowArrivalDateModal(true)}
                />
                {/* 도착시간 */}
                <GridCard
                  icon={Clock}
                  label="도착시간"
                  value={formData.arrivalTime || "시 분"}
                  hasValue={!!formData.arrivalTime}
                  onClick={() => {
                    setTimeInput("")
                    setSelectedHour(null)
                    setSelectedMinute(null)
                    setShowTimeModal(true)
                  }}
                />
                {/* CASE1 스카이: 작업소요, CASE2-1 사다리 이삿짐: 톤수, 사다리 현장: 작업소요 */}
                {selectedEquipmentType === "사다리" ? (
                  selectedLadderType === "현장" ? (
                    <GridCard
                      label="작업소요"
                      subLabel="시간/반나절/하루"
                      value={ladderWorkDuration}
                      hasValue={!!ladderWorkDuration}
                      onClick={() => setShowLadderWorkDurationModal(true)}
                    />
                  ) : (
                    <GridCard
                      label="톤수"
                      subLabel="물량톤수"
                      value={ladderMovingTonnage}
                      hasValue={!!ladderMovingTonnage}
                      onClick={() => setShowLadderTonnageModal(true)}
                    />
                  )
                ) : (
                  <GridCard
                    label="작업소요"
                    subLabel="시간/반나절/하루"
                    value={formData.workSchedule || skyWorkDuration}
                    hasValue={!!formData.workSchedule || !!skyWorkDuration}
                    onClick={() => setShowWorkScheduleModal(true)}
                  />
                )}
                {/* 금액 */}
                {selectedEquipmentType === "사다리" ? (
                  <GridCard
                    label="금액"
                    subLabel="만원"
                    value={ladderAmount ? `${ladderAmount}만원` : ""}
                    hasValue={!!ladderAmount}
                    onClick={() => setShowLadderAmountModal(true)}
                  />
                ) : (
                  <GridCard
                    label="총액"
                    subLabel="만원/단가"
                    value={formData.totalAmount}
                    hasValue={!!formData.totalAmount}
                    onClick={() => setShowTotalAmountModal(true)}
                  />
                )}
                {/* 결제 */}
                {selectedEquipmentType === "사다리" ? (
                  <GridCard
                    icon={CreditCard}
                    label="결제"
                    subLabel="싸인/직수/카드"
                    value={ladderPaymentMethod && ladderPaymentDate ? `${ladderPaymentMethod} / ${ladderPaymentDate}` : ladderPaymentMethod || ""}
                    hasValue={!!ladderPaymentMethod}
                    onClick={() => setShowLadderPaymentModal(true)}
                  />
                ) : (
                  <GridCard
                    icon={CreditCard}
                    label="결제"
                    subLabel="직수/현수/싸인"
                    value={formData.payment}
                    hasValue={!!formData.payment}
                    onClick={() => setShowPaymentModal(true)}
                  />
                )}
                {/* 주소 */}
                <GridCard
                  icon={MapPin}
                  label="주소"
                  value={formData.address}
                  hasValue={!!formData.address}
                  onClick={() => setShowAddressModal(true)}
                />
                {/* 현장담당연락처 - 스카이/사다리 공통 */}
                {selectedEquipmentType === "사다리" ? (
                  <GridCard
                    icon={User}
                    label="현장담당"
                    subLabel="연락처"
                    value={ladderContact}
                    hasValue={!!ladderContact}
                    onClick={() => setShowLadderContactModal(true)}
                  />
                ) : (
                  <GridCard
                    icon={User}
                    label="현장담당"
                    subLabel="연락처"
                    value={skyContact || formData.sitePhone}
                    hasValue={!!(skyContact || formData.sitePhone)}
                    onClick={() => setShowSkyContactModal(true)}
                  />
                )}
              </div>
            </div>

            <div className="px-4 space-y-3">
              {/* 스카이/크레인: 작업내용 */}
              {selectedEquipmentType !== "사다리" && (
                <ListCard
                  label="작업내용"
                  value={formData.workContent || undefined}
                  hasValue={!!formData.workContent}
                  onClick={() => setShowWorkContentModal(true)}
                />
              )}
              
              {/* 사다리 현장: 작업내용 */}
              {selectedEquipmentType === "사다리" && selectedLadderType === "현장" && (
                <ListCard
                  label="작업내용"
                  value={ladderWorkContent || undefined}
                  hasValue={!!ladderWorkContent}
                  onClick={() => setShowLadderWorkContentModal(true)}
                />
              )}
              
              {/* 전달 및 특이사항 */}
              {selectedEquipmentType === "사다리" ? (
                <ListCard
                  label="전달 및 특이사항"
                  value={ladderNoteTags.length > 0 || ladderNotes ? 
                    [...ladderNoteTags.map(t => `#${t}`), ladderNotes].filter(Boolean).join(" ") : undefined}
                  hasValue={ladderNoteTags.length > 0 || !!ladderNotes}
                  onClick={() => setShowLadderNotesModal(true)}
                />
              ) : (
<ListCard
  label="전달 및 특이사항"
  value={formData.tags.length > 0 || formData.privateNotes ?
  [...formData.tags.map(t => `#${t}`), formData.privateNotes].filter(Boolean).join(" ") : undefined}
  hasValue={formData.tags.length > 0 || !!formData.privateNotes}
  onClick={() => {
  setTempTags(formData.tags)
  setShowTagModal(true)
  }}
  />
  )}
  
  {/* 지정발주 - 카카오 스타일 */}
  <button
    onClick={() => setShowDesignatedOrderModal(true)}
    className={cn(
      "w-full mt-4 p-4 rounded-2xl transition-all text-left",
      formData.designatedUser
        ? "bg-yellow-400 hover:bg-yellow-500"
        : "bg-yellow-300 hover:bg-yellow-400"
    )}
  >
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className={cn(
          "w-10 h-10 rounded-full flex items-center justify-center",
          formData.designatedUser 
            ? "bg-yellow-600" 
            : "bg-yellow-500"
        )}>
          <UserPlus className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className={cn(
            "text-sm font-bold",
            formData.designatedUser ? "text-yellow-900" : "text-yellow-800"
          )}>
            {formData.designatedUser ? "지정발주" : "지정발주 (선택)"}
          </p>
          <p className={cn(
            "text-xs mt-0.5 font-medium",
            formData.designatedUser ? "text-yellow-800" : "text-yellow-700"
          )}>
            {formData.designatedUser 
              ? `${formData.designatedUser}님에게 발주`
              : "특정 기사님을 지정하여 발주합니다"
            }
          </p>
        </div>
      </div>
      <ChevronRight className={cn(
        "w-5 h-5",
        formData.designatedUser ? "text-yellow-800" : "text-yellow-700"
      )} />
    </div>
  </button>
  
  {/* 지정발주 취소 버튼 - 지정발주 상태일 때만 표시 */}
  {formData.designatedUser && (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        setFormData(prev => ({
          ...prev,
          designatedUser: undefined,
          designatedPhone: undefined
        }))
        setSelectedDesignatedUser(null)
      }}
      className="w-full mt-2 p-3 rounded-xl border border-muted-foreground/30 bg-muted/30 flex items-center justify-center gap-2"
    >
      <X className="w-4 h-4 text-muted-foreground" />
      <span className="text-sm font-medium text-muted-foreground">지정발주 취소 (전체발주로 전환)</span>
    </button>
  )}
  </div>
          </>
        )}
      </div>

<div className="fixed bottom-16 left-0 right-0 p-4 bg-card border-t border-border/50 flex gap-3 safe-area-bottom">
        <Button
          variant="outline"
          className="h-12 px-6 text-base font-semibold rounded-xl bg-transparent"
          onClick={handleCancel}
        >
          취소
        </Button>
        <Button
          variant="secondary"
          className="flex-1 h-12 text-base font-semibold rounded-xl bg-muted hover:bg-muted/80"
          onClick={handleSaveDraft}
        >
          임시저장
        </Button>
        <Button className="flex-1 h-12 text-base font-semibold rounded-xl" onClick={handleSubmit}>
          완료
        </Button>
      </div>

<BottomSheet
        open={showTimeModal}
        onClose={() => {
          setShowTimeModal(false)
          setSelectedHour(null)
          setSelectedMinute(null)
        }}
        title="도착시간"
        onBack={() => {
          setShowTimeModal(false)
          setSelectedHour(null)
          setSelectedMinute(null)
          setTimeout(() => setShowArrivalDateModal(true), 300)
        }}
      >
        <div className="p-5">
          {/* 시 선택 */}
          <p className="text-sm font-medium mb-3">시 선택</p>
          <div className="grid grid-cols-5 gap-2 mb-6">
            {Array.from({ length: 24 }, (_, i) => {
              const hour = String(i + 1).padStart(2, "0")
              const isSelected = selectedHour === hour
              // 오늘 날짜일 경우 현재 시간 이전은 선택 불가
              const isToday = formData.arrivalDate === today.toISOString().split("T")[0]
              const currentHour = today.getHours()
              const isPastHour = isToday && parseInt(hour) < currentHour
              return (
                <button
                  key={hour}
                  onClick={() => !isPastHour && handleHourSelect(hour)}
                  disabled={isPastHour}
                  className={cn(
                    "py-3 rounded-lg text-sm font-medium transition-all",
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : isPastHour
                        ? "bg-muted/50 text-muted-foreground cursor-not-allowed line-through"
                        : "bg-background border border-border hover:bg-muted"
                  )}
                >
                  {hour}
                </button>
              )
            })}
          </div>

          {/* 분 선택 */}
          <p className="text-sm font-medium mb-3">분 선택</p>
          <div className="grid grid-cols-5 gap-2">
            {["00", "10", "20", "30", "40", "50"].map((minute) => {
              const isSelected = selectedMinute === minute
              // 오늘 날짜이고 현재 시간과 같은 시간대일 경우 현재 분 이전은 선택 불가
              const isToday = formData.arrivalDate === today.toISOString().split("T")[0]
              const currentHour = today.getHours()
              const currentMinute = today.getMinutes()
              const isPastMinute = isToday && selectedHour && parseInt(selectedHour) === currentHour && parseInt(minute) < currentMinute
              const isDisabled = !selectedHour || isPastMinute
              return (
                <button
                  key={minute}
                  onClick={() => !isDisabled && handleMinuteSelect(minute)}
                  disabled={isDisabled}
                  className={cn(
                    "py-3 rounded-lg text-sm font-medium transition-all",
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : isDisabled
                        ? "bg-muted/50 text-muted-foreground cursor-not-allowed"
                        : "bg-background border border-border hover:bg-muted"
                  )}
                >
                  {minute}
                </button>
              )
            })}
          </div>
        </div>
      </BottomSheet>

      <BottomSheet open={showVehicleModal} onClose={() => setShowVehicleModal(false)} title="점수 적립할 차량">
        <div className="p-5 space-y-3">
          {vehicleOptions.map((vehicle) => (
            <button
              key={vehicle.id}
              className={cn(
                "w-full p-4 rounded-2xl text-center font-medium transition-all touch-feedback",
                formData.pointVehicle === vehicle.label
                  ? "bg-primary/10 border-2 border-primary text-primary"
                  : "bg-muted border-2 border-transparent hover:bg-muted/70",
              )}
              onClick={() => {
                setFormData((prev) => ({ ...prev, pointVehicle: vehicle.label }))
                setShowVehicleModal(false)
              }}
            >
              {vehicle.label}
            </button>
          ))}
        </div>
      </BottomSheet>

      <CenterModal 
        open={showTagModal} 
        onClose={() => setShowTagModal(false)}
      >
        <div className="p-5">
          <h3 className="text-lg font-bold mb-4">전달사항</h3>
          
          <Textarea
            autoFocus
            placeholder="전달사항을 자세히 입력해주세요"
            value={formData.privateNotes || ""}
            onChange={(e) => setFormData((prev) => ({ ...prev, privateNotes: e.target.value }))}
            className="min-h-[140px] rounded-2xl mb-4 border-border"
          />
          
          <div className="flex flex-wrap gap-2 mb-6">
            {["친절하신분", "개인차주", "경력자", "시간예민X", "콜말금지", "1군서류", "교육있음"].map((tag) => (
              <button
                key={tag}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-medium transition-colors",
                  tempTags.includes(tag)
                    ? "bg-primary text-primary-foreground"
                    : "bg-background border border-border",
                )}
                onClick={() => {
                  const isCurrentlySelected = tempTags.includes(tag)
                  handleTagToggle(tag)
                  // 태그를 입력창에 추가/제거
                  if (!isCurrentlySelected) {
                    setFormData((prev) => ({
                      ...prev,
                      privateNotes: prev.privateNotes ? `${prev.privateNotes} #${tag}` : `#${tag}`
                    }))
                  } else {
                    // 태그 제거 시 입력창에서도 제거
                    setFormData((prev) => ({
                      ...prev,
                      privateNotes: (prev.privateNotes || "").replace(` #${tag}`, "").replace(`#${tag}`, "").trim()
                    }))
                  }
                }}
              >
                {tag}
              </button>
            ))}
          </div>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-xl font-semibold bg-transparent"
              onClick={() => setShowTagModal(false)}
            >
              취소
            </Button>
            <Button 
              className="flex-1 h-12 rounded-xl font-semibold" 
              onClick={confirmTags}
            >
              확인
            </Button>
          </div>
        </div>
      </CenterModal>

      <CenterModal open={showPrivateModal} onClose={() => setShowPrivateModal(false)}>
        <div className="px-5 pt-6 pb-5">
          <h3 className="text-lg font-bold text-center mb-1">수주자에게만 공개</h3>
          <p className="text-sm text-muted-foreground text-center mb-5">(선택)</p>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground mb-2 block">현장 주소</label>
              <Textarea
                placeholder="상세 주소 입력"
                value={formData.privateAddress}
                onChange={(e) => setFormData((prev) => ({ ...prev, privateAddress: e.target.value }))}
                rows={3}
                className="rounded-xl border-muted bg-muted/50 focus:bg-card resize-none"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground mb-2 block">현장 연락처</label>
              <Input
                placeholder="010-1234-5678"
                value={formData.privatePhone}
                onChange={(e) => setFormData((prev) => ({ ...prev, privatePhone: e.target.value }))}
                className="rounded-xl border-muted bg-muted/50 focus:bg-card h-12"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground mb-2 block">기타</label>
              <Textarea
                placeholder="전달 사항을 입력해 주세요"
                value={formData.privateNote}
                onChange={(e) => setFormData((prev) => ({ ...prev, privateNote: e.target.value }))}
                rows={3}
                className="rounded-xl border-muted bg-muted/50 focus:bg-card resize-none"
              />
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <Button
              variant="secondary"
              className="flex-1 h-12 rounded-xl font-semibold"
              onClick={() => setShowPrivateModal(false)}
            >
              취소
            </Button>
            <Button className="flex-1 h-12 rounded-xl font-semibold" onClick={() => setShowPrivateModal(false)}>
              확인
            </Button>
          </div>
        </div>
      </CenterModal>

      {/* 발주대상 선택 모달 */}
      <BottomSheet 
        open={showOrderTargetModal} 
        onClose={() => setShowOrderTargetModal(false)} 
        title="발주대상"
        hideClose={true}
        preventOutsideClick={true}
      >
        <div className="p-5 pb-20 space-y-3">
          <button
            onClick={() => handleOrderTargetSelect("전체")}
            className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-primary/30 hover:border-primary transition-colors"
          >
            <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center">
              <svg className="w-8 h-8 text-primary-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
            </div>
            <span className="text-lg font-semibold">전체 발주하기</span>
          </button>
          
          <button
            onClick={() => handleOrderTargetSelect("모임방")}
            className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-primary/30 hover:border-primary transition-colors"
          >
            <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center">
              <svg className="w-8 h-8 text-primary-foreground" viewBox="0 0 24 24" fill="currentColor">
                <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>
              </svg>
            </div>
            <span className="text-lg font-semibold">모임방 발주하기</span>
          </button>
        </div>
      </BottomSheet>

      {/* 장비유형 선택 모달 (스카이/사다리) */}
      <BottomSheet 
        open={showEquipmentTypeModal} 
        onClose={() => setShowEquipmentTypeModal(false)} 
        title="장비유형"
        hideClose={true}
        preventOutsideClick={true}
        onBack={() => {
          setShowEquipmentTypeModal(false)
          setTimeout(() => setShowOrderTargetModal(true), 300)
        }}
      >
        <div className="p-5 pb-20 space-y-3">
          <button
            onClick={() => handleEquipmentTypeSelect("스카이")}
            className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-primary/30 hover:border-primary transition-colors"
          >
            <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center">
              <svg className="w-8 h-8 text-primary-foreground" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"/>
              </svg>
            </div>
            <span className="text-lg font-semibold">스카이</span>
          </button>
          
          <button
            onClick={() => handleEquipmentTypeSelect("사다리")}
            className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-primary/30 hover:border-primary transition-colors"
          >
            <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center">
              <svg className="w-8 h-8 text-primary-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M8 3v18M16 3v18M8 8h8M8 13h8M8 18h8" />
              </svg>
            </div>
            <span className="text-lg font-semibold">사다리</span>
          </button>
        </div>
      </BottomSheet>

      {/* 사다리유형 선택 모달 (이삿짐/현장) */}
      <BottomSheet 
        open={showLadderTypeModal} 
        onClose={() => setShowLadderTypeModal(false)} 
        title="사다리유형"
        onBack={() => {
          setShowLadderTypeModal(false)
          setTimeout(() => setShowEquipmentTypeModal(true), 300)
        }}
      >
        <div className="p-5 pb-20 space-y-3">
          <button
            onClick={() => handleLadderTypeSelect("이삿짐")}
            className="w-full flex items-center gap-4 p-4 rounded-2xl bg-primary hover:bg-primary/90 transition-colors"
          >
            <div className="w-14 h-14 rounded-full bg-primary-foreground/20 flex items-center justify-center">
              <svg className="w-8 h-8 text-primary-foreground" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20 8h-3V6c0-1.1-.9-2-2-2H9c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v10h20V10c0-1.1-.9-2-2-2zM9 6h6v2H9V6z"/>
              </svg>
            </div>
            <span className="text-lg font-semibold text-primary-foreground">이삿짐</span>
          </button>
          
          <button
            onClick={() => handleLadderTypeSelect("현장")}
            className="w-full flex items-center gap-4 p-4 rounded-2xl bg-primary hover:bg-primary/90 transition-colors"
          >
            <div className="w-14 h-14 rounded-full bg-primary-foreground/20 flex items-center justify-center">
              <svg className="w-8 h-8 text-primary-foreground" viewBox="0 0 24 24" fill="currentColor">
                <path d="M1 22h22L12 2 1 22zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/>
              </svg>
            </div>
            <span className="text-lg font-semibold text-primary-foreground">현장</span>
          </button>
        </div>
      </BottomSheet>

      {/* 모임방 선택 모달 */}
      <BottomSheet 
        open={showMoimListModal} 
        onClose={() => setShowMoimListModal(false)} 
        title="모임방"
        onBack={() => {
          setShowMoimListModal(false)
          setTimeout(() => setShowOrderTargetModal(true), 300)
        }}
      >
        <div className="p-5 pb-20">
          <p className="text-center text-muted-foreground mb-6">발주할 모임방을 선택해주세요</p>
          
          {moimList.length > 0 ? (
            <div className="space-y-3">
              {moimList.map((moim) => (
                <button
                  key={moim.id}
                  onClick={() => handleMoimSelect(moim.name)}
                  className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-border hover:border-primary transition-colors"
                >
                  <div className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center text-white font-bold",
                    moim.icon === "yellow" && "bg-yellow-500",
                    moim.icon === "orange" && "bg-primary",
                    moim.icon === "blue" && "bg-blue-500",
                  )}>
                    {moim.name.charAt(0)}
                  </div>
                  <span className="text-base font-medium">{moim.name}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center py-10">
              <p className="text-destructive mb-4">커뮤니티를 불러올 수 없습니다</p>
              <Button className="rounded-xl">다시 시도</Button>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* 지정사용자 선택 모달 */}
      <BottomSheet 
        open={showDesignatedUserModal} 
        onClose={() => setShowDesignatedUserModal(false)} 
        title="지정 발주"
        onBack={() => {
          setShowDesignatedUserModal(false)
          setTimeout(() => setShowOrderTargetModal(true), 300)
        }}
      >
        <div className="p-5 pb-20">
          <p className="text-sm text-muted-foreground mb-4">이전에 수주했던 사업자 (최신순)</p>
          
          {previousContractors.length > 0 ? (
            <div className="space-y-3">
              {previousContractors.map((contractor) => (
                <button
                  key={contractor.id}
                  onClick={() => {
                    setSelectedDesignatedUser(contractor.name)
                    setShowDesignatedUserModal(false)
                    setShowEquipmentTypeModal(true)
                  }}
                  className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-border hover:border-primary transition-colors"
                >
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <User className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1 text-left">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{contractor.name}</span>
                      <span className="text-sm text-muted-foreground">({contractor.company})</span>
                    </div>
                    <div className="text-sm text-muted-foreground">{contractor.phone}</div>
                    <div className="text-xs text-muted-foreground/70">최근 발주: {contractor.lastOrderDate}</div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center py-10">
              <p className="text-muted-foreground mb-4">이전 수주자가 없습니다</p>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* 장비기종 선택 (스카이) - 새 컴포넌트 */}
      {showVehicleTonnageModal && selectedEquipmentType === "스카이" && (
        <EquipmentSelector
          onClose={() => setShowVehicleTonnageModal(false)}
          onConfirm={(selection) => {
            const vehicleValue = selection.lengths.length > 0 
              ? `${selection.tonnages.join(", ")} (${selection.lengths[0]}~${selection.lengths[selection.lengths.length - 1]})`
              : ""
            setFormData((prev) => ({ 
              ...prev, 
              vehicleType: vehicleValue,
              group: selectedOrderTarget === "모임방" ? selectedMoim : selectedOrderTarget
            }))
            setShowVehicleTonnageModal(false)
            
            if (isSequentialFlow) {
              setTimeout(() => setShowArrivalDateModal(true), 300)
            }
          }}
        />
      )}

{/* 사다리 기종/옵션 선택 - 새 컴포넌트 */}
      {showVehicleTonnageModal && selectedEquipmentType === "사다리" && (
        <LadderSelector
          onClose={() => setShowVehicleTonnageModal(false)}
          onConfirm={(selection) => {
            const floorInfo = selection.floor
            const tonnageInfo = selection.tonnage
            const options: string[] = []
            if (selection.options.height) options.push(`전고 ${selection.options.height}`)
            if (selection.options.support) options.push(`짐짜주기 ${selection.options.support}`)
            if (selection.options.distance) options.push(`이동거리 ${selection.options.distance}`)
            if (selection.options.hasDump) options.push("덤프")
            
            const vehicleValue = options.length > 0
              ? `${floorInfo} / ${tonnageInfo} (${options.join(", ")})`
              : `${floorInfo} / ${tonnageInfo}`
            
            // 층수 정보 저장 (가격 계산용)
            const floorNum = floorInfo.replace(/[^0-9]/g, "")
            setLadderFloorInfo({ floor: floorNum + "층", height: selection.height || "", tonnage: tonnageInfo })
            
            setFormData((prev) => ({ ...prev, vehicleType: vehicleValue }))
            setShowVehicleTonnageModal(false)
            if (isSequentialFlow) {
              setTimeout(() => setShowArrivalDateModal(true), 300)
            }
          }}
        />
      )}

      {/* 도착일 선택 모달 - 달력 */}
      <BottomSheet 
        open={showArrivalDateModal} 
        onClose={() => setShowArrivalDateModal(false)} 
        title="작업날짜" 
        height="full"
        onBack={() => {
          setShowArrivalDateModal(false)
          setTimeout(() => setShowVehicleTonnageModal(true), 300)
        }}
      >
        <div className="p-5 pb-20">
          {/* 긴급 / 오늘 / 내일 버튼 */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <button
              onClick={() => {
                const now = new Date()
                now.setMinutes(now.getMinutes() + 50)
                const month = now.getMonth() + 1
                const day = now.getDate()
                const dayOfWeek = ["일", "월", "화", "수", "목", "금", "토"][now.getDay()]
                const hour = now.getHours()
                const minute = Math.floor(now.getMinutes() / 10) * 10
                const period = hour >= 12 ? "오후" : "오전"
                const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour
                
                setFormData((prev) => ({ 
                  ...prev, 
                  arrivalDate: `긴급 ${month}/${day}(${dayOfWeek})`,
                  arrivalTime: `${period} ${displayHour}:${String(minute).padStart(2, '0')}`
                }))
                setShowArrivalDateModal(false)
                if (isSequentialFlow) {
                  setTimeout(() => setShowWorkScheduleModal(true), 300)
                }
              }}
              className="py-4 rounded-xl bg-destructive text-destructive-foreground font-bold transition-colors"
            >
              긴급
            </button>
            <button
              onClick={() => {
                const month = today.getMonth() + 1
                const day = today.getDate()
                const dayOfWeek = ["일", "월", "화", "수", "목", "금", "토"][today.getDay()]
                handleArrivalDateSelect(`오늘 ${month}/${day}(${dayOfWeek})`)
              }}
              className="py-4 rounded-xl bg-muted hover:bg-muted/70 font-bold transition-colors"
            >
              오늘
            </button>
            <button
              onClick={() => {
                const tomorrow = new Date()
                tomorrow.setDate(tomorrow.getDate() + 1)
                const month = tomorrow.getMonth() + 1
                const day = tomorrow.getDate()
                const dayOfWeek = ["일", "월", "화", "수", "목", "금", "토"][tomorrow.getDay()]
                handleArrivalDateSelect(`내일 ${month}/${day}(${dayOfWeek})`)
              }}
              className="py-4 rounded-xl bg-muted hover:bg-muted/70 font-bold transition-colors"
            >
              내일
            </button>
          </div>
          
          {/* 달력 네비게이션 */}
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1))}
              className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center hover:bg-muted/70"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="text-xl font-bold">
              {calMonth.getFullYear()}년 {calMonth.getMonth() + 1}월
            </span>
            <button
              onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1))}
              className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center hover:bg-muted/70"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
          
          {/* 요일 헤더 */}
          <div className="grid grid-cols-7 gap-1 mb-2 border rounded-xl p-3">
            {["일", "월", "화", "수", "목", "금", "토"].map((d, i) => (
              <div key={d} className={cn(
                "text-center text-sm font-medium py-2",
                i === 0 && "text-red-500",
                i === 6 && "text-blue-500"
              )}>
                {d}
              </div>
            ))}
          </div>
          
          {/* 달력 날짜 */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate() }, (_, day) => {
              const date = new Date(calMonth.getFullYear(), calMonth.getMonth(), day + 1)
              const dayOfWeek = date.getDay()
              const isToday = today.toDateString() === date.toDateString()
              const isPast = date < new Date(today.getFullYear(), today.getMonth(), today.getDate())
              
              return (
                <button
                  key={day}
                  disabled={isPast}
                  onClick={() => {
                    const m = calMonth.getMonth() + 1
                    const dow = ["일", "월", "화", "수", "목", "금", "토"][dayOfWeek]
                    handleArrivalDateSelect(`${m}/${day + 1}(${dow})`)
                  }}
                  className={cn(
                    "aspect-square flex items-center justify-center rounded-xl text-lg font-medium transition-colors",
                    isToday && "bg-primary text-primary-foreground",
                    !isToday && !isPast && "hover:bg-muted",
                    !isToday && dayOfWeek === 0 && !isPast && "text-red-500",
                    !isToday && dayOfWeek === 6 && !isPast && "text-blue-500",
                    isPast && "text-muted-foreground/30"
                  )}
                >
                  {day + 1}
                </button>
              )
            })}
          </div>
        </div>
      </BottomSheet>

      {/* 스카이 작업소요 선택 모달 (사다리 현장과 동일한 형식) */}
      <BottomSheet 
        open={showWorkScheduleModal} 
        onClose={() => setShowWorkScheduleModal(false)} 
        title="작업소요"
        onBack={() => {
          setShowWorkScheduleModal(false)
          setTimeout(() => setShowTimeModal(true), 300)
        }}
      >
        <div className="p-5 pb-20">
          {/* 일 선택 */}
          <div className="mb-6">
            <p className="text-sm font-semibold mb-3">일</p>
            <div className="flex flex-wrap gap-2">
              {["1일", "2일", "3일", "월대"].map((day) => (
                <button
                  key={day}
                  onClick={() => handleSkyWorkDurationSelect(day)}
                  className={cn(
                    "px-5 py-3 rounded-xl border-2 font-medium transition-colors",
                    skyWorkDuration === day
                      ? "bg-primary/20 border-primary"
                      : "bg-background border-border hover:border-primary/50"
                  )}
                >
                  {day}
                </button>
              ))}
              <button
                onClick={() => setShowSkyDaysExpandModal(true)}
                className="px-5 py-3 rounded-xl border-2 border-dashed border-border hover:border-primary/50 font-medium"
              >
                ...
              </button>
            </div>
          </div>

          {/* 반나절 선택 */}
          <div className="mb-6">
            <p className="text-sm font-semibold mb-3">반나절</p>
            <div className="flex gap-2">
              {["오전", "오후"].map((half) => (
                <button
                  key={half}
                  onClick={() => handleSkyWorkDurationSelect(`반나절 ${half}`)}
                  className={cn(
                    "flex-1 py-3 rounded-xl border-2 font-medium transition-colors",
                    skyWorkDuration === `반나절 ${half}`
                      ? "bg-primary/20 border-primary"
                      : "bg-background border-border hover:border-primary/50"
                  )}
                >
                  {half}
                </button>
              ))}
            </div>
          </div>

          {/* 시간 선택 */}
          <div className="mb-6">
            <p className="text-sm font-semibold mb-3">시간</p>
            <div className="flex flex-wrap gap-2">
              {["1시간", "2시간", "3시간", "4시간", "5시간"].map((hour) => (
                <button
                  key={hour}
                  onClick={() => handleSkyWorkDurationSelect(hour)}
                  className={cn(
                    "px-4 py-3 rounded-xl border-2 font-medium transition-colors",
                    skyWorkDuration === hour
                      ? "bg-primary/20 border-primary"
                      : "bg-background border-border hover:border-primary/50"
                  )}
                >
                  {hour}
                </button>
              ))}
            </div>
          </div>
          
          {/* 완료 버튼 */}
          <Button 
            className="w-full h-12 rounded-xl text-base font-semibold"
            onClick={handleSkyWorkDurationConfirm}
            disabled={!skyWorkDuration}
          >
            완료
          </Button>
        </div>
      </BottomSheet>

      {/* 스카이 일수 선택 확장 모달 */}
      <CenterModal 
        open={showSkyDaysExpandModal} 
        onClose={() => setShowSkyDaysExpandModal(false)}
        onBack={() => setShowSkyDaysExpandModal(false)}
      >
        <div className="p-5">
          <h3 className="text-lg font-bold mb-2 text-center">일수 선택</h3>
          <p className="text-sm text-muted-foreground mb-4 text-center">일수를 선택하세요</p>
          <div className="grid grid-cols-4 gap-2 mb-4">
            {Array.from({ length: 25 }, (_, i) => `${i + 1}일`).map((day) => (
              <button
                key={day}
                onClick={() => handleSkyWorkDurationSelect(day)}
                className={cn(
                  "py-3 rounded-xl border-2 text-sm font-medium transition-colors",
                  skyWorkDuration === day
                    ? "bg-primary/20 border-primary"
                    : "bg-background border-border hover:border-primary/50"
                )}
              >
                {day}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {["1개월", "2개월", "3개월", "4개월", "5개��", "6개월"].map((month) => (
              <button
                key={month}
                onClick={() => handleSkyWorkDurationSelect(month)}
                className={cn(
                  "py-3 rounded-xl border-2 text-sm font-medium transition-colors",
                  skyWorkDuration === month
                    ? "bg-primary/20 border-primary"
                    : "bg-background border-border hover:border-primary/50"
                )}
              >
                {month}
              </button>
            ))}
          </div>
        </div>
      </CenterModal>

      {/* 총액 선택 모달 (사다리와 동일한 숫자패드 형식) */}
      <BottomSheet 
        open={showTotalAmountModal} 
        onClose={() => setShowTotalAmountModal(false)} 
        title="금액"
        onBack={() => {
          setShowTotalAmountModal(false)
          setTimeout(() => setShowWorkScheduleModal(true), 300)
        }}
      >
        <div className="p-5 pb-20">
          <div className="flex items-center gap-4 mb-2">
            <div className="flex-1 bg-muted rounded-xl p-4 text-center">
              <span className="text-3xl font-bold">{skyAmountInput || "0"}</span>
              <span className="text-xl font-semibold ml-1">만원</span>
            </div>
<span className="text-sm text-muted-foreground whitespace-nowrap">
{Number(skyAmountInput).toLocaleString()}만원
</span>
          </div>
          
          {/* 가격 산출 내역 (관리자만 표시) */}
          {isAdmin && skyPriceBreakdown ? (
          <div className="bg-muted/50 rounded-xl p-3 mb-4 text-xs space-y-1">
            <p className="font-semibold text-sm text-foreground mb-2">산출 내역</p>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{skyPriceBreakdown.tonnageLabel} / {skyPriceBreakdown.durationLabel}</span>
              <span className="font-medium">{skyPriceBreakdown.basePrice}만원</span>
            </div>
            {skyPriceBreakdown.days && skyPriceBreakdown.dailyRate ? (
            <div className="flex justify-between text-muted-foreground">
              <span>일 단가</span>
              <span>{skyPriceBreakdown.dailyRate}만원/일</span>
            </div>
            ) : skyPriceBreakdown.workHours > 0 ? (
            <div className="flex justify-between text-muted-foreground">
              <span>시간당 단가</span>
              <span>{skyPriceBreakdown.hourlyRate.toFixed(1)}만원/시간</span>
            </div>
            ) : null}
            {(skyPriceBreakdown.nightHours > 0 || skyPriceBreakdown.lateNightHours > 0) && (
            <>
            <div className="border-t border-border my-1.5" />
            <p className="font-medium text-foreground">시간대별 내역 (도착 {skyPriceBreakdown.arrivalTime})</p>
            {skyPriceBreakdown.dayHours > 0 && (
            <div className="flex justify-between text-muted-foreground">
              <span>주간 ({skyPriceBreakdown.dayHours}시간, 06~19시)</span>
              <span>{Math.round(skyPriceBreakdown.hourlyRate * skyPriceBreakdown.dayHours)}만원</span>
            </div>
            )}
            {skyPriceBreakdown.nightHours > 0 && (
            <div className="flex justify-between text-orange-600">
              <span>야간 ({skyPriceBreakdown.nightHours}시간, 19~22시, x1.5)</span>
              <span>+{skyPriceBreakdown.nightSurcharge}만원</span>
            </div>
            )}
            {skyPriceBreakdown.lateNightHours > 0 && (
            <div className="flex justify-between text-red-600">
              <span>심야 ({skyPriceBreakdown.lateNightHours}시간, 22~06시, x2.0)</span>
              <span>+{skyPriceBreakdown.lateNightSurcharge}만원</span>
            </div>
            )}
            </>
            )}
            <div className="border-t border-border my-1.5" />
            <div className="flex justify-between font-semibold text-sm text-foreground">
              <span>합계</span>
              <span>{skyPriceBreakdown.totalPrice}만원</span>
            </div>
          </div>
          ) : !isAdmin && skyPriceBreakdown ? (
          <div className="mb-4" />
          ) : (
          <p className="text-xs text-muted-foreground mb-4 text-center">
            장비/작업소요/도착시간 선택 후 자동 계산됩니다
          </p>
          )}

          {/* 숫자 키패드 */}
          <div className="grid grid-cols-4 gap-2">
            {["1", "2", "3", "⌫", "4", "5", "6", "↵", "7", "8", "9", ".", "!@#", "0", "—", ","].map((key, i) => (
              <button
                key={i}
                onClick={() => {
                  if (key === "⌫") {
                    setSkyAmountInput((prev) => prev.slice(0, -1))
                  } else if (key === "↵" || key === "," || key === "—" || key === "!@#") {
                    // 특수 키 - 무시
                  } else if (key === ".") {
                    if (!skyAmountInput.includes(".")) {
                      setSkyAmountInput((prev) => prev + key)
                    }
                  } else {
                    setSkyAmountInput((prev) => prev + key)
                  }
                }}
                className={cn(
                  "h-14 rounded-xl text-lg font-semibold transition-all",
                  key === "⌫" || key === "↵" ? "bg-muted/70" : "bg-muted hover:bg-muted/70"
                )}
              >
                {key}
              </button>
            ))}
          </div>

<Button
  className="w-full h-12 mt-6 rounded-xl text-base font-semibold"
  onClick={() => {
  if (skyAmountInput) {
  setFormData((prev) => ({ ...prev, totalAmount: `${skyAmountInput}만원` }))
  
// 단가 등급 결정 및 수수료 계산 (총작업금액 10% + 단가별수수료)
  const price = parseFloat(skyAmountInput)
  const priceInWon = price * 10000 // 만원 -> 원 변환
  const tonnage = formData.vehicleType || ""
  let length = formData.vehicleSize || ""
  const duration = skyWorkDuration || formData.workSchedule || ""
  
  // length가 비어있으면 tonnage에서 길이 추출 (예: "3.5톤 (30M~34M)" -> "30M")
  if (!length && tonnage) {
    const lengthMatch = tonnage.match(/(\d+)M/i)
    if (lengthMatch) {
      length = lengthMatch[1] + "M"
    }
  }
  
  // 야간 할증 전 기본가로 단가 등급 판정
  const parsedHours = parseHoursFromDuration(duration)
  const basePrice = calculateSkyPriceForOrder(tonnage + " " + length, duration, "12:00")?.totalPrice || price
  
  // equipment와 length 추출 (price-store.ts의 determineSkyGrade 호출용)
  let equipment = tonnage.split(" ")[0] || tonnage.split("(")[0].trim()
  let parsedLength = parseInt(length.replace(/[^0-9]/g, ""), 10) || 0
  
  // 굴절 장비 특별 처리
  if (tonnage.includes("굴절")) {
    const subTypeMatch = tonnage.match(/\(([^)]+)\)/)
    if (subTypeMatch) {
      const subType = subTypeMatch[1].split("~")[0].trim()
      if (subType.includes("3.5톤") || subType === "3.5톤") {
        equipment = "굴절3.5톤"
        parsedLength = 28
      } else if (subType.includes("5톤") || subType === "5톤") {
        equipment = "굴절5톤"
        parsedLength = 40
      } else if (subType.includes("60M") || subType === "60M") {
        equipment = "굴절60M"
        parsedLength = 60
      } else if (subType.includes("70M") || subType === "70M") {
        equipment = "굴절70M"
        parsedLength = 70
      }
    }
  }
  
  // price-store의 determineSkyGrade 사용 (단일 데이터 소스)
  const gradeResult = usePriceStore.getState().determineSkyGrade(equipment, parsedLength, parsedHours, basePrice)
  const tier: "old" | "mid" | "new" = gradeResult?.grade || "mid"
  
// 수수료 계산 - PriceService 통합 함수 사용 (최종 금액 기준, 단가 등급은 기본가 기준)
  const feeResult = PriceService.calculateSkyFee(priceInWon, tonnage, parsedLength, parsedHours, tier)
  
  setSkyPriceTier(tier)
  setSkyCalculatedFee(feeResult.totalFee)
  
  // 모임방 발주 시 모임방 수수료 계산
  if (selectedOrderTarget === "모임방" && selectedMoim) {
    const gs = useGroupStore.getState()
    const group = gs.myGroups.find(g => g.name === selectedMoim)
    if (group) {
      const rule = gs.getMatchingRule(group.id)
      if (rule?.feeTable) {
        const workTimeKey = workDurationToFeeTableKey(skyWorkDuration || "하루", "스카이")
        const tierKey = priceTierToFeeTableKey(tier === "new" ? "premium" : tier === "old" ? "economy" : "standard")
        const groupFeeResult = calculateGroupFee({
          equipmentType: "스카이",
          workTime: workTimeKey,
          priceTier: tierKey,
          amount: price,
          feeTable: rule.feeTable,
        })
        setGroupFeeAmount(groupFeeResult.feeAmount)
        setGroupFeeIsZero(groupFeeResult.isZeroFee)
      } else {
        setGroupFeeAmount(0)
        setGroupFeeIsZero(true)
      }
      // 전체발주 전환 시 예상 수수료
      const publicTier = priceTierToPublicTier(tier === "new" ? "premium" : tier === "old" ? "economy" : "standard")
      const publicResult = calculatePublicFee({
        equipmentType: "스카이",
        tier: publicTier,
        amount: price,
      })
      setPublicFallbackFee(publicResult.feeAmount)
    }
  }
  
  setShowTotalAmountModal(false)
  if (isSequentialFlow) {
  setTimeout(() => setShowPaymentModal(true), 300)
  }
  }
  }}
  disabled={!skyAmountInput}
  >
  확인
  </Button>
        </div>
      </BottomSheet>

      {/* 스카이 결제 선택 모달 */}
      <BottomSheet 
        open={showPaymentModal} 
        onClose={() => setShowPaymentModal(false)} 
        title="결제"
        onBack={() => {
          setShowPaymentModal(false)
          setTimeout(() => setShowTotalAmountModal(true), 300)
        }}
      >
        <div className="p-5 pb-20">
          {/* 수수료 토글 */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSkyFeeEnabled(!skyFeeEnabled)}
                className={cn(
                  "w-12 h-6 rounded-full transition-colors relative",
                  skyFeeEnabled ? "bg-primary" : "bg-muted"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-4 h-4 bg-white rounded-full transition-transform",
                  skyFeeEnabled ? "right-1" : "left-1"
                )} />
              </button>
<span className="text-sm font-medium">수수료</span>
  </div>
  <span className="text-primary font-semibold">{skyFeeEnabled ? formatWonToMan(skyCalculatedFee) : "0만원"}</span>
  </div>
          
          {/* 수수료 산출 내역 (관리자만 표시) */}
          {isAdmin && skyFeeEnabled && skyAmountInput && (() => {
            const priceVal = Number(skyAmountInput)
            const priceInWon = priceVal * 10000
            const feeResult = PriceService.calculateSkyFee(priceInWon, "", 0, 0, skyPriceTier)
            const tierLabel = skyPriceTier === "new" ? "신단가(1-2등급)" : skyPriceTier === "old" ? "구단가(4-5등급)" : "중단가(3등급)"
            return (
              <div className="bg-muted/50 rounded-xl p-3 mb-6 text-xs space-y-1.5">
                <p className="font-semibold text-sm text-foreground mb-2">수수료 산출 내역</p>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">기본 수수료 (금액의 10%)</span>
                  <span className="font-medium">{feeResult.baseFee.toLocaleString()}원</span>
                </div>
                {feeResult.tierFee > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{tierLabel} 추가</span>
                  <span className="font-medium">+{feeResult.tierFee.toLocaleString()}원</span>
                </div>
                )}
                <div className="border-t border-border my-1.5" />
                <div className="flex justify-between font-semibold text-sm">
                  <span>합계</span>
                  <span>{feeResult.totalFee.toLocaleString()}원</span>
                </div>
              </div>
            )
          })()}

          {/* 모임방 발주 수수료 정보 */}
          {selectedOrderTarget === "모임방" && selectedMoim && (
            <div className="bg-blue-50 rounded-xl p-3 mb-6 text-xs space-y-2">
              <p className="font-semibold text-sm text-foreground mb-1">[{selectedMoim}] 모임방 수수료</p>
              <div className="flex justify-between">
                <span className="text-muted-foreground">모임방 수수료</span>
                <span className="font-semibold text-primary">
                  {groupFeeIsZero ? "없음 (0원)" : `${groupFeeAmount.toLocaleString()}원`}
                </span>
              </div>
              <div className="border-t border-blue-200 my-1.5" />
              {/* 전체발주 전환 체크박스 */}
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={expandToPublicChecked}
                  onChange={(e) => setExpandToPublicChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-primary"
                />
                <div>
                  <span className="text-sm font-medium">매칭 실패 시 전체발주로 전환</span>
                  {expandToPublicChecked && (
                    <div className="mt-1 text-muted-foreground">
                      전체발주 수수료: <span className="font-semibold text-orange-600">{publicFallbackFee.toLocaleString()}원</span>
                    </div>
                  )}
                </div>
              </label>
            </div>
          )}

          {/* 결제방식 */}
          <div className="mb-6">
            <p className="text-sm font-medium mb-3">결제방식</p>
            <div className="grid grid-cols-4 gap-2">
              {["싸인", "직수", "현수", "카드"].map((method) => (
                <button
                  key={method}
                  onClick={() => {
                    setSkyPaymentMethod(method)
                    // 카드 선택 시 결제일자 초기화
                    if (method === "카드") {
                      setSkyPaymentDate("")
                    }
                  }}
                  className={cn(
                    "py-3 rounded-xl border-2 font-medium transition-colors",
                    skyPaymentMethod === method
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border"
                  )}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          {/* 결제일자 - 카드가 아닌 경우에만 표시 */}
          {skyPaymentMethod && skyPaymentMethod !== "카드" && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium">결제일자</p>
                {skyPaymentDate && !["당일", "7일이내", "15일이내", "1개월이내", "2개월이내", "직접입력"].includes(skyPaymentDate) && (
                  <span className="text-sm text-primary font-medium">{skyPaymentDate}</span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {["당일", "7일이내", "15일이내", "1개월이내", "2개월이내", "직접입력"].map((date) => (
                  <button
                    key={date}
                    onClick={() => {
                      if (date === "직접입력") {
                        setShowSkyPaymentCalendar(true)
                      } else {
                        setSkyPaymentDate(date)
                      }
                    }}
                    className={cn(
                      "py-3 rounded-xl border-2 text-sm font-medium transition-colors",
                      skyPaymentDate === date || (date === "직접입력" && skyPaymentDate && !["당일", "7일이내", "15일이내", "1개월이내", "2개월이내"].includes(skyPaymentDate))
                        ? "bg-primary/20 border-primary"
                        : "bg-background border-border"
                    )}
                  >
                    {date}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Button 
            className="w-full h-12 rounded-xl text-base font-semibold"
            onClick={handleSkyPaymentConfirm}
            disabled={!isSkyPaymentConfirmEnabled()}
          >
            확인
          </Button>
        </div>
      </BottomSheet>

      {/* 스카이 결제일자 달력 모달 */}
      {showSkyPaymentCalendar && (
        <CenterModal
          open={showSkyPaymentCalendar}
          onClose={() => setShowSkyPaymentCalendar(false)}
        >
          <div className="p-5">
            <h3 className="text-lg font-bold mb-4 text-center">결제일자 선택</h3>
            
            {/* 달력 네비게이션 */}
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={() => setSkyPaymentCalMonth(new Date(skyPaymentCalMonth.getFullYear(), skyPaymentCalMonth.getMonth() - 1))}
                className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center hover:bg-muted/70"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-lg font-bold">
                {skyPaymentCalMonth.getFullYear()}년 {skyPaymentCalMonth.getMonth() + 1}월
              </span>
              <button
                onClick={() => setSkyPaymentCalMonth(new Date(skyPaymentCalMonth.getFullYear(), skyPaymentCalMonth.getMonth() + 1))}
                className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center hover:bg-muted/70"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            
            {/* 요일 헤더 */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {["일", "월", "화", "수", "목", "금", "토"].map((d, i) => (
                <div key={d} className={cn(
                  "text-center text-sm font-medium py-2",
                  i === 0 && "text-red-500",
                  i === 6 && "text-blue-500"
                )}>
                  {d}
                </div>
              ))}
            </div>
            
            {/* 달력 날짜 */}
            <div className="grid grid-cols-7 gap-1 mb-4">
              {/* 첫 주 빈 칸 */}
              {Array.from({ length: new Date(skyPaymentCalMonth.getFullYear(), skyPaymentCalMonth.getMonth(), 1).getDay() }, (_, i) => (
                <div key={`empty-${i}`} className="aspect-square" />
              ))}
              {Array.from({ length: new Date(skyPaymentCalMonth.getFullYear(), skyPaymentCalMonth.getMonth() + 1, 0).getDate() }, (_, day) => {
                const date = new Date(skyPaymentCalMonth.getFullYear(), skyPaymentCalMonth.getMonth(), day + 1)
                const dayOfWeek = date.getDay()
                const isToday = today.toDateString() === date.toDateString()
                const isPast = date < new Date(today.getFullYear(), today.getMonth(), today.getDate())
                
                return (
                  <button
                    key={day}
                    disabled={isPast}
                    onClick={() => {
                      const formatted = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`
                      setSkyPaymentDate(formatted)
                      setShowSkyPaymentCalendar(false)
                    }}
                    className={cn(
                      "aspect-square flex items-center justify-center rounded-xl text-base font-medium transition-colors",
                      isToday && "bg-primary text-primary-foreground",
                      !isToday && !isPast && "hover:bg-muted",
                      !isToday && dayOfWeek === 0 && !isPast && "text-red-500",
                      !isToday && dayOfWeek === 6 && !isPast && "text-blue-500",
                      isPast && "text-muted-foreground/30"
                    )}
                  >
                    {day + 1}
                  </button>
                )
              })}
            </div>
            
            <Button
              variant="outline"
              className="w-full h-12 rounded-xl bg-transparent"
              onClick={() => setShowSkyPaymentCalendar(false)}
            >
              취소
            </Button>
          </div>
        </CenterModal>
      )}

      {/* 주소 입력 모달 */}
      <BottomSheet 
        open={showAddressModal} 
        onClose={() => setShowAddressModal(false)} 
        title="주소" 
        height="full"
        onBack={() => {
          setShowAddressModal(false)
          // 스카이는 스카이 결제로, 사다리는 사다리 결제로 돌아가기
          if (selectedEquipmentType === "스카이") {
            setTimeout(() => setShowPaymentModal(true), 300)
          } else {
            setTimeout(() => setShowLadderPaymentModal(true), 300)
          }
        }}
      >
        <div className="p-5 pb-20 flex flex-col h-full">
          <p className="text-sm text-muted-foreground mb-4">작업 현장 주소를 입력해주세요</p>
          
          <div className="space-y-4 flex-1">
            <div>
              <label className="text-sm font-medium mb-2 block">주소 검색</label>
              <div className="relative">
                <Input
                  placeholder="도로명, 건물명, 지번 검색"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  className="h-14 rounded-xl pr-12"
                />
                <button className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-primary text-primary-foreground">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </button>
              </div>
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">상세 주소</label>
              <Input
                placeholder="동, 호수, 층 등 상세 주소"
                value={addressDetail}
                onChange={(e) => setAddressDetail(e.target.value)}
                className="h-14 rounded-xl"
              />
            </div>
            
            {/* 최근 주소 */}
            <div className="mt-6">
              <p className="text-sm font-medium mb-3">최근 사용한 주소</p>
              <div className="space-y-2">
                {["서울시 강남구 테헤란로 123", "경기도 성남시 분당구 판교역로 456", "서울시 송파구 올림픽로 789"].map((addr) => (
                  <button
                    key={addr}
                    onClick={() => setAddressInput(addr)}
                    className="w-full p-3 rounded-xl bg-muted hover:bg-muted/70 text-left text-sm transition-colors"
                  >
                    {addr}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          <div className="mt-auto pt-4">
            <Button 
              className="w-full h-14 rounded-xl font-semibold"
              onClick={handleAddressConfirm}
              disabled={!addressInput}
            >
              확인
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* 작업내용 입력 모달 */}
      <CenterModal 
        open={showWorkContentModal} 
        onClose={() => setShowWorkContentModal(false)}
      >
        <div className="p-5">
          <h3 className="text-lg font-bold mb-4">작업내용</h3>
          
          <Textarea
            autoFocus
            placeholder="작업 내용을 자세히 입력해주세요"
            value={workContentInput}
            onChange={(e) => setWorkContentInput(e.target.value)}
            className="min-h-[140px] rounded-2xl mb-6 border-border"
          />
          
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-xl font-semibold bg-transparent"
              onClick={() => setShowWorkContentModal(false)}
            >
              취소
            </Button>
            <Button 
              className="flex-1 h-12 rounded-xl font-semibold "
              onClick={handleWorkContentConfirm}
            >
              확인
            </Button>
          </div>
        </div>
      </CenterModal>

      {showDesignatedModal && (
        <div className="fixed inset-0 z-50 bg-background animate-slide-up">
          <header className="flex items-center gap-3 px-4 py-3 border-b border-border/50">
            <button
              onClick={() => setShowDesignatedModal(false)}
              className="w-10 h-10 flex items-center justify-center -ml-2 rounded-full hover:bg-muted transition-colors"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="text-lg font-bold">지정 배차</h1>
          </header>

          <div className="flex border-b border-border/50">
            <button
              className={cn(
                "flex-1 py-3.5 text-center font-semibold transition-colors relative",
                designatedTab === "recent" ? "text-primary" : "text-muted-foreground",
              )}
              onClick={() => setDesignatedTab("recent")}
            >
              최근 수주자
              {designatedTab === "recent" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
            </button>
            <button
              className={cn(
                "flex-1 py-3.5 text-center font-semibold transition-colors relative",
                designatedTab === "practice" ? "text-primary" : "text-muted-foreground",
              )}
              onClick={() => setDesignatedTab("practice")}
            >
              연습용모임
              {designatedTab === "practice" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
            </button>
          </div>

          <div className="p-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="검색"
                className="pl-11 h-12 rounded-2xl bg-muted border-0 focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center text-muted-foreground py-20">
            <div className="text-center">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
                <Search className="w-8 h-8 text-muted-foreground/50" />
              </div>
              <p>검색 결과가 없습니다</p>
            </div>
          </div>
        </div>
      )}

      {/* 사다리 현장 작업소요 모달 */}
      <BottomSheet 
        open={showLadderWorkDurationModal} 
        onClose={() => setShowLadderWorkDurationModal(false)} 
        title="작업소요"
        onBack={() => {
          setShowLadderWorkDurationModal(false)
          setTimeout(() => setShowTimeModal(true), 300)
        }}
      >
        <div className="p-5 pb-20">
          {/* 일 선택 */}
          <div className="mb-6">
            <p className="text-sm font-semibold mb-3">일</p>
            <div className="flex flex-wrap gap-2">
              {["1일", "2일", "3일"].map((day) => (
                <button
                  key={day}
                  onClick={() => handleLadderWorkDurationSelect(day)}
                  className={cn(
                    "px-5 py-3 rounded-xl border-2 font-medium transition-colors",
                    ladderWorkDuration === day
                      ? "bg-primary/20 border-primary"
                      : "bg-background border-border hover:border-primary/50"
                  )}
                >
                  {day}
                </button>
              ))}
              <button
                onClick={() => setShowDaysExpandModal(true)}
                className="px-5 py-3 rounded-xl border-2 border-dashed border-border hover:border-primary/50 font-medium"
              >
                ...
              </button>
            </div>
          </div>

          {/* 반나절 선택 */}
          <div className="mb-6">
            <p className="text-sm font-semibold mb-3">반나절</p>
            <div className="flex gap-2">
              {["오전", "오후"].map((half) => (
                <button
                  key={half}
                  onClick={() => handleLadderWorkDurationSelect(`반나절 ${half}`)}
                  className={cn(
                    "flex-1 py-3 rounded-xl border-2 font-medium transition-colors",
                    ladderWorkDuration === `반나절 ${half}`
                      ? "bg-primary/20 border-primary"
                      : "bg-background border-border hover:border-primary/50"
                  )}
                >
                  {half}
                </button>
              ))}
            </div>
          </div>

          {/* 시간 선택 */}
          <div>
            <p className="text-sm font-semibold mb-3">시간</p>
            <div className="flex flex-wrap gap-2">
              {["1시간", "2시간", "3시간", "4시간", "5시간"].map((hour) => (
                <button
                  key={hour}
                  onClick={() => handleLadderWorkDurationSelect(hour)}
                  className={cn(
                    "px-4 py-3 rounded-xl border-2 font-medium transition-colors",
                    ladderWorkDuration === hour
                      ? "bg-primary/20 border-primary"
                      : "bg-background border-border hover:border-primary/50"
                  )}
                >
                  {hour}
                </button>
              ))}
              <button
                onClick={() => setShowLadderHoursExpandModal(true)}
                className="px-4 py-3 rounded-xl border-2 border-dashed border-border hover:border-primary/50 font-medium"
              >
                ...
              </button>
            </div>
          </div>
          
          {/* 완료 버튼 */}
          <div className="mt-6">
            <Button 
              className="w-full h-12 rounded-xl text-base font-semibold"
              onClick={handleLadderWorkDurationConfirm}
              disabled={!ladderWorkDuration}
            >
              완료
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* 일수 선택 확장 모달 */}
      <CenterModal 
        open={showDaysExpandModal} 
        onClose={() => setShowDaysExpandModal(false)}
        onBack={() => setShowDaysExpandModal(false)}
      >
        <div className="p-5">
          <h3 className="text-lg font-bold mb-2 text-center">일수 선택</h3>
          <p className="text-sm text-muted-foreground mb-4 text-center">일수를 선택하세요</p>
          <div className="grid grid-cols-4 gap-2 mb-4">
            {Array.from({ length: 25 }, (_, i) => `${i + 1}일`).map((day) => (
              <button
                key={day}
                onClick={() => handleLadderWorkDurationSelect(day)}
                className={cn(
                  "py-3 rounded-xl border-2 text-sm font-medium transition-colors",
                  ladderWorkDuration === day
                    ? "bg-primary/20 border-primary"
                    : "bg-background border-border hover:border-primary/50"
                )}
              >
                {day}
              </button>
            ))}
          </div>
        </div>
      </CenterModal>

      {/* 사다리 현장 시간 확장 모달 (6~12시간) */}
      <CenterModal 
        open={showLadderHoursExpandModal} 
        onClose={() => setShowLadderHoursExpandModal(false)}
        onBack={() => setShowLadderHoursExpandModal(false)}
      >
        <div className="p-5">
          <h3 className="text-lg font-bold mb-2 text-center">시간 선택</h3>
          <p className="text-sm text-muted-foreground mb-4 text-center">시간을 선택하세요</p>
          <div className="grid grid-cols-4 gap-2">
            {["6시간", "7시간", "8시간", "9시간", "10시간", "11시간", "12시간"].map((hour) => (
              <button
                key={hour}
                onClick={() => {
                  handleLadderWorkDurationSelect(hour)
                  setShowLadderHoursExpandModal(false)
                }}
                className={cn(
                  "py-3 rounded-xl border-2 text-sm font-medium transition-colors",
                  ladderWorkDuration === hour
                    ? "bg-primary/20 border-primary"
                    : "bg-background border-border hover:border-primary/50"
                )}
              >
                {hour}
              </button>
            ))}
          </div>
        </div>
      </CenterModal>

      {/* 사다리 톤수 선택 모달 */}
      <BottomSheet 
        open={showLadderTonnageModal} 
        onClose={() => setShowLadderTonnageModal(false)} 
        title="톤수"
        onBack={() => {
          setShowLadderTonnageModal(false)
          setTimeout(() => setShowTimeModal(true), 300)
        }}
      >
        <div className="p-5 pb-44">
          <p className="text-sm text-muted-foreground mb-4">톤수를 선택하세요</p>
          <div className="grid grid-cols-4 gap-2 mb-8">
            {ladderMovingTonnageOptions.map((tonnage) => (
              <button
                key={tonnage}
                onClick={() => handleLadderTonnageSelect(tonnage)}
                className={cn(
                  "py-3 px-2 rounded-xl border-2 text-sm font-medium transition-colors",
                  ladderMovingTonnage === tonnage
                    ? "bg-primary/20 border-primary"
                    : "bg-background border-border hover:border-primary/50"
                )}
              >
                {tonnage}
              </button>
            ))}
          </div>
          
          {/* 작업내용 선택 */}
          <p className="text-sm text-muted-foreground mb-4">작업내용</p>
          <div className="grid grid-cols-3 gap-2">
            {(["상차", "하차", "상·하차"] as const).map((workType) => (
              <button
                key={workType}
                onClick={() => setLadderMovingWorkType(workType)}
                className={cn(
                  "py-3 px-4 rounded-xl border-2 text-sm font-medium transition-colors",
                  ladderMovingWorkType === workType
                    ? "bg-primary/20 border-primary"
                    : "bg-background border-border hover:border-primary/50"
                )}
              >
                {workType}
              </button>
            ))}
          </div>
          {ladderMovingWorkType === "상·하차" && (
            <p className="text-xs text-primary mt-2">상·하차 선택 시 금액이 2배 적용됩니다</p>
          )}
        </div>
        
        {/* 하단 확인 버튼 */}
        <div className="fixed bottom-0 left-0 right-0 p-4 pb-24 bg-background border-t border-border">
          <Button
            className="w-full h-14 rounded-xl text-lg font-bold"
            disabled={!ladderMovingTonnage}
            onClick={handleLadderTonnageConfirm}
          >
            확인
          </Button>
        </div>
      </BottomSheet>

      {/* 사다리 금액 수정 모달 */}
      <BottomSheet 
        open={showLadderAmountModal} 
        onClose={() => setShowLadderAmountModal(false)} 
        title="금액"
        onBack={() => {
          setShowLadderAmountModal(false)
          // 이삿짐은 톤수로, 현장은 작업소요로 돌아가기
          if (selectedLadderType === "현장") {
            setTimeout(() => setShowLadderWorkDurationModal(true), 300)
          } else {
            setTimeout(() => setShowLadderTonnageModal(true), 300)
          }
        }}
      >
        <div className="p-5 pb-20">
          <div className="flex items-center gap-4 mb-2">
            <div className="flex-1 bg-muted rounded-xl p-4 text-center">
              <span className="text-3xl font-bold">{ladderAmount || "0"}</span>
              <span className="text-xl font-semibold ml-1">만원</span>
            </div>
<span className="text-sm text-muted-foreground whitespace-nowrap">
{Number(ladderAmount).toLocaleString()}만원
</span>
          </div>
          
          {/* 가격 산출 내역 (관리자만 표시) */}
          {isAdmin && ladderPriceBreakdown ? (
          <div className="bg-muted/50 rounded-xl p-3 mb-4 text-xs space-y-1">
            <p className="font-semibold text-sm text-foreground mb-2">산출 내역</p>
            {ladderPriceBreakdown.type === "onSite" ? (
            <>
            <div className="flex justify-between">
              <span className="text-muted-foreground">사다리/현장 {ladderPriceBreakdown.floor}</span>
              <span className="font-medium">{ladderPriceBreakdown.durationLabel}</span>
            </div>
            {(() => {
              const dl = ladderPriceBreakdown.durationLabel || ""
              const dayMatch = dl.match(/^(\d+)일$/)
              const hourMatch = dl.match(/^(\d+)시간$/)
              const isHalfDay = dl.includes("반나절") || dl === "오전" || dl === "오후"
              const hours = hourMatch ? parseInt(hourMatch[1], 10) : 0
              
              if (dayMatch) {
                // 일 단위: 하루(8시간) x 일수
                const days = parseInt(dayMatch[1], 10)
                return (
                  <div className="flex justify-between text-muted-foreground">
                    <span>하루(8시간) x {days}일</span>
                    <span>{ladderPriceBreakdown.hour8Price} x {days} = {(ladderPriceBreakdown.hour8Price ?? 0) * days}만원</span>
                  </div>
                )
              }
              if (isHalfDay) {
                return (
                  <div className="flex justify-between text-muted-foreground">
                    <span>반나절(4시간) 패키지</span>
                    <span>{ladderPriceBreakdown.hour4Price}만원</span>
                  </div>
                )
              }
              if (hours >= 1 && hours <= 3) {
                return (
                  <>
                  <div className="flex justify-between text-muted-foreground">
                    <span>기본 1시간</span>
                    <span>{ladderPriceBreakdown.hour1Price}만원</span>
                  </div>
                  {hours > 1 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>추가 {hours - 1}시간 (시간당 {ladderPriceBreakdown.extraHourPrice}만원)</span>
                    <span>+{(hours - 1) * (ladderPriceBreakdown.extraHourPrice ?? 0)}만원</span>
                  </div>
                  )}
                  </>
                )
              }
              if (hours === 4) {
                return (
                  <div className="flex justify-between text-muted-foreground">
                    <span>반나절(4시간) 패키지</span>
                    <span>{ladderPriceBreakdown.hour4Price}만원</span>
                  </div>
                )
              }
              if (hours >= 5 && hours <= 7) {
                return (
                  <>
                  <div className="flex justify-between text-muted-foreground">
                    <span>반나절(4시간) 패키지</span>
                    <span>{ladderPriceBreakdown.hour4Price}만원</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>추가 {hours - 4}시간 (시간당 {ladderPriceBreakdown.extraHourPrice}만원)</span>
                    <span>+{(hours - 4) * (ladderPriceBreakdown.extraHourPrice ?? 0)}만원</span>
                  </div>
                  </>
                )
              }
              if (hours === 8) {
                return (
                  <div className="flex justify-between text-muted-foreground">
                    <span>하루(8시간) 패키지</span>
                    <span>{ladderPriceBreakdown.hour8Price}만원</span>
                  </div>
                )
              }
              if (hours > 8) {
                return (
                  <>
                  <div className="flex justify-between text-muted-foreground">
                    <span>하루(8시간) 패키지</span>
                    <span>{ladderPriceBreakdown.hour8Price}만원</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>추가 {hours - 8}시간 (시간당 {ladderPriceBreakdown.extraHourPrice}만원)</span>
                    <span>+{(hours - 8) * (ladderPriceBreakdown.extraHourPrice ?? 0)}만원</span>
                  </div>
                  </>
                )
              }
              return null
            })()}
            </>
            ) : (
            <>
            <div className="flex justify-between">
              <span className="text-muted-foreground">사다리/이삿짐 {ladderPriceBreakdown.floor}</span>
              <span className="font-medium">{ladderPriceBreakdown.tonnage}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>기본 운반비 ({ladderPriceBreakdown.durationLabel})</span>
              <span>{ladderPriceBreakdown.basePrice}만원</span>
            </div>
            </>
            )}
            <div className="border-t border-border my-1.5" />
            <div className="flex justify-between font-semibold text-sm text-foreground">
              <span>합계</span>
              <span>{ladderPriceBreakdown.totalPrice}만원</span>
            </div>
          </div>
          ) : !isAdmin && ladderPriceBreakdown ? (
          <div className="mb-4" />
          ) : (
          <p className="text-xs text-muted-foreground mb-4 text-center">
            층수/톤수/작업소요 선택 후 자동 계산됩니다
          </p>
          )}

          {/* 숫자 키패드 */}
          <div className="grid grid-cols-4 gap-2">
            {["1", "2", "3", "⌫", "4", "5", "6", "↵", "7", "8", "9", ".", "!@#", "0", "—", ","].map((key, i) => (
              <button
                key={i}
                onClick={() => {
                  if (key === "⌫") {
                    setLadderAmount((prev) => prev.slice(0, -1))
                  } else if (key === "↵" || key === "," || key === "—" || key === "!@#") {
                    // 특수 키 - 무시
                  } else if (key === ".") {
                    if (!ladderAmount.includes(".")) {
                      setLadderAmount((prev) => prev + key)
                    }
                  } else {
                    setLadderAmount((prev) => prev + key)
                  }
                }}
                className={cn(
                  "h-14 rounded-xl text-lg font-semibold transition-all",
                  key === "⌫" || key === "↵" ? "bg-muted/70" : "bg-muted hover:bg-muted/70"
                )}
              >
                {key}
              </button>
            ))}
          </div>

          <Button 
            className="w-full h-12 mt-6 rounded-xl text-base font-semibold"
            onClick={handleLadderAmountConfirm}
            disabled={!ladderAmount}
          >
            확인
          </Button>
        </div>
      </BottomSheet>

      {/* 사다리 결제 모달 */}
      <BottomSheet 
        open={showLadderPaymentModal} 
        onClose={() => setShowLadderPaymentModal(false)} 
        title="결제"
        onBack={() => {
          setShowLadderPaymentModal(false)
          setTimeout(() => setShowLadderAmountModal(true), 300)
        }}
      >
        <div className="p-5 pb-20">
          {/* 수수료 토글 */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setLadderFeeEnabled(!ladderFeeEnabled)}
                className={cn(
                  "w-12 h-6 rounded-full transition-colors relative",
                  ladderFeeEnabled ? "bg-primary" : "bg-muted"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-4 h-4 bg-white rounded-full transition-transform",
                  ladderFeeEnabled ? "right-1" : "left-1"
                )} />
              </button>
              <span className="text-sm font-medium">수수료</span>
            </div>
            <span className="text-primary font-semibold">{ladderFeeEnabled ? formatWonToMan(ladderCalculatedFee) : "0만원"}</span>
          </div>
          
          {/* 수수료 산출 내역 (관리자만 표시) */}
          {isAdmin && ladderFeeEnabled && ladderAmount && (() => {
            const priceVal = Number(ladderAmount)
            const priceInWon = priceVal * 10000
            const workType = selectedLadderType === "이삿짐" ? "moving" : "onSite"
            const feeResult = PriceService.calculateLadderFee(priceInWon, workType as "moving" | "onSite")
            const typeLabel = workType === "moving" ? "이삿짐" : "현장"
            return (
              <div className="bg-muted/50 rounded-xl p-3 mb-6 text-xs space-y-1.5">
                <p className="font-semibold text-sm text-foreground mb-2">수수료 산출 내역</p>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">기본 수수료 (금액의 10%)</span>
                  <span className="font-medium">{feeResult.baseFee.toLocaleString()}원</span>
                </div>
                {feeResult.typeFee > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{typeLabel} 유형 추가</span>
                  <span className="font-medium">+{feeResult.typeFee.toLocaleString()}원</span>
                </div>
                )}
                <div className="border-t border-border my-1.5" />
                <div className="flex justify-between font-semibold text-sm">
                  <span>합계</span>
                  <span>{feeResult.totalFee.toLocaleString()}원</span>
                </div>
              </div>
            )
          })()}

          {/* 모임방 발주 수수료 정보 (사다리) */}
          {selectedOrderTarget === "모임방" && selectedMoim && (
            <div className="bg-blue-50 rounded-xl p-3 mb-6 text-xs space-y-2">
              <p className="font-semibold text-sm text-foreground mb-1">[{selectedMoim}] 모임방 수수료</p>
              <div className="flex justify-between">
                <span className="text-muted-foreground">모임방 수수료</span>
                <span className="font-semibold text-primary">
                  {groupFeeIsZero ? "없음 (0원)" : `${groupFeeAmount.toLocaleString()}원`}
                </span>
              </div>
              <div className="border-t border-blue-200 my-1.5" />
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={expandToPublicChecked}
                  onChange={(e) => setExpandToPublicChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-primary"
                />
                <div>
                  <span className="text-sm font-medium">매칭 실패 시 전체발주로 전환</span>
                  {expandToPublicChecked && (
                    <div className="mt-1 text-muted-foreground">
                      전체발주 수수료: <span className="font-semibold text-orange-600">{publicFallbackFee.toLocaleString()}원</span>
                    </div>
                  )}
                </div>
              </label>
            </div>
          )}

          {/* 결제방식 */}
          <div className="mb-6">
            <p className="text-sm font-medium mb-3">결제방식</p>
            <div className="grid grid-cols-4 gap-2">
              {["싸인", "직수", "현수", "카드"].map((method) => (
                <button
                  key={method}
                  onClick={() => {
                    setLadderPaymentMethod(method)
                    // 카드 선택 시 결제일자 초기화
                    if (method === "카드") {
                      setLadderPaymentDate("")
                    }
                  }}
                  className={cn(
                    "py-3 rounded-xl border-2 font-medium transition-colors",
                    ladderPaymentMethod === method
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border"
                  )}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          {/* 결제일자 - 카드가 아닌 경우에만 표시 */}
          {ladderPaymentMethod && ladderPaymentMethod !== "카드" && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium">결제일자</p>
                {ladderPaymentDate && !["당일", "7일이내", "15일이내", "1개월이내", "2개월이내", "직접입력"].includes(ladderPaymentDate) && (
                  <span className="text-sm text-primary font-medium">{ladderPaymentDate}</span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {["당일", "7일이내", "15일이내", "1개월이내", "2개월이내", "직접입력"].map((date) => (
                  <button
                    key={date}
                    onClick={() => {
                      if (date === "직접입력") {
                        setShowLadderPaymentCalendar(true)
                      } else {
                        setLadderPaymentDate(date)
                      }
                    }}
                    className={cn(
                      "py-3 rounded-xl border-2 text-sm font-medium transition-colors",
                      ladderPaymentDate === date || (date === "직접입력" && ladderPaymentDate && !["당일", "7일이내", "15일이내", "1개월이내", "2개월이내"].includes(ladderPaymentDate))
                        ? "bg-primary/20 border-primary"
                        : "bg-background border-border"
                    )}
                  >
                    {date}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Button
            className="w-full h-12 rounded-xl text-base font-semibold"
            onClick={handleLadderPaymentConfirm}
            disabled={!isPaymentConfirmEnabled()}
          >
            확인
          </Button>
        </div>
      </BottomSheet>

      {/* 사다리 결제일자 달력 모달 */}
      {showLadderPaymentCalendar && (
        <CenterModal
          open={showLadderPaymentCalendar}
          onClose={() => setShowLadderPaymentCalendar(false)}
        >
          <div className="p-5">
            <h3 className="text-lg font-bold mb-4 text-center">결제일자 선택</h3>
            
            {/* 달력 네비게이션 */}
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={() => setLadderPaymentCalMonth(new Date(ladderPaymentCalMonth.getFullYear(), ladderPaymentCalMonth.getMonth() - 1))}
                className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center hover:bg-muted/70"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-lg font-bold">
                {ladderPaymentCalMonth.getFullYear()}년 {ladderPaymentCalMonth.getMonth() + 1}월
              </span>
              <button
                onClick={() => setLadderPaymentCalMonth(new Date(ladderPaymentCalMonth.getFullYear(), ladderPaymentCalMonth.getMonth() + 1))}
                className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center hover:bg-muted/70"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            
            {/* 요일 헤더 */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {["일", "월", "화", "수", "목", "금", "토"].map((d, i) => (
                <div key={d} className={cn(
                  "text-center text-sm font-medium py-2",
                  i === 0 && "text-red-500",
                  i === 6 && "text-blue-500"
                )}>
                  {d}
                </div>
              ))}
            </div>
            
            {/* 달력 날짜 */}
            <div className="grid grid-cols-7 gap-1 mb-4">
              {/* 첫 주 빈 칸 */}
              {Array.from({ length: new Date(ladderPaymentCalMonth.getFullYear(), ladderPaymentCalMonth.getMonth(), 1).getDay() }, (_, i) => (
                <div key={`empty-${i}`} className="aspect-square" />
              ))}
              {Array.from({ length: new Date(ladderPaymentCalMonth.getFullYear(), ladderPaymentCalMonth.getMonth() + 1, 0).getDate() }, (_, day) => {
                const date = new Date(ladderPaymentCalMonth.getFullYear(), ladderPaymentCalMonth.getMonth(), day + 1)
                const dayOfWeek = date.getDay()
                const isToday = today.toDateString() === date.toDateString()
                const isPast = date < new Date(today.getFullYear(), today.getMonth(), today.getDate())
                
                return (
                  <button
                    key={day}
                    disabled={isPast}
                    onClick={() => {
                      const formatted = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`
                      setLadderPaymentDate(formatted)
                      setShowLadderPaymentCalendar(false)
                    }}
                    className={cn(
                      "aspect-square flex items-center justify-center rounded-xl text-base font-medium transition-colors",
                      isToday && "bg-primary text-primary-foreground",
                      !isToday && !isPast && "hover:bg-muted",
                      !isToday && dayOfWeek === 0 && !isPast && "text-red-500",
                      !isToday && dayOfWeek === 6 && !isPast && "text-blue-500",
                      isPast && "text-muted-foreground/30"
                    )}
                  >
                    {day + 1}
                  </button>
                )
              })}
            </div>
            
            <Button
              variant="outline"
              className="w-full h-12 rounded-xl bg-transparent"
              onClick={() => setShowLadderPaymentCalendar(false)}
            >
              취소
            </Button>
          </div>
        </CenterModal>
      )}

      {/* 사다리 연락처 입력 모달 */}
      <CenterModal 
        open={showLadderContactModal} 
        onClose={() => setShowLadderContactModal(false)}
        onBack={() => {
          setShowLadderContactModal(false)
          setTimeout(() => setShowAddressModal(true), 300)
        }}
      >
        <div className="p-5">
          <h3 className="text-lg font-bold mb-4">현장담당연락처</h3>
          <Input
            autoFocus
            type="tel"
            inputMode="numeric"
            placeholder="연락처를 입력하세요 (예: 010-1234-5678)"
            value={ladderContact}
            onChange={(e) => {
              // 숫자와 하이픈만 허용
              const value = e.target.value.replace(/[^0-9-]/g, "")
              setLadderContact(value)
            }}
            className="h-12 rounded-xl mb-4"
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-xl bg-transparent"
              onClick={() => setShowLadderContactModal(false)}
            >
              취소
            </Button>
            <Button
              className="flex-1 h-12 rounded-xl"
              onClick={handleLadderContactConfirm}
            >
              확인
            </Button>
          </div>
        </div>
      </CenterModal>

      {/* 스카이/크레인 현장담당 연락처 모달 */}
      <CenterModal 
        open={showSkyContactModal} 
        onClose={() => setShowSkyContactModal(false)}
        onBack={() => {
          setShowSkyContactModal(false)
          setTimeout(() => setShowAddressModal(true), 300)
        }}
      >
        <div className="p-5">
          <h3 className="text-lg font-bold mb-4">현장담당연락처</h3>
          <Input
            autoFocus
            type="tel"
            inputMode="numeric"
            placeholder="연락처를 입력하세요 (예: 010-1234-5678)"
            value={skyContact}
            onChange={(e) => {
              // 숫자와 하이픈만 허용
              const value = e.target.value.replace(/[^0-9-]/g, "")
              setSkyContact(value)
            }}
            className="h-12 rounded-xl mb-4"
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-xl bg-transparent"
              onClick={() => setShowSkyContactModal(false)}
            >
              취소
            </Button>
            <Button
              className="flex-1 h-12 rounded-xl"
              onClick={() => {
                // 연락처 저장
                setFormData((prev) => ({ ...prev, sitePhone: skyContact }))
                setShowSkyContactModal(false)
                // 작업내용 모달로 이동
                setTimeout(() => setShowWorkContentModal(true), 300)
              }}
            >
              확인
            </Button>
          </div>
        </div>
      </CenterModal>

{/* 사다리 현장 작업내용 모달 */}
  <CenterModal
    open={showLadderWorkContentModal}
    onClose={() => setShowLadderWorkContentModal(false)}
  >
    <div className="p-5">
      <h3 className="text-lg font-bold mb-4">작업내용</h3>
      
      <Textarea
            autoFocus
            placeholder="작업 내용을 자세히 입력해주세요"
            value={ladderWorkContent}
            onChange={(e) => setLadderWorkContent(e.target.value)}
            className="min-h-[140px] rounded-2xl mb-6 border-border"
          />
          
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-xl font-semibold bg-transparent"
              onClick={() => setShowLadderWorkContentModal(false)}
            >
              취소
            </Button>
            <Button 
              className="flex-1 h-12 rounded-xl font-semibold "
              onClick={handleLadderWorkContentConfirm}
            >
              확인
            </Button>
          </div>
        </div>
      </CenterModal>

      {/* 사다리 전달 및 특이사항 모달 */}
      <CenterModal 
        open={showLadderNotesModal} 
        onClose={() => setShowLadderNotesModal(false)}
      >
        <div className="p-5">
          <h3 className="text-lg font-bold mb-4">전달사항</h3>
          
          <Textarea
            autoFocus
            placeholder="전달사항을 자세히 입력해주세요"
            value={ladderNotes}
            onChange={(e) => setLadderNotes(e.target.value)}
            className="min-h-[140px] rounded-2xl mb-4 border-border"
          />
          
          <div className="flex flex-wrap gap-2 mb-6">
            {["열심히 도와주실분", "친절하신분", "영업금지", "시간예민X", "이삿짐 운반", "가구 운송"].map((tag) => (
              <button
                key={tag}
                onClick={() => {
                  const isCurrentlySelected = ladderNoteTags.includes(tag)
                  setLadderNoteTags((prev) =>
                    prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                  )
                  // 태그를 입력창에 추가/제거
                  if (!isCurrentlySelected) {
                    setLadderNotes((prev) => prev ? `${prev} #${tag}` : `#${tag}`)
                  } else {
                    setLadderNotes((prev) => (prev || "").replace(` #${tag}`, "").replace(`#${tag}`, "").trim())
                  }
                }}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-medium transition-colors",
                  ladderNoteTags.includes(tag)
                    ? "bg-primary text-primary-foreground"
                    : "bg-background border border-border"
                )}
              >
                {tag}
              </button>
            ))}
          </div>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-xl font-semibold bg-transparent"
              onClick={() => setShowLadderNotesModal(false)}
            >
              취소
            </Button>
            <Button
              className="flex-1 h-12 rounded-xl font-semibold "
              onClick={handleLadderNotesConfirm}
            >
              확인
            </Button>
          </div>
        </div>
      </CenterModal>

      {/* 지정발주 모달 */}
      <BottomSheet
        open={showDesignatedOrderModal}
        onClose={() => {
          setShowDesignatedOrderModal(false)
          setDesignatedListCount(20)
        }}
        height="full"
      >
        <div className="flex flex-col h-full">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <button
              onClick={() => {
                setShowDesignatedOrderModal(false)
                setDesignatedListCount(20)
                // 이전 모달로 돌아가기
                if (selectedEquipmentType === "사다리") {
                  setTimeout(() => setShowLadderNotesModal(true), 300)
                } else {
                  setTimeout(() => setShowTagModal(true), 300)
                }
              }}
              className="p-1"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h2 className="text-lg font-bold">지정발주</h2>
            <button onClick={() => {
              setShowDesignatedOrderModal(false)
              setDesignatedListCount(20)
            }} className="p-1">
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* 검색 */}
          <div className="p-4 border-b border-border">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="이름 또는 전화번호로 검색"
                value={designatedSearchQuery}
                onChange={(e) => {
                  setDesignatedSearchQuery(e.target.value)
                  setDesignatedListCount(20) // 검색 시 목록 초기화
                }}
                className="pl-10 h-12 rounded-xl"
              />
            </div>
          </div>

          {/* 수주자 목록 */}
          <div 
            className="flex-1 min-h-0 overflow-y-auto px-4 pb-32"
            onScroll={(e) => {
              const target = e.target as HTMLDivElement
              // 스크롤이 하단에 도달하면 20개 더 불러오기
              if (target.scrollHeight - target.scrollTop <= target.clientHeight + 100) {
                setDesignatedListCount(prev => prev + 20)
              }
            }}
          >
            {(() => {
              // 최근 수주자 목록 (50명으로 확장)
              const allContractors = [
                { id: "c1", name: "박기성", phone: "010-1234-5678", lastDate: "2026-02-03", workInfo: "스카이 3.5톤 30M · 서울 강남구" },
                { id: "c2", name: "김대호", phone: "010-1234-5677", lastDate: "2026-02-01", workInfo: "스카이 5톤 45M · 서울 송파구" },
                { id: "c3", name: "김민혁", phone: "010-2345-6791", lastDate: "2026-01-28", workInfo: "사다리 15층 · 경기 성남시" },
                { id: "c4", name: "김범수", phone: "010-3456-7875", lastDate: "2026-01-25", workInfo: "스카이 18톤 60M · 인천 부평구" },
                { id: "c5", name: "강정남", phone: "010-4567-8965", lastDate: "2026-01-20", workInfo: "사다리 8층 · 서울 마포구" },
                { id: "c6", name: "계혁진", phone: "010-5678-9080", lastDate: "2026-01-15", workInfo: "스카이 2.5톤 24M · 서울 영등포구" },
                { id: "c7", name: "권윤호", phone: "010-6789-0180", lastDate: "2026-01-10", workInfo: "스카이 1톤 18M · 경기 고양시" },
                { id: "c8", name: "김경준", phone: "010-7890-1277", lastDate: "2026-01-05", workInfo: "사다리 12층 · 서울 강서구" },
                { id: "c9", name: "김성구", phone: "010-8901-2386", lastDate: "2025-12-28", workInfo: "스카이 5톤 50M · 경기 수원시" },
                { id: "c10", name: "김용혁", phone: "010-9012-3475", lastDate: "2025-12-20", workInfo: "사다리 20층 · 서울 서초구" },
                { id: "c11", name: "김우진", phone: "010-1111-2222", lastDate: "2025-12-18", workInfo: "스카이 3.5톤 32M · 경기 안양시" },
                { id: "c12", name: "이상호", phone: "010-2222-3333", lastDate: "2025-12-15", workInfo: "사다리 10층 · 서울 관악구" },
                { id: "c13", name: "박준영", phone: "010-3333-4444", lastDate: "2025-12-12", workInfo: "스카이 5톤 40M · 인천 남동구" },
                { id: "c14", name: "최민수", phone: "010-4444-5555", lastDate: "2025-12-10", workInfo: "사다리 6층 · 경기 부천시" },
                { id: "c15", name: "정태현", phone: "010-5555-6666", lastDate: "2025-12-08", workInfo: "스카이 18톤 65M · 서울 강동구" },
                { id: "c16", name: "한승우", phone: "010-6666-7777", lastDate: "2025-12-05", workInfo: "사다리 14층 · 경기 의정부시" },
                { id: "c17", name: "윤재호", phone: "010-7777-8888", lastDate: "2025-12-03", workInfo: "스카이 2.5톤 22M · 서울 노원구" },
                { id: "c18", name: "임동현", phone: "010-8888-9999", lastDate: "2025-12-01", workInfo: "사다리 18층 · 경기 광명시" },
                { id: "c19", name: "송민규", phone: "010-9999-0000", lastDate: "2025-11-28", workInfo: "스카이 5톤 54M · 서울 중랑구" },
                { id: "c20", name: "오승현", phone: "010-1212-3434", lastDate: "2025-11-25", workInfo: "사다리 9층 · 인천 계양구" },
                { id: "c21", name: "신동욱", phone: "010-2323-4545", lastDate: "2025-11-22", workInfo: "스카이 1톤 20M · 경기 파주시" },
                { id: "c22", name: "황준혁", phone: "010-3434-5656", lastDate: "2025-11-20", workInfo: "사다리 22층 · 서울 동대문구" },
                { id: "c23", name: "조현우", phone: "010-4545-6767", lastDate: "2025-11-18", workInfo: "스카이 3.5톤 28M · 경기 김포시" },
                { id: "c24", name: "배성민", phone: "010-5656-7878", lastDate: "2025-11-15", workInfo: "사다리 7층 · 서울 성북구" },
                { id: "c25", name: "류재원", phone: "010-6767-8989", lastDate: "2025-11-12", workInfo: "스카이 굴절 40M · 인천 서구" },
                { id: "c26", name: "권도현", phone: "010-7878-9090", lastDate: "2025-11-10", workInfo: "사다리 16층 · 경기 하남시" },
                { id: "c27", name: "안지훈", phone: "010-8989-0101", lastDate: "2025-11-08", workInfo: "스카이 5톤 38M · 서울 광진구" },
                { id: "c28", name: "서준호", phone: "010-9090-1212", lastDate: "2025-11-05", workInfo: "사다리 11층 · 경기 구리시" },
                { id: "c29", name: "강민재", phone: "010-0101-2323", lastDate: "2025-11-03", workInfo: "스카이 18톤 70M · 서울 용산구" },
                { id: "c30", name: "문성훈", phone: "010-1313-2424", lastDate: "2025-11-01", workInfo: "사다리 13층 · 인천 ��수구" },
                { id: "c31", name: "이현준", phone: "010-2424-3535", lastDate: "2025-10-28", workInfo: "스카이 2.5톤 25M · 경기 남양주시" },
                { id: "c32", name: "김태영", phone: "010-3535-4646", lastDate: "2025-10-25", workInfo: "사다리 19층 · 서울 은평구" },
                { id: "c33", name: "박현석", phone: "010-4646-5757", lastDate: "2025-10-22", workInfo: "스카이 5톤 45M · 경기 용인시" },
                { id: "c34", name: "최영진", phone: "010-5757-6868", lastDate: "2025-10-20", workInfo: "사다리 5층 · 서울 종로구" },
                { id: "c35", name: "정우성", phone: "010-6868-7979", lastDate: "2025-10-18", workInfo: "스카이 1톤 16M · 인천 미추홀구" },
                { id: "c36", name: "한지민", phone: "010-7979-8080", lastDate: "2025-10-15", workInfo: "사다리 21층 · 경기 안산시" },
                { id: "c37", name: "윤성호", phone: "010-8080-9191", lastDate: "2025-10-12", workInfo: "스카이 3.5톤 35M · 서울 강북구" },
                { id: "c38", name: "임재현", phone: "010-9191-0202", lastDate: "2025-10-10", workInfo: "사다리 8층 · 경기 화성시" },
                { id: "c39", name: "송재욱", phone: "010-0202-1313", lastDate: "2025-10-08", workInfo: "스카이 굴절 60M · 서울 도봉구" },
                { id: "c40", name: "오현우", phone: "010-1414-2525", lastDate: "2025-10-05", workInfo: "사다리 17층 · 인천 동구" },
              ]

              // 검색 필터링
              const filteredList = allContractors.filter((c) => {
                if (!designatedSearchQuery) return true
                const query = designatedSearchQuery.toLowerCase()
                return c.name.toLowerCase().includes(query) || c.phone.includes(query)
              })

              // 최신순 정렬
              const sortedList = filteredList.sort((a, b) => 
                new Date(b.lastDate).getTime() - new Date(a.lastDate).getTime()
              )

              // 표시할 목록 (무한 스크롤)
              const displayList = sortedList.slice(0, designatedListCount)

              if (sortedList.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <Search className="w-12 h-12 mb-4 opacity-50" />
                    <p>검색 결과가 없습니다</p>
                  </div>
                )
              }

              return (
                <>
                  {displayList.map((contractor) => (
                    <button
                      key={contractor.id}
                      onClick={() => setSelectedDesignatedUser(contractor)}
                      className={cn(
                        "w-full flex items-center justify-between py-4 border-b border-border text-left transition-colors",
                        selectedDesignatedUser?.id === contractor.id && "bg-primary/5"
                      )}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "font-medium",
                            selectedDesignatedUser?.id === contractor.id && "text-primary"
                          )}>
                            {contractor.name}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {contractor.phone}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 truncate">
                          {contractor.lastDate.replace(/-/g, ".")} · {contractor.workInfo}
                        </p>
                      </div>
                      {selectedDesignatedUser?.id === contractor.id && (
                        <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0 ml-2">
                          <Check className="w-4 h-4 text-white" />
                        </div>
                      )}
                    </button>
                  ))}
                  {displayList.length < sortedList.length && (
                    <div className="py-4 text-center text-sm text-muted-foreground">
                      스크롤하여 더 보기...
                    </div>
                  )}
                </>
              )
            })()}
          </div>

          {/* 하단 버튼 - fixed로 GNB 위에 표시 */}
          <div className="fixed bottom-0 left-0 right-0 p-4 pb-24 bg-background border-t border-border z-10">
            {selectedDesignatedUser ? (
              <Button
                className="w-full h-14 rounded-xl text-lg font-bold"
                onClick={() => {
                  // 지정발주 정보를 직접 전달하여 발주 실행
                  const designatedUserName = selectedDesignatedUser.name
                  const designatedUserPhone = selectedDesignatedUser.phone
                  
                  setFormData((prev) => ({ 
                    ...prev, 
                    designatedUser: designatedUserName,
                    designatedPhone: designatedUserPhone
                  }))
setShowDesignatedOrderModal(false)
  setDesignatedListCount(20)
  
  // 지정발주 정보를 직접 전달하여 발주 실행
  setTimeout(() => {
  handleSubmitWithDesignated(designatedUserName)
  }, 100)
  }}
  >
  선택완료
              </Button>
            ) : (
              <Button
                variant="outline"
                className="w-full h-14 rounded-xl text-lg font-bold bg-transparent"
                onClick={() => {
                  // 팝업만 닫기
                  setShowDesignatedOrderModal(false)
                  setDesignatedListCount(20)
                }}
              >
                선택안함
              </Button>
            )}
          </div>
        </div>
      </BottomSheet>

      {/* Draft Saved Modal - 임시저장 완료 */}
      <CenterModal open={showDraftSavedModal} onClose={() => setShowDraftSavedModal(false)}>
        <div className="px-6 pb-6 text-center">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-10 h-10 text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-foreground mb-2">임시저장 완료</h3>
          <p className="text-muted-foreground mb-6">
            발주 정보가 임시 저장되었습니다.<br />
            다시 발주하기를 누르면 멈춘 단계부터<br />
            이어서 진행할 수 있습니다.
          </p>
          <Button className="w-full h-12 text-base font-semibold rounded-xl" onClick={() => setShowDraftSavedModal(false)}>
            확인
          </Button>
        </div>
      </CenterModal>

      {/* Draft Exists Modal - 임시저장 데이터 존재 */}
      <CenterModal open={showDraftExistsModal} onClose={() => setShowDraftExistsModal(false)}>
        <div className="px-6 pb-6 text-center">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-10 h-10 text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-foreground mb-2">진행 중인 발주가 있습니다</h3>
          <p className="text-muted-foreground mb-6">
            이전에 작성하던 발주 정보가 있습니다.<br />
            이어서 진행하시겠습니까?
          </p>
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              className="flex-1 h-12 text-base font-semibold rounded-xl bg-transparent" 
              onClick={handleStartNew}
            >
              새로 시작
            </Button>
            <Button 
              className="flex-1 h-12 text-base font-semibold rounded-xl" 
              onClick={handleLoadDraft}
            >
              이어서 진행
            </Button>
          </div>
        </div>
      </CenterModal>

      {/* Missing Field Alert Modal */}
      <CenterModal open={showMissingFieldAlert} onClose={() => setShowMissingFieldAlert(false)}>
        <div className="px-6 pb-6 text-center">
          <div className="w-20 h-20 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-10 h-10 text-destructive"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-foreground mb-2">필수 정보 누락</h3>
          <p className="text-muted-foreground mb-6 whitespace-pre-line">{missingFieldMessage}</p>
          <Button className="w-full h-12 text-base font-semibold rounded-xl" onClick={() => setShowMissingFieldAlert(false)}>
            확인
          </Button>
        </div>
      </CenterModal>

      {/* Success Modal */}
      <CenterModal open={showSuccessModal} onClose={handleSuccessConfirm}>
        <div className="px-6 pb-6 text-center">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-10 h-10 text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
<h3 className="text-xl font-bold text-foreground mb-2">{isEditMode ? "수정 완료" : "발주 완료"}</h3>
  <p className="text-muted-foreground mb-2">{isEditMode ? "발주가 성공적으로 수정되었습니다." : "발주가 성공적으로 등록되었습니다."}</p>
  
  {/* 모임방 발주 시 수수료 정보 표시 */}
  {selectedOrderTarget === "모임방" && selectedMoim && (
    <div className="bg-muted/50 rounded-xl p-3 mb-4 text-left text-xs space-y-1.5">
      <p className="font-semibold text-sm">[{selectedMoim}] 모임방 발주</p>
      <div className="flex justify-between">
        <span className="text-muted-foreground">모임방 수수료</span>
        <span className="font-medium">{groupFeeIsZero ? "0원" : `${groupFeeAmount.toLocaleString()}원`}</span>
      </div>
      {expandToPublicChecked && (
        <>
          <div className="border-t border-border my-1" />
          <div className="flex justify-between text-orange-600">
            <span>전체발주 전환 시 수수료</span>
            <span className="font-medium">{publicFallbackFee.toLocaleString()}원</span>
          </div>
          <p className="text-muted-foreground mt-1">매칭 실패 시 자동으로 전체발주로 전환됩니다.</p>
        </>
      )}
    </div>
  )}
  
          <Button className="w-full h-12 text-base font-semibold rounded-xl" onClick={handleSuccessConfirm}>
            확인
          </Button>
        </div>
      </CenterModal>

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
  )
}
