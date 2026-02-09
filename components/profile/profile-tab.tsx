"use client"

import { useEffect } from "react"

import { cn } from "@/lib/utils"

import React from "react"

import { useState } from "react"
import {
  Bell, ChevronRight, Plus, ChevronLeft, Trash2, Download,
  User, CreditCard, Building2, Car, FileText, BookOpen,
  Calendar, Coins, Activity, Users, Ban, AlertTriangle,
  Settings, Volume2, Globe, HelpCircle, MessageSquare,
  Megaphone, Phone, FileCheck, Lock, Wallet, Filter, Check,
  TableIcon, Percent, Search, X, AlertCircle, Crown, Zap,
  Award, Receipt, Camera
} from "lucide-react"
import { fileToCompressedBase64 } from "@/lib/image-utils"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { NotificationList, NotificationBell, mockNotifications, type Notification } from "@/components/notifications/notification-list"
import { useMyOrders, useNotifications, useOrderActions } from "@/hooks/use-orders"
// NotificationService removed – use useOrderActions() hook methods instead
import { useAuthStore } from "@/lib/auth-store"
import { useCurrentMember } from "@/hooks/use-member"
import { LoginScreen } from "@/components/auth/login-screen"
import { useCashBalance, useCashTransactions, useCashActions } from "@/hooks/use-cash"

// Legacy helpers kept locally for UI formatting (previously from cash-store)
type CashTransactionType = "charge" | "withdraw" | "matching_hold" | "matching_use" | "matching_release" | "matching_refund" | "partial_refund" | "fee_received"
interface CashTransaction {
  id: string
  type: CashTransactionType
  amount: number
  balance: number
  date: string
  description: string
  relatedOrderId?: string
  status: string
}
function formatTransactionDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}
function getTransactionTypeLabel(type: CashTransactionType): string {
  const map: Record<CashTransactionType, string> = {
    charge: "충전", withdraw: "출금", matching_hold: "수주홀드",
    matching_use: "수급완료", matching_release: "매칭완료",
    matching_refund: "환불", partial_refund: "부분환불", fee_received: "수수료수령"
  }
  return map[type] || type
}
function getTransactionTypeColor(type: CashTransactionType): string {
  const map: Record<CashTransactionType, string> = {
    charge: "text-green-600", withdraw: "text-red-600", matching_hold: "text-orange-600",
    matching_use: "text-red-600", matching_release: "text-green-600",
    matching_refund: "text-blue-600", partial_refund: "text-blue-600", fee_received: "text-green-600"
  }
  return map[type] || "text-muted-foreground"
}
// FeePolicy & price tables are now defined locally (previously from deleted modules)
const FeePolicy = {
  BASE_RATE: 0.1,
  SKY_TIER_FEE: { new: 20000, mid: 10000, old: 5000 },
  LADDER_TYPE_FEE: { moving: 10000, onsite: 5000 },
} as const
const skyPriceTable: Array<{ ton: string; lengths: string[]; basic: number; halfDay: number; hour5: number; fullDay: number; extraHour: number; monthly: number }> = []
const ladderPriceTable: Array<{ floor: string; height: number; onsite: { hour1: number; hour4: number; hour8: number; extraHour: number }; moving: Record<string, number> }> = []
import { skyTonnageListAll, getLengthsForTonnage, getAllStraightLengths, skyOptionsList, skyMaxHeightOptions } from "@/lib/data/sky-spec"
import { ladderTonnageList, ladderFloorData } from "@/lib/data/ladder-spec"
// TODO: Vehicle management API not yet implemented
// Vehicle type kept for UI structure
interface Vehicle {
  id: string
  ownerId: string
  plateNumber: string
  equipmentType: "고소작업차" | "사다리차"
  tonnage: string
  maxBoomLength?: string
  skyType?: "직진" | "굴절"
  maxFloor?: string
  ladderWorkType?: "이삿짐" | "현장" | "둘다"
  manufacturer?: string
  garage?: string
  year?: number
  maxHeight?: string
  options?: string[]
  canLoadUnload?: boolean
  photos?: string[]
}
import { useMyGroups } from "@/hooks/use-groups"

// 완료된 작업 목록 타입
interface CompletedWork {
  id: string
  operator: string
  vehicleNumber: string
  equipment: string
  workDate: string
  address: string
  schedule: string
  workType: string
  amount: number
  signatureRequested: boolean
  signed: boolean
  clientName: string
  clientPhone: string
}

// Legacy types previously from order-store, kept for UI compatibility
interface WorkDay {
  id: string
  orderId: string
  dayNumber: number
  workDate: string
  status: string
  startTime: string | null
  endTime: string | null
  actualHours: number | null
  workConfirmation?: {
    signatureImage?: string
    payerInfo?: { companyName: string; phone: string }
    signedAt?: string
    workDayId?: string
    dayIndex?: number
    totalPrice?: number
    workDayDate?: string
    workTime?: string
    unitPrice?: number
    nightExtension?: number
    contractorId?: string
    operator?: string
    vehicleNumber?: string
    equipment?: string
    address?: string
    workRecord?: string
  }
}

interface MyOrder {
  id: string
  orderNumber: string
  ordererId: string
  ordererName: string
  equipmentType: string
  equipment: string | null
  boomLength: number | null
  workDate: string
  workTime: string | null
  workDuration: string | null
  location: string
  locationDetail: string | null
  totalPrice: number
  priceTier: string | null
  fee: number
  status: string
  matchingStatus: string | null
  groupId: string | null
  isGroupOrder: boolean
  contractorId: string | null
  contractorName: string | null
  registeredAt: string
  matchedAt: string | null
  workDays?: WorkDay[]
  notifications?: Array<{ id: string; type: string; title: string; message: string; isRead: boolean; timestamp: string; orderId?: string; details?: string; workConfirmationData?: Record<string, unknown> }>
}

const getProfile = (user: { name: string; phone: string } | null) => ({
  name: user?.name || "게스트",
  phone: user?.phone || "",
  cash: 0,
})

/** 차량 카드 사진 영역 - 썸네일만 표시, 클릭 시 확대 보기 (읽기 전용) */
function VehiclePhotoSection({ vehicle, onPreview }: { vehicle: Vehicle; onPreview: (photo: string) => void }) {
  const photos = vehicle.photos || []

  if (photos.length === 0) return null

  return (
    <div className="mt-4">
      <div className="flex gap-2 flex-wrap">
        {photos.map((photo, index) => (
          <div key={index} className="w-20 h-20">
            <img
              src={photo}
              alt={`차량 사진 ${index + 1}`}
              className="w-full h-full object-cover rounded-lg cursor-pointer"
              onClick={() => onPreview(photo)}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export function ProfileTab() {
  // 인증 상태 (다른 훅에서 user를 참조하므로 가장 먼저 선언)
  const { user, isLoggedIn, logout } = useAuthStore()

  // New API hooks
  const { orders: myOrders } = useMyOrders()
  const { member: currentMember } = useCurrentMember()
  const { balance: cashBalance } = useCashBalance()
  const { transactions: cashTransactionsList } = useCashTransactions()
  const cashActions = useCashActions()
  const { groups: myGroupsList } = useMyGroups()
  const { markAllNotificationsRead } = useOrderActions()

  // TODO: Vehicle management API not yet implemented
  // Vehicle CRUD operations are stubs until the vehicle API is available
  const vehicles: Vehicle[] = []
  const storeAddVehicle = (_v: Vehicle) => { console.warn("Vehicle API not implemented") }
  const storeRemoveVehicle = (_id: string) => { console.warn("Vehicle API not implemented") }
  const storeUpdateVehicle = (_id: string, _data: Partial<Vehicle>) => { console.warn("Vehicle API not implemented") }
  
  const [notifications, setNotifications] = useState(true)
  const [showVehicleManagement, setShowVehicleManagement] = useState(false)
  const [showVehicleDetail, setShowVehicleDetail] = useState<Vehicle | null>(null)
  const [isEditingVehicle, setIsEditingVehicle] = useState(false)
  const [editVehicleData, setEditVehicleData] = useState<Partial<Vehicle>>({})
  const [showAddVehicle, setShowAddVehicle] = useState(false)
  const [newVehicle, setNewVehicle] = useState({
    plateNumber: "",
    equipmentType: "고소작업차" as "고소작업차" | "사다리차",
    tonnage: "",
    // 고소작업차 필수
    maxBoomLength: "",
    skyType: "직진" as "직진" | "굴절",
    // 사다리차 필수
    maxFloor: "",
    ladderWorkType: "둘다" as "이삿짐" | "현장" | "둘다",
    // 공통 선택
    manufacturer: "",
    garage: "",
    year: 0,
    maxHeight: "", // 전고
    // 고소작업차 선택
    options: [] as string[],
    // 사다리차 선택
    canLoadUnload: false,
    // 차량 사진
    photos: [] as string[],
  })
  const [vehiclePreviewPhoto, setVehiclePreviewPhoto] = useState<string | null>(null)
  const [showPasswordChange, setShowPasswordChange] = useState(false)
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })
  const [showBusinessRegistration, setShowBusinessRegistration] = useState(false)
  const [businessRegistrationImage, setBusinessRegistrationImage] = useState<string | null>(null)
  const [businessRegistrationData, setBusinessRegistrationData] = useState({
    registrationNumber: "",
    businessName: "",
    representativeName: "",
    address: "",
    email: "",
    businessType: "",
    businessCategory: "",
  })
const [showAccountRegistration, setShowAccountRegistration] = useState(false)
  const [accountImage, setAccountImage] = useState<string | null>(null)
  const [isExtractingAccount, setIsExtractingAccount] = useState(false)
  const [accountData, setAccountData] = useState({
  bankName: "",
  accountNumber: "",
  accountHolder: "",
  })
  const [savedAccount, setSavedAccount] = useState<{
    image: string | null
    bankName: string
    accountNumber: string
    accountHolder: string
  } | null>(null)
  
  // 정회원 멤버십 관리
  const [showMembershipManagement, setShowMembershipManagement] = useState(false)
  
  // 전자작업확인서 관련 상태
  const [showWorkConfirmation, setShowWorkConfirmation] = useState(false)
  const [showSignatureRequest, setShowSignatureRequest] = useState(false)
  const [selectedWork, setSelectedWork] = useState<CompletedWork | null>(null)
  const [signatureRequestData, setSignatureRequestData] = useState({
    clientName: "",
    clientPhone: "",
    signature: "",
  })
  const [showSignaturePad, setShowSignaturePad] = useState(false)
  const [isDrawing, setIsDrawing] = useState(false)
  const [signatureCanvas, setSignatureCanvas] = useState<HTMLCanvasElement | null>(null)
  
  // 알림 관련 상태
  const [showNotifications, setShowNotifications] = useState(false)
  
  // 완료된 작업 목록 상태 관리 (서명 상태 변경 가능)
  const [completedWorks, setCompletedWorks] = useState<CompletedWork[]>([])
  
  // 서명 완료된 작업 정보 저장 (확인서 보기용)
  const [signedWorkData, setSignedWorkData] = useState<{
    [workId: string]: {
      clientName: string
      clientPhone: string
      signatureImage: string
      signedDate: string
    }
  }>({
    "3": {
      clientName: "행복이사",
      clientPhone: "032-987-6543",
      signatureImage: "",
      signedDate: "2025.09.12 16:30"
    }
  })
  
  // 확인서 보기 모달
  const [showSignedConfirmation, setShowSignedConfirmation] = useState(false)
  
  // 발주자용 서명완료 전자작업확인서 목록
  const [showSignedConfirmationList, setShowSignedConfirmationList] = useState(false)
  const [selectedSignedOrder, setSelectedSignedOrder] = useState<MyOrder | null>(null)
  const [selectedSignedWorkDay, setSelectedSignedWorkDay] = useState<WorkDay | null>(null)
  
  // 거래명세서 관련 상태
  const [showInvoice, setShowInvoice] = useState(false)
  const [showInvoiceTypeSelect, setShowInvoiceTypeSelect] = useState(false)
  const [showInvoiceForm, setShowInvoiceForm] = useState(false)
  const [showInvoicePreview, setShowInvoicePreview] = useState(false)
  const [showInvoiceSend, setShowInvoiceSend] = useState(false)
  const [isExtracting, setIsExtracting] = useState(false)
  const [invoiceData, setInvoiceData] = useState({
    date: new Date().toISOString().split('T')[0],
    recipientName: "",
    supplierInfo: {
      businessNumber: "572-87-03804",
      companyName: "비블로 주식회사",
      representative: "김철형",
      address: "서울특별시 강남구 봉은사로105길 54-5",
      businessType: "정보통신업",
      businessCategory: "AI기반 정보제공 서비스업",
      contact: "02-1234-5678",
      email: "info@biblo.co.kr",
    },
    items: [] as Array<{
      date: string
      itemName: string
      spec: string
      quantity: number
      unitPrice: number
      supplyAmount: number
      vat: number
      total: number
      remarks: string
    }>,
  })
  const [currentItem, setCurrentItem] = useState({
    date: new Date().toISOString().split('T')[0],
    itemName: "",
    spec: "",
    quantity: 1,
    unitPrice: 0,
    remarks: "",
  })
  const [showItemInput, setShowItemInput] = useState(false)
  const [itemInputStep, setItemInputStep] = useState<"recipient" | "date" | "item" | "spec" | "quantity" | "price" | "remarks" | "confirm">("recipient")
  const [showOrderList, setShowOrderList] = useState(false)
  const [showInvoiceList, setShowInvoiceList] = useState(false)
  const [savedInvoices, setSavedInvoices] = useState<Array<{
    id: string
    date: string
    recipientName: string
    totalAmount: number
    items: typeof invoiceData.items
    supplierInfo: typeof invoiceData.supplierInfo
    createdAt: string
  }>>([
    {
      id: "1",
      date: "2025-01-20",
      recipientName: "대한건설",
      totalAmount: 770000,
      items: [{
        date: "2025-01-20",
        itemName: "스카이 임대",
        spec: "5톤 / 45m",
        quantity: 1,
        unitPrice: 700000,
        supplyAmount: 700000,
        vat: 70000,
        total: 770000,
        remarks: "하루"
      }],
      supplierInfo: {
        businessNumber: "572-87-03804",
        companyName: "비블로 주식회사",
        representative: "김철형",
        address: "서울특별시 강남구 봉은사로105길 54-5",
        businessType: "정보통신업",
        businessCategory: "AI기반 정보제공 서비스업",
        contact: "02-1234-5678",
        email: "info@biblo.co.kr",
      },
      createdAt: "2025-01-20 14:30"
    }
  ])
  
  // 수발주 내역 - now via useMyOrders() hook (declared above)
  // TODO: resetStore no longer exists; data reset should be handled via API
  const resetStore = () => { console.warn("Data reset via API not yet implemented") }
  
  const [showLoginScreen, setShowLoginScreen] = useState(false)
  
  // Member sync now handled by useCurrentMember hook (SWR auto-refresh)

  // 프로필 정보 (로그인 시 사용자 정보 사용)
  const mockProfile = getProfile(user)

  // 멤버십 관련 데이터 - from useCurrentMember hook (declared above)
  // TODO: Member management APIs (setPremiumStatus, approvePaymentRequest, etc.) not yet implemented as hooks
  const isPremiumMember = currentMember?.isPremiumMember || false
  const membershipInfo = {
    plan: "monthly" as string,
    startDate: "",
    endDate: ""
  }
  const membershipPaymentLogs: Array<{ id: string; date: string; amount: number; type: string; status: string; plan?: string; createdAt?: string; paymentMethod?: string; cancelReason?: string }> = []
  
  // 데이터 초기화 확인 팝업
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  
  // 단가표 및 수수료 상태
  const [showPriceTable, setShowPriceTable] = useState(false)
  const [showFeePolicy, setShowFeePolicy] = useState(false)
  const [priceTableTab, setPriceTableTab] = useState<"sky" | "ladder-moving" | "ladder-onsite">("sky")
  
  // 관리자: 캐시 포인트 통합 관리
  const [showAdminCashManagement, setShowAdminCashManagement] = useState(false)
  const [adminCashTab, setAdminCashTab] = useState<"overview" | "users" | "transactions" | "holds">("overview")
  const [adminUserSearch, setAdminUserSearch] = useState("")
  // TODO: Admin cash management APIs not yet implemented as hooks
  const getAllUsersCash = () => [] as Array<{ userId: string; userName: string; totalCash: number; holdCash: number; availableCash: number; pendingDeposits: Array<{ id: string; amount: number; date: string; status: string }>; virtualAccount: { accountHolder: string; bank: string; accountNumber: string }; depositRequests?: Array<{ id: string; amount: number; status: string; depositDate?: string; requestedAt?: string; note?: string }>; transactions?: Array<{ id: string; type: CashTransactionType; amount: number; date: string; balance: number; description: string }>; heldItems?: Array<{ id: string; amount: number; status: string; orderId?: string; totalDays?: number; completedDays?: number }>; oderId?: string }>
  const getCashStatistics = () => ({ totalUsers: 0, totalCash: 0, totalHold: 0, totalAvailable: 0, totalPendingDeposits: 0, totalCashSum: 0, totalHoldSum: 0, totalAvailableSum: 0, todayChargeCount: 0, todayChargeAmount: 0, todayUsageCount: 0, todayUsageAmount: 0, activeHoldsCount: 0 })
  const approveDepositRequest = (..._args: unknown[]) => { console.warn("Admin cash API not implemented") }
  const rejectDepositRequest = (..._args: unknown[]) => { console.warn("Admin cash API not implemented") }
  const adminManualCharge = (..._args: unknown[]): boolean => { console.warn("Admin cash API not implemented"); return false }
  const adminManualDeduct = (..._args: unknown[]): boolean => { console.warn("Admin cash API not implemented"); return false }
  const getAdminChargeLogs = (..._args: unknown[]) => [] as Array<{ id: string; userId: string; userName: string; type: string; amount: number; reason: string; date: string; adminId: string; createdAt?: string; adminName?: string }>
  
  // 관리자: 정회원 관리
  const [showAdminMembershipManagement, setShowAdminMembershipManagement] = useState(false)
  const [adminMemberSearch, setAdminMemberSearch] = useState("")
  const [adminPeriodType, setAdminPeriodType] = useState<"1month" | "60days" | "1year" | "custom">("1month")
  const [adminCustomEndDate, setAdminCustomEndDate] = useState("")
  const [selectedMemberForAdmin, setSelectedMemberForAdmin] = useState<{
    id: string
    name: string
    phone: string
    isPremium: boolean
    premiumEndDate: string | null
  } | null>(null)
  
  // 관리자: 모임방 관리
  const [showAdminGroupManagement, setShowAdminGroupManagement] = useState(false)
  const [adminGroupSearch, setAdminGroupSearch] = useState("")
  const [adminGroupDetailId, setAdminGroupDetailId] = useState<string | null>(null)

  // 관리자: 회원관리 (서브관리자 지정)
  const [showAdminMemberManagement, setShowAdminMemberManagement] = useState(false)
  const [memberManagementSearch, setMemberManagementSearch] = useState("")
  const [memberManagementTab, setMemberManagementTab] = useState<"all" | "admins" | "logs">("all")
  const [memberListLimit, setMemberListLimit] = useState(15)  // 회원관리 목록 페이지네이션
  
  // 관리자: 정회원관리 페이지네이션
  const [premiumMemberListLimit, setPremiumMemberListLimit] = useState(15)
  
  // 충전 관리 모달 상태
  const [showChargeManagement, setShowChargeManagement] = useState(false)
  const [selectedUserForCharge, setSelectedUserForCharge] = useState<ReturnType<typeof getAllUsersCash>[0] | null>(null)
  const [manualChargeAmount, setManualChargeAmount] = useState("")
  const [manualChargeReason, setManualChargeReason] = useState("")
  const [manualChargeType, setManualChargeType] = useState<"charge" | "deduct">("charge")
  const [depositApproveDate, setDepositApproveDate] = useState("")
  const [rejectReason, setRejectReason] = useState("")
  
  // 작업일정 관리 상태
  const [showScheduleManagement, setShowScheduleManagement] = useState(false)
  const [scheduleViewMode, setScheduleViewMode] = useState<"month" | "week">("month")
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [showAddSchedule, setShowAddSchedule] = useState(false)
  const [showScheduleDetail, setShowScheduleDetail] = useState<typeof schedules[0] | null>(null)
  const [schedules, setSchedules] = useState<Array<{
    id: string
    date: string
    type: "order" | "receive" | "custom" // 발주, 수주, 직접등록
    title: string
    time: string
    location: string
    notes: string
    orderId?: string
  }>>([
    // 수주 내역 자동 추가 (예시)
    {
      id: "sch-1",
      date: "2026-01-25",
      type: "receive",
      title: "스카이 3.5톤 28m~35m",
      time: "07:30",
      location: "경기도 안양시 동안구",
      notes: "유리작업",
      orderId: "my-1"
    },
    {
      id: "sch-2", 
      date: "2026-01-19",
      type: "receive",
      title: "사다리차 이삿짐 12층",
      time: "09:00",
      location: "서울시 강남구 역삼동",
      notes: "이삿짐 운반",
      orderId: "my-2"
    },
    {
      id: "sch-3",
      date: "2026-01-27",
      type: "custom",
      title: "차량 정기점검",
      time: "14:00",
      location: "현대자동차 서비스센터",
      notes: "엔진오일 교환, 타이어 점검"
    }
  ])
  const [newSchedule, setNewSchedule] = useState({
    date: new Date().toISOString().split('T')[0],
    title: "",
    time: "09:00",
    location: "",
    notes: ""
  })
  
  const unreadNotificationCount = mockNotifications.filter(n => !n.read).length

// 포인트 충전 상태
  const [showCashPointCharge, setShowCashPointCharge] = useState(false)
  
  // Cash data via SWR hooks (declared at top of component)
  // cashBalance, cashTransactionsList, cashActions are already declared above

  // 외부에서 충전 화면 열기 이벤트 처리
  React.useEffect(() => {
    const handleOpenCashCharge = () => {
      setShowCashPointCharge(true)
    }
    window.addEventListener("openCashPointCharge", handleOpenCashCharge)
    return () => {
      window.removeEventListener("openCashPointCharge", handleOpenCashCharge)
    }
  }, [])

  // 캐시 데이터 (API hook에서 가져오기)
  const cashPointData = {
    totalCash: cashBalance.totalCash,
    holdCash: cashBalance.heldCash,
    availableCash: cashBalance.availableCash,
    virtualAccount: {
      bank: currentMember?.bankAccount?.bankName || "",
      accountNumber: currentMember?.bankAccount?.accountNumber || "",
      accountHolder: currentMember?.bankAccount?.accountHolder || ""
    }
  }

  // 캐시 내역 (API hook에서 가져오기)
  const cashHistory: CashTransaction[] = (cashTransactionsList as unknown as CashTransaction[]) ?? []

  // 홀드 내역
  // TODO: Held items endpoint not yet available in new API
  const heldItems: Array<{ id: string; amount: number; status: string; holdType?: string; orderId?: string; totalDays?: number; completedDays?: number }> = []

  // 포인트 출금 상태
  const [showCashPointWithdraw, setShowCashPointWithdraw] = useState(false)
  const [withdrawAmount, setWithdrawAmount] = useState("")
  
  // 출금계좌: 가상계좌 정보를 기반으로 파생
  const withdrawAccount = {
    bank: cashPointData.virtualAccount.bank || "미등록",
    accountNumber: cashPointData.virtualAccount.accountNumber || "",
    accountHolder: cashPointData.virtualAccount.accountHolder?.replace(/\(.*\)/, '') || mockProfile?.name || ""
  }
  
  // 출금 내역: cashHistory에서 출금 거래만 필터링
  const withdrawHistory = cashHistory
    .filter(tx => tx.type === "withdraw")
    .map(tx => ({
      id: tx.id,
      date: formatTransactionDate(tx.date),
      name: withdrawAccount.accountHolder,
      amount: Math.abs(tx.amount),
      bank: withdrawAccount.bank,
      status: tx.status === "completed" ? "완료" : tx.status === "pending" ? "대기" : "취소"
    }))

  // 포인트 사용내역 상태
  const [showCashPointHistory, setShowCashPointHistory] = useState(false)
  
  // 거래 유형을 사용내역 카테고리로 변환
  const getUsageCategory = (type: CashTransactionType): string => {
    const map: Record<CashTransactionType, string> = {
      charge: "충전",
      withdraw: "출금",
      matching_hold: "수주홀드",
      matching_use: "수급완료",
      matching_release: "매칭완료",
      matching_refund: "환불",
      partial_refund: "부분환불",
      fee_received: "수수료수령"
    }
    return map[type] || type
  }
  
  const getUsageType = (type: CashTransactionType): "charge" | "deduct" | "withdraw" | "earn" => {
    if (type === "charge" || type === "matching_release" || type === "matching_refund" || type === "partial_refund" || type === "fee_received") return "charge"
    if (type === "withdraw") return "withdraw"
    if (type === "matching_use" || type === "matching_hold") return "deduct"
    return "charge"
  }
  
  // 사용내역: cashHistory에서 파생 (최신순 정렬)
  const usageHistory = cashHistory
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map(tx => ({
      id: tx.id,
      date: formatTransactionDate(tx.date),
      category: getUsageCategory(tx.type),
      type: getUsageType(tx.type),
      change: tx.amount,
      balance: tx.balance,
      detail: tx.relatedOrderId 
        ? tx.description || tx.relatedOrderId 
        : tx.description || getTransactionTypeLabel(tx.type),
      orderInfo: tx.relatedOrderId ? {
        orderNumber: `#${tx.relatedOrderId.slice(-6)}`,
        workDate: tx.date,
        equipment: "",
        payment: `${Math.abs(tx.amount).toLocaleString()} P`,
        fee: "",
        paymentType: "",
        workTime: "",
        orderer: "",
        contractor: "",
        address: "",
        transactions: [] as { date: string; content: string; change: number; hold: number }[]
      } : null
    }))
    
  const [selectedUsageDetail, setSelectedUsageDetail] = useState<typeof usageHistory[0] | null>(null)
  
  // 홀드 분류: 수주홀드(수수료 차감분) vs 발주홀드(작업 완료 시 받을 수수료)
  // holdType이 없는 기존 데이터는 contractor로 간주
  const contractorHoldAmount = heldItems.filter(h => h.status === "held" && (!h.holdType || h.holdType === "contractor")).reduce((sum, h) => sum + h.amount, 0)
  const orderHoldAmount = heldItems.filter(h => h.status === "held" && h.holdType === "orderer").reduce((sum, h) => sum + h.amount, 0)

  // 활동점수 내역 상태
  const [showActivityScore, setShowActivityScore] = useState(false)
  const [showActivityExchange, setShowActivityExchange] = useState(false)
  const [exchangeAmount, setExchangeAmount] = useState("")

  // 지정차 관리 상태
  const [showDesignatedVehicle, setShowDesignatedVehicle] = useState(false)
  const [showDesignatedVehicleRegister, setShowDesignatedVehicleRegister] = useState(false)
  const [designatedVehicleTab, setDesignatedVehicleTab] = useState<"register" | "search">("register")
  const [designatedVehicleSearch, setDesignatedVehicleSearch] = useState("")
  const [designatedVehicles, setDesignatedVehicles] = useState<{
    id: string
    name: string
    phone: string
    fee: number
    lastWorkDate: string
    workType: string
  }[]>([])
  const [newDesignatedVehicle, setNewDesignatedVehicle] = useState({
    name: "",
    phone: "",
    fee: 0,
  })

  // 수·발주 제한 관리 상태
  const [showOrderRestriction, setShowOrderRestriction] = useState(false)
  const [showOrderRestrictionRegister, setShowOrderRestrictionRegister] = useState(false)
  const [showOrderRestrictionSearch, setShowOrderRestrictionSearch] = useState(false)
  const [orderRestrictionTab, setOrderRestrictionTab] = useState<"register" | "search">("register")
  const [orderRestrictionSearch, setOrderRestrictionSearch] = useState("")
  const [orderRestrictions, setOrderRestrictions] = useState<{
    id: string
    name: string
    phone: string
    restrictionType: "receive" | "send" | "both"
    registeredDate: string
  }[]>([])
  const [searchListTab, setSearchListTab] = useState<"order" | "group">("order")
  const [selectedSearchMember, setSelectedSearchMember] = useState<{
    name: string
    phone: string
    vehicle: string
    detail: string
  } | null>(null)
  const [newRestrictionType, setNewRestrictionType] = useState<"receive" | "send" | "both">("receive")
  const [searchMemberKeyword, setSearchMemberKeyword] = useState("")
  
  // 수·발주 이력 회원 목록 (더미)
  const [orderHistoryMembers] = useState([
    { id: "m1", name: "홍길동", phone: "010-1234-5678", vehicle: "경기96바1234", detail: "2025-10-12 서울시 강남구" },
    { id: "m2", name: "이길동", phone: "010-1234-5678", vehicle: "서울98바1234", detail: "2025-09-12 경기도 용인시" },
    { id: "m3", name: "김순신", phone: "010-1234-5678", vehicle: "경기96바1234", detail: "2025-09-00 서울시 강남구" },
    { id: "m4", name: "이무기", phone: "010-1234-5678", vehicle: "서울98바1234", detail: "2025-09-00 경기도 평택시" },
    { id: "m5", name: "이무기", phone: "010-1234-5678", vehicle: "경기96바1234", detail: "2025-09-00 서울시 강남구" },
    { id: "m6", name: "요무기", phone: "010-1234-5678", vehicle: "서울98바1234", detail: "2025-09-00 서울시 강남구" },
    { id: "m7", name: "저무기", phone: "010-1234-5678", vehicle: "경기96바1234", detail: "2025-09-00 경기도 평택시" },
    { id: "m8", name: "누무기", phone: "010-1234-5678", vehicle: "서울98바1234", detail: "2025-09-00 경기도 평택시" },
  ])
  
  // 모임방 회원 목록 (더미)
  const [groupMembers] = useState([
    { id: "g1", name: "홍길동", phone: "010-1234-5678", vehicle: "경기96바1234", group: "서울트럭모임" },
    { id: "g2", name: "이길동", phone: "010-1234-5678", vehicle: "서울98바1234", group: "서울트럭모임" },
    { id: "g3", name: "김순신", phone: "010-1234-5678", vehicle: "경기96바1234", group: "서울트럭모임" },
    { id: "g4", name: "이무기", phone: "010-1234-5678", vehicle: "서울98바1234", group: "서울트럭모임" },
    { id: "g5", name: "이무기", phone: "010-1234-5678", vehicle: "경기96바1234", group: "서울트럭모임" },
    { id: "g6", name: "요무기", phone: "010-1234-5678", vehicle: "서울98바1234", group: "서울트럭모임" },
    { id: "g7", name: "저무기", phone: "010-1234-5678", vehicle: "경기96바1234", group: "서울트럭모임" },
    { id: "g8", name: "누무기", phone: "010-1234-5678", vehicle: "서울98바1234", group: "서울트럭모임" },
  ])

  // 악덕업체 관리 상태
  const [showBadCompany, setShowBadCompany] = useState(false)
  const [showBadCompanyRegister, setShowBadCompanyRegister] = useState(false)
  const [showBadCompanyDetail, setShowBadCompanyDetail] = useState<{
    id: string
    name: string
    phone: string
    unpaidAmount: number
    workDate: string
    region: string
    content: string
    registeredDate: string
    registrantPhone: string
  } | null>(null)
  const [badCompanySearch, setBadCompanySearch] = useState("")
  const [badCompanies, setBadCompanies] = useState([
    { id: "bc-1", name: "(주)승준건설", phone: "010-5810-6747", unpaidAmount: 3000000, workDate: "2025-10-20", region: "경기도 화성시", content: "작업 후 결제 미지급", registeredDate: "25/11/26 10:25", registrantPhone: "010-1234-5678" },
    { id: "bc-2", name: "이레싱크대(전석태)", phone: "010-4238-6123", unpaidAmount: 1500000, workDate: "2025-10-15", region: "서울시 강남구", content: "3개월째 미지급", registeredDate: "25/11/25 00:48", registrantPhone: "010-2345-6789" },
    { id: "bc-3", name: "포스코산업개발 철거...", phone: "010-4459-7172", unpaidAmount: 5000000, workDate: "2025-10-10", region: "인천시 남동구", content: "연락두절", registeredDate: "25/11/14 18:05", registrantPhone: "010-3456-7890" },
    { id: "bc-4", name: "세종태양광", phone: "010-5392-1048", unpaidAmount: 2000000, workDate: "2025-09-25", region: "충남 세종시", content: "작업비 미지급", registeredDate: "25/11/14 16:17", registrantPhone: "010-4567-8901" },
    { id: "bc-5", name: "개인 (박성태)", phone: "010-4937-8711", unpaidAmount: 800000, workDate: "2025-09-20", region: "경기도 용인시", content: "계속 미루기만 함", registeredDate: "25/11/14 13:50", registrantPhone: "010-5678-9012" },
    { id: "bc-6", name: "우슬이엔씨", phone: "010-5306-9437", unpaidAmount: 4500000, workDate: "2025-09-15", region: "서울시 송파구", content: "전화 안받음", registeredDate: "25/11/12 13:06", registrantPhone: "010-6789-0123" },
    { id: "bc-7", name: "한신산업", phone: "010-8885-2593", unpaidAmount: 2500000, workDate: "2025-09-10", region: "경기도 안양시", content: "지급 약속 불이행", registeredDate: "25/11/11 20:30", registrantPhone: "010-7890-1234" },
    { id: "bc-8", name: "한신산업", phone: "010-4193-3725", unpaidAmount: 1800000, workDate: "2025-09-05", region: "경기도 수원시", content: "다른 번호로 등록", registeredDate: "25/11/10 20:28", registrantPhone: "010-8901-2345" },
    { id: "bc-9", name: "유성철구조물", phone: "010-2961-2826", unpaidAmount: 3200000, workDate: "2025-08-30", region: "대전시 유성구", content: "공사대금 미지급", registeredDate: "25/11/11 17:15", registrantPhone: "010-9012-3456" },
    { id: "bc-10", name: "지에이치", phone: "010-4519-0583", unpaidAmount: 1200000, workDate: "2025-08-25", region: "서울시 마포구", content: "잠수타심", registeredDate: "25/11/07 20:59", registrantPhone: "010-0123-4567" },
    { id: "bc-11", name: "믿음건설", phone: "010-6261-8688", unpaidAmount: 2800000, workDate: "2025-08-20", region: "경기도 평택시", content: "6개월째 미지급", registeredDate: "25/11/06 12:47", registrantPhone: "010-1234-5678" },
  ])
  const [newBadCompany, setNewBadCompany] = useState({
    name: "",
    phone: "",
    unpaidAmount: "",
    workDate: "",
    region: "",
    content: "",
  })

  // 수주반경설정 상태
  const [showOrderRadius, setShowOrderRadius] = useState(false)
  const [orderRadius, setOrderRadius] = useState(70) // 기본 70KM
  const radiusOptions = [
    { value: 0, label: "0 KM (수주불가)" },
    { value: 10, label: "10 KM" },
    { value: 20, label: "20 KM" },
    { value: 30, label: "30 KM" },
    { value: 40, label: "40 KM" },
    { value: 50, label: "50 KM" },
    { value: 60, label: "60 KM" },
    { value: 70, label: "70 KM" },
    { value: 80, label: "80 KM" },
    { value: 90, label: "90 KM" },
    { value: 100, label: "100 KM" },
    { value: -1, label: "전국 (제한없음)" },
  ]

  // 소리설정 상태
  const [showSoundSettings, setShowSoundSettings] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [vibrationEnabled, setVibrationEnabled] = useState(true)
  const [showAllOrderSound, setShowAllOrderSound] = useState(false)
  const [showGroupOrderSound, setShowGroupOrderSound] = useState(false)
  const [allOrderSoundType, setAllOrderSoundType] = useState("기본음")
  const [groupOrderSoundType, setGroupOrderSoundType] = useState("기본음")
  const soundTypes = ["기본음", "알림음1", "알림음2", "알림음3", "벨소리1", "벨소리2", "무음"]

  // 고객지원 상태
  const [showFAQ, setShowFAQ] = useState(false)
  const [showInquiry, setShowInquiry] = useState(false)
  const [showInquiryForm, setShowInquiryForm] = useState(false)
  const [showNotice, setShowNotice] = useState(false)
  const [showCustomerCenter, setShowCustomerCenter] = useState(false)
  const [showTerms, setShowTerms] = useState(false)
  const [selectedFAQ, setSelectedFAQ] = useState<string | null>(null)
  const [selectedNotice, setSelectedNotice] = useState<typeof notices[0] | null>(null)
  const [inquiryForm, setInquiryForm] = useState({ title: "", content: "", category: "일반문의" })
  const [faqCategory, setFaqCategory] = useState("전체")
  
  const [faqs] = useState([
    { id: "faq-1", category: "이용안내", question: "앱 가입은 어떻게 하나요?", answer: "앱 설치 후 회원가입 버튼을 클릭하여 휴대폰 인증 후 가입할 수 있습니다. 차량 정보와 기본 정보를 입력하면 가입이 완료됩니다." },
    { id: "faq-2", category: "이용안내", question: "수주 반경은 어떻게 설정하나요?", answer: "마이페이지 > 환경설정 > 수주반경에서 원하는 거리를 선택할 수 있습니다. 0KM(수주불가)부터 전국까지 설정 가능합니다." },
    { id: "faq-3", category: "결제/정산", question: "포인트 충전은 어떻게 하나요?", answer: "마이페이지 > 포인트 관리 > 충전하기에서 가상계좌로 입금하시면 자동으로 충전됩니다." },
    { id: "faq-4", category: "결제/정산", question: "출금 신청은 언제 처리되나요?", answer: "출금 신청 후 영업일 기준 1~2일 내에 등록된 계좌로 입금됩니다. 주말 및 공휴일은 제외됩니다." },
    { id: "faq-5", category: "수주/발주", question: "발주 취소는 어떻게 하나요?", answer: "내작업 > 발주내역에서 취소하고자 하는 건을 선택 후 취소 버튼을 클릭하세요. 단, 수주가 완료된 건은 양측 합의 후 취소 가능합니다." },
    { id: "faq-6", category: "수주/발주", question: "지정차 발주란 무엇인가요?", answer: "특정 차량을 지정하여 발주하는 기능입니다. 지정차 관리에서 등록된 차량에만 발주가 가능하며, 활동점수는 적립되지 않습니다." },
    { id: "faq-7", category: "기타", question: "회원 탈퇴는 어떻게 하나요?", answer: "마이페이지 > 회원정보 > 회원탈퇴에서 신청 가능합니다. 미정산 금액이 있는 경우 정산 완료 후 탈퇴 가능합니다." },
    { id: "faq-8", category: "기타", question: "악덕업체 신고는 어떻게 하나요?", answer: "마이페이지 > 업체관리 > 악덕업체 관리에서 등록 버튼을 클릭하여 신고할 수 있습니다." },
  ])
  
  const [notices] = useState([
    { id: "n-1", title: "[공지] 2026년 설 연휴 고객센터 운영 안내", date: "2026-01-20", content: "안녕하세요. 장비콜입니다.\n\n2026년 설 연휴 기간 고객센터 운영 안내 드립니다.\n\n■ 휴무 기간: 2026년 1월 28일(화) ~ 2월 2일(일)\n■ 정상 운영: 2026년 2월 3일(월) 부터\n\n휴무 기간 중 접수된 문의는 순차적으로 답변 드리겠습니다.\n\n감사합니다.", isImportant: true },
    { id: "n-2", title: "[업데이트] v2.5.0 업데이트 안내", date: "2026-01-15", content: "안녕하세요. 장비콜입니다.\n\n앱 업데이트 내용을 안내 드립니다.\n\n■ 주요 업데이트\n- 지정차 발주 기능 개선\n- 수주반경 설정 UI 개선\n- 소리설정 미리듣기 기능 추가\n- 버그 수정 및 안정성 개선\n\n더 나은 서비스를 위해 노력하겠습니다.\n\n감사합니다.", isImportant: false },
    { id: "n-3", title: "[안내] 수수료 정책 변경 안내", date: "2026-01-10", content: "안녕하세요. 장비콜입니다.\n\n2026년 2월 1일부터 적용되는 수수료 정책 변경 안내 드립니다.\n\n■ 변경 내용\n- 기존: 수주금액의 10%\n- 변경: 수주금액의 8%\n\n■ 적용일: 2026년 2월 1일 수주건부터\n\n감사합니다.", isImportant: true },
    { id: "n-4", title: "[점검] 서버 정기점검 안내", date: "2026-01-05", content: "안녕하세요. 장비콜입니다.\n\n서버 정기점검 안내 드립니다.\n\n■ 점검 일시: 2026년 1월 8일(목) 02:00 ~ 06:00 (4시간)\n■ 점검 내용: 서버 안정화 및 성능 개선\n\n점검 시간 동안 서비스 이용이 제한됩니다.\n\n이용에 불편을 드려 죄송합니다.", isImportant: false },
    { id: "n-5", title: "[이벤트] 신규 회원 포인트 지급 이벤트", date: "2025-12-20", content: "안녕하세요. 장비콜입니다.\n\n신규 회원 대상 포인트 지급 이벤트를 진행합니다.\n\n■ 이벤트 기간: 2026년 1월 1일 ~ 1월 31일\n■ 대상: 이벤트 기간 내 신규 가입 회원\n■ 혜택: 가입 즉시 10,000 포인트 지급\n\n많은 참여 부탁드립니다.\n\n감사합니다.", isImportant: false },
  ])
  
  const [inquiries, setInquiries] = useState([
    { id: "inq-1", title: "결제 관련 문의드립니다", category: "결제/정산", status: "답변완료", date: "2026-01-18", content: "출금 신청했는데 아직 입금이 안됐습니다.", answer: "안녕하세요. 확인 결과 1월 20일 입금 완료 예정입니다. 감사합니다." },
    { id: "inq-2", title: "앱 오류 문의", category: "이용문의", status: "처리중", date: "2026-01-15", content: "발주 등록 시 앱이 종료됩니다.", answer: "" },
  ])

  // 소리 미리듣기 함수 (Web Audio API 사용)
  const playPreviewSound = (soundType: string) => {
    if (soundType === "무음") return
    
    const audioContext = new (window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    
    // 각 소리 타입별 다른 주파수와 패턴 설정
    const soundConfigs: Record<string, { frequencies: number[], durations: number[], pattern: "beep" | "melody" | "ring" }> = {
      "기본음": { frequencies: [800], durations: [200], pattern: "beep" },
      "알림음1": { frequencies: [600, 800], durations: [150, 150], pattern: "beep" },
      "알림음2": { frequencies: [400, 600, 800], durations: [100, 100, 200], pattern: "beep" },
      "알림음3": { frequencies: [1000, 800, 600], durations: [100, 100, 150], pattern: "beep" },
      "벨소리1": { frequencies: [523, 659, 784, 659], durations: [150, 150, 150, 200], pattern: "melody" },
      "벨소리2": { frequencies: [440, 554, 659, 880], durations: [100, 100, 100, 300], pattern: "ring" },
    }

    const config = soundConfigs[soundType] || soundConfigs["기본음"]
    let startTime = audioContext.currentTime

    config.frequencies.forEach((freq, index) => {
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()

      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)

      oscillator.type = config.pattern === "melody" ? "sine" : config.pattern === "ring" ? "triangle" : "square"
      oscillator.frequency.setValueAtTime(freq, startTime)

      const duration = config.durations[index] / 1000
      gainNode.gain.setValueAtTime(0.3, startTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration)

      oscillator.start(startTime)
      oscillator.stop(startTime + duration)

      startTime += duration + 0.05 // 각 음 사이 간격
    })
  }

  const [activityScoreData] = useState({
    totalScore: 1850,
    availableExchange: 18,
    currentOrderCount: 33,
    exchangeRate: 100 // 100P = 1개 발주
  })
  const [activityScoreHistory] = useState([
    { id: "as-1", date: "25/07/12", content: "오더취소", change: -5, accumulated: 1850, orderId: "436744", detail: "서울시 강남구" },
    { id: "as-2", date: "25/07/11", content: "발주자통화", change: 5, accumulated: 1855, orderId: "436744", detail: "서울시 강남구" },
    { id: "as-3", date: "25/06/02", content: "수급완료 클릭", change: 15, accumulated: 1850, orderId: "426906", detail: "수원시 권선구" },
    { id: "as-4", date: "25/06/01", content: "현장사진 3장이상", change: 10, accumulated: 1835, orderId: "426906", detail: "수원시 권선구" },
    { id: "as-5", date: "25/06/01", content: "현장도착 클릭", change: 10, accumulated: 1825, orderId: "426906", detail: "수원시 권선구" },
    { id: "as-6", date: "25/05/31", content: "발주자통화", change: 5, accumulated: 1815, orderId: "426906", detail: "수원시 권선구" },
    { id: "as-7", date: "25/04/14", content: "직접발주", change: 20, accumulated: 1810, orderId: "416229", detail: "서울시 서초구" },
    { id: "as-8", date: "25/01/15", content: "수급완료 클릭", change: 15, accumulated: 1790, orderId: "396631", detail: "인천시 남동구" },
    { id: "as-9", date: "24/12/31", content: "직접발주", change: 20, accumulated: 1775, orderId: "401868", detail: "서울시 송파구" },
  ])
  const [activityDetailHistory] = useState([
    { id: "ad-1", date: "2025-10-12", content: "현장도착 알림", score: 0, detail: "2025-10-12 서울시 강남구" },
    { id: "ad-2", date: "2025-09-12", content: "현장사진 업로드", score: 0, detail: "2025-09-12 서울시 강남구" },
    { id: "ad-3", date: "2025-08-12", content: "작업완료 알림", score: 0, detail: "2025-08-12 서울시 강남구" },
    { id: "ad-4", date: "2025-07-12", content: "정회원 활동점수", score: 0, detail: "2025-07-12 서울시 강남구" },
    { id: "ad-5", date: "2025-10-12", content: "현장도착 알림", score: 0, detail: "2025-10-12 서울시 강남구" },
    { id: "ad-6", date: "2025-09-12", content: "현장사진 업로드", score: 0, detail: "2025-09-12 서울시 강남구" },
    { id: "ad-7", date: "2025-08-12", content: "작업완료 알림", score: 0, detail: "2025-08-12 서울시 강남구" },
    { id: "ad-8", date: "2025-07-12", content: "정회원 활동점수", score: 0, detail: "2025-07-12 서울시 강남구" },
  ])
  
  // 알림에서 서명 요청 클릭 시 처리
  const [pendingSignatureNotification, setPendingSignatureNotification] = useState<Notification | null>(null)
  const handleSignatureRequestFromNotification = (notification: Notification) => {
    const notifData = (notification as Record<string, any>).data as Record<string, any> | undefined
    if (notifData) {
      const work = {
        id: notifData.workId || "",
        operator: notifData.operator || "",
        vehicleNumber: notifData.vehicleNumber || "",
        equipment: notifData.equipment || "",
        workDate: notifData.workDate || "",
        address: notifData.address || "",
        schedule: notifData.schedule || "",
        workType: notifData.workType || "",
        amount: notifData.amount || 0,
        signatureRequested: true,
        signed: false,
        clientName: notifData.clientName || "",
        clientPhone: notifData.clientPhone || "",
      }
      setSelectedWork(work)
      setPendingSignatureNotification(notification)
      setSignatureRequestData({
        clientName: notifData.clientName || "",
        clientPhone: notifData.clientPhone || "",
        signature: "",
      })
      setShowNotifications(false)
      setShowSignaturePad(true)
    }
  }

// 거래명세서 발송 모달
  if (showInvoiceSend) {
  return (
  <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
  <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
  <div className="flex justify-between items-center p-4 border-b border-border shrink-0">
  <h2 className="text-lg font-bold">거래명세서 발송</h2>
  <button onClick={() => setShowInvoiceSend(false)} className="text-muted-foreground">
  <ChevronLeft className="w-5 h-5" />
  </button>
          </div>
          
          <div className="space-y-3">
            <Button 
              variant="outline" 
              className="w-full justify-start gap-3 h-14 bg-transparent"
              onClick={() => {
                alert("카카오톡으로 발송되었습니다.")
                setShowInvoiceSend(false)
                setShowInvoicePreview(false)
                setShowInvoice(false)
              }}
            >
              <div className="w-8 h-8 bg-yellow-400 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-black" />
              </div>
              카카오톡 발송하기
            </Button>
            
            <Button 
              variant="outline" 
              className="w-full justify-start gap-3 h-14 bg-transparent"
              onClick={() => {
                alert("문자로 발송되었습니다.")
                setShowInvoiceSend(false)
                setShowInvoicePreview(false)
                setShowInvoice(false)
              }}
            >
              <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
                <Phone className="w-5 h-5 text-white" />
              </div>
              문자 전송하기
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // 거래명세서 미리보기 화면
  if (showInvoicePreview) {
    const totalSupply = invoiceData.items.reduce((sum, item) => sum + item.supplyAmount, 0)
    const totalVat = invoiceData.items.reduce((sum, item) => sum + item.vat, 0)
    const totalAmount = invoiceData.items.reduce((sum, item) => sum + item.total, 0)

    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-background">
        <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
          <div className="flex items-center gap-3">
            <button onClick={() => setShowInvoicePreview(false)}>
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="font-semibold text-lg">거래명세서 미리보기</h1>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 pb-20">
          {/* A4 미리보기 */}
          <div className="bg-white border border-gray-300 p-6 text-black text-xs" style={{ minHeight: '500px' }}>
            <h1 className="text-center text-xl font-bold mb-6 tracking-widest underline">거 래 명 세 서</h1>
            
            <div className="flex justify-between mb-4">
              <div className="flex-1">
                <p className="mb-2">{invoiceData.date.replace(/-/g, '년 ').replace(/년 (\d+)$/, '월 $1일')}</p>
                <div className="border-b border-black pb-2 mb-2 mr-8">
                  <p className="font-semibold">{invoiceData.recipientName || '_______________'}</p>
                </div>
                <p className="text-right mr-8">귀하</p>
              </div>
              
              <div className="flex-1">
                <table className="w-full border border-gray-400 text-[10px]">
                  <tbody>
                    <tr>
                      <td rowSpan={5} className="border border-gray-400 px-1 text-center bg-blue-50 w-6">공<br/>급<br/>자</td>
                      <td className="border border-gray-400 px-2 py-1 bg-blue-50">사업자번호</td>
                      <td className="border border-gray-400 px-2 py-1" colSpan={3}>{invoiceData.supplierInfo.businessNumber}</td>
                    </tr>
                    <tr>
                      <td className="border border-gray-400 px-2 py-1 bg-blue-50">상호</td>
                      <td className="border border-gray-400 px-2 py-1">{invoiceData.supplierInfo.companyName}</td>
                      <td className="border border-gray-400 px-2 py-1 bg-blue-50">대표</td>
                      <td className="border border-gray-400 px-2 py-1">{invoiceData.supplierInfo.representative}</td>
                    </tr>
                    <tr>
                      <td className="border border-gray-400 px-2 py-1 bg-blue-50">사업장주소</td>
                      <td className="border border-gray-400 px-2 py-1" colSpan={3}>{invoiceData.supplierInfo.address}</td>
                    </tr>
                    <tr>
                      <td className="border border-gray-400 px-2 py-1 bg-blue-50">업태</td>
                      <td className="border border-gray-400 px-2 py-1">{invoiceData.supplierInfo.businessType}</td>
                      <td className="border border-gray-400 px-2 py-1 bg-blue-50">종목</td>
                      <td className="border border-gray-400 px-2 py-1">{invoiceData.supplierInfo.businessCategory}</td>
                    </tr>
                    <tr>
                      <td className="border border-gray-400 px-2 py-1 bg-blue-50">연락처</td>
                      <td className="border border-gray-400 px-2 py-1">{invoiceData.supplierInfo.contact}</td>
                      <td className="border border-gray-400 px-2 py-1 bg-blue-50">e-mail</td>
                      <td className="border border-gray-400 px-2 py-1">{invoiceData.supplierInfo.email}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center gap-4 mb-2">
              <div className="bg-blue-100 px-3 py-1 text-[10px]">합계금액(공급가액 + 세액)</div>
              <div className="flex-1 border-b border-black text-right font-bold">
                ₩ {totalAmount.toLocaleString()}
              </div>
            </div>

            <p className="text-center text-[10px] mb-4">아래와 같이 견적 합니다.</p>

            <table className="w-full border border-gray-400 text-[10px]">
              <thead>
                <tr className="bg-blue-50">
                  <th className="border border-gray-400 px-1 py-1">일자</th>
                  <th className="border border-gray-400 px-1 py-1">품목</th>
                  <th className="border border-gray-400 px-1 py-1">규격</th>
                  <th className="border border-gray-400 px-1 py-1">수량</th>
                  <th className="border border-gray-400 px-1 py-1">단가</th>
                  <th className="border border-gray-400 px-1 py-1">공급가액</th>
                  <th className="border border-gray-400 px-1 py-1">세액(VAT)</th>
                  <th className="border border-gray-400 px-1 py-1">합계금액</th>
                  <th className="border border-gray-400 px-1 py-1">비고</th>
                </tr>
              </thead>
              <tbody>
                {invoiceData.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="border border-gray-400 px-1 py-1 text-center">{item.date}</td>
                    <td className="border border-gray-400 px-1 py-1">{item.itemName}</td>
                    <td className="border border-gray-400 px-1 py-1">{item.spec}</td>
                    <td className="border border-gray-400 px-1 py-1 text-center">{item.quantity}</td>
                    <td className="border border-gray-400 px-1 py-1 text-right">{item.unitPrice.toLocaleString()}</td>
                    <td className="border border-gray-400 px-1 py-1 text-right">{item.supplyAmount.toLocaleString()}</td>
                    <td className="border border-gray-400 px-1 py-1 text-right">{item.vat.toLocaleString()}</td>
                    <td className="border border-gray-400 px-1 py-1 text-right">{item.total.toLocaleString()}</td>
                    <td className="border border-gray-400 px-1 py-1">{item.remarks}</td>
                  </tr>
                ))}
                {invoiceData.items.length === 0 && (
                  <tr>
                    <td colSpan={9} className="border border-gray-400 px-1 py-4 text-center text-gray-400">
                      거래 내역이 없습니다
                    </td>
                  </tr>
                )}
                <tr className="font-bold bg-gray-50">
                  <td className="border border-gray-400 px-1 py-1">합계</td>
                  <td className="border border-gray-400 px-1 py-1" colSpan={4}></td>
                  <td className="border border-gray-400 px-1 py-1 text-right">{totalSupply.toLocaleString()}</td>
                  <td className="border border-gray-400 px-1 py-1 text-right">{totalVat.toLocaleString()}</td>
                  <td className="border border-gray-400 px-1 py-1 text-right">{totalAmount.toLocaleString()}</td>
                  <td className="border border-gray-400 px-1 py-1"></td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 저장하기 버튼 */}
          <div className="mt-4">
            <Button 
              className="w-full"
              onClick={() => {
                // 저장하기
                const newInvoice = {
                  id: Date.now().toString(),
                  date: invoiceData.date,
                  recipientName: invoiceData.recipientName,
                  totalAmount: totalAmount,
                  items: invoiceData.items,
                  supplierInfo: invoiceData.supplierInfo,
                  createdAt: new Date().toLocaleString('ko-KR')
                }
                setSavedInvoices(prev => [newInvoice, ...prev])
                alert("거래명세서가 저장되었습니다.")
                setShowInvoicePreview(false)
                setShowInvoiceForm(false)
                setShowInvoiceList(true)
                setInvoiceData(prev => ({ ...prev, items: [], recipientName: "" }))
                setItemInputStep("recipient")
              }}
            >
              저장하기
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // 거래명세서 직접입력 - 단계별 모달
  if (showInvoiceForm) {
    const formatDateKorean = (dateStr: string) => {
      const date = new Date(dateStr)
      const year = date.getFullYear().toString().slice(2)
      const month = date.getMonth() + 1
      const day = date.getDate()
      const days = ['일', '월', '화', '수', '목', '금', '토']
      const dayName = days[date.getDay()]
      return `${year}년${month}월${day}일(${dayName})`
    }

    const addItem = () => {
      const supplyAmount = currentItem.quantity * currentItem.unitPrice
      const vat = Math.round(supplyAmount * 0.1)
      const total = supplyAmount + vat
      
      setInvoiceData(prev => ({
        ...prev,
        items: [...prev.items, {
          date: currentItem.date,
          itemName: currentItem.itemName,
          spec: currentItem.spec,
          quantity: currentItem.quantity,
          unitPrice: currentItem.unitPrice,
          supplyAmount,
          vat,
          total,
          remarks: currentItem.remarks,
        }]
      }))
      
      setCurrentItem({
        date: new Date().toISOString().split('T')[0],
        itemName: "",
        spec: "",
        quantity: 1,
        unitPrice: 0,
        remarks: "",
      })
    }

    const closeForm = () => {
      setShowInvoiceForm(false)
      setItemInputStep("recipient")
      setInvoiceData(prev => ({ ...prev, items: [], recipientName: "" }))
      setCurrentItem({
        date: new Date().toISOString().split('T')[0],
        itemName: "",
        spec: "",
        quantity: 1,
        unitPrice: 0,
        remarks: "",
      })
    }

    return (
<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
  <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-y-auto p-6">
  {/* 1. 공급받는자 입력 */}
  {itemInputStep === "recipient" && (
            <>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold">공급받는자</h2>
                <button onClick={closeForm} className="text-muted-foreground">
                  <span className="text-xl">×</span>
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <Label className="text-sm text-muted-foreground mb-2 block">작성일</Label>
                  <div className="bg-primary/10 text-primary text-center py-2 rounded-lg font-medium">
                    {formatDateKorean(invoiceData.date)}
                  </div>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground mb-2 block">거래처명</Label>
                  <Input
                    placeholder="거래처명"
                    value={invoiceData.recipientName}
                    onChange={(e) => setInvoiceData({ ...invoiceData, recipientName: e.target.value })}
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <Button variant="outline" className="flex-1 bg-transparent" onClick={closeForm}>
                    취소
                  </Button>
                  <Button 
                    className="flex-1" 
                    onClick={() => setItemInputStep("date")}
                    disabled={!invoiceData.recipientName}
                  >
                    입력 완료
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* 2. 거래일자 입력 */}
          {itemInputStep === "date" && (
            <>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold">거래일자<span className="text-muted-foreground font-normal">(거래내용)</span></h2>
                <button onClick={closeForm} className="text-muted-foreground">
                  <span className="text-xl">×</span>
                </button>
              </div>
              <div className="space-y-4">
                <div className="bg-primary/10 text-primary text-center py-3 rounded-lg font-medium">
                  {formatDateKorean(currentItem.date)}
                </div>
                <Input
                  type="date"
                  value={currentItem.date}
                  onChange={(e) => setCurrentItem({ ...currentItem, date: e.target.value })}
                  className="text-center"
                />
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setItemInputStep("recipient")}>
                    취소
                  </Button>
                  <Button className="flex-1" onClick={() => setItemInputStep("item")}>
                    입력 완료
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* 3. 품목 입력 */}
          {itemInputStep === "item" && (
            <>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold">품목<span className="text-muted-foreground font-normal">(거래내용)</span></h2>
                <button onClick={closeForm} className="text-muted-foreground">
                  <span className="text-xl">×</span>
                </button>
              </div>
              <div className="space-y-4">
                <Input
                  placeholder="품목을 입력해 주세요"
                  value={currentItem.itemName}
                  onChange={(e) => setCurrentItem({ ...currentItem, itemName: e.target.value })}
                />
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setItemInputStep("date")}>
                    취소
                  </Button>
                  <Button 
                    className="flex-1" 
                    onClick={() => setItemInputStep("spec")}
                    disabled={!currentItem.itemName}
                  >
                    입력 완료
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* 4. 규격 입력 */}
          {itemInputStep === "spec" && (
            <>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold">규격<span className="text-muted-foreground font-normal">(거래내용)</span></h2>
                <button onClick={closeForm} className="text-muted-foreground">
                  <span className="text-xl">×</span>
                </button>
              </div>
              <div className="space-y-4">
                <Input
                  placeholder="규격을 입력해 주세요"
                  value={currentItem.spec}
                  onChange={(e) => setCurrentItem({ ...currentItem, spec: e.target.value })}
                />
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setItemInputStep("item")}>
                    취소
                  </Button>
                  <Button className="flex-1" onClick={() => setItemInputStep("quantity")}>
                    입력 완료
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* 5. 수량 입력 */}
          {itemInputStep === "quantity" && (
            <>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold">수량<span className="text-muted-foreground font-normal">(거래내용)</span></h2>
                <button onClick={closeForm} className="text-muted-foreground">
                  <span className="text-xl">×</span>
                </button>
              </div>
              <div className="space-y-4">
                <Input
                  type="number"
                  placeholder="(필수)정확한 수량을 입력해 주세요"
                  value={currentItem.quantity || ""}
                  onChange={(e) => setCurrentItem({ ...currentItem, quantity: Number(e.target.value) })}
                  className="text-center"
                />
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setItemInputStep("spec")}>
                    취소
                  </Button>
                  <Button 
                    className="flex-1" 
                    onClick={() => setItemInputStep("price")}
                    disabled={!currentItem.quantity}
                  >
                    입력 완료
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* 6. 단가 입력 */}
          {itemInputStep === "price" && (
            <>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold">단가<span className="text-muted-foreground font-normal">(거래내용)</span></h2>
                <button onClick={closeForm} className="text-muted-foreground">
                  <span className="text-xl">×</span>
                </button>
              </div>
              <div className="space-y-4">
                <Input
                  type="number"
                  placeholder="(필수)단가를 입력해 주세요"
                  value={currentItem.unitPrice || ""}
                  onChange={(e) => setCurrentItem({ ...currentItem, unitPrice: Number(e.target.value) })}
                  className="text-center"
                />
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setItemInputStep("quantity")}>
                    취소
                  </Button>
                  <Button 
                    className="flex-1" 
                    onClick={() => setItemInputStep("remarks")}
                    disabled={!currentItem.unitPrice}
                  >
                    입력 완료
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* 7. 비고 입력 */}
          {itemInputStep === "remarks" && (
            <>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold">비고<span className="text-muted-foreground font-normal">(거래내용)</span></h2>
                <button onClick={closeForm} className="text-muted-foreground">
                  <span className="text-xl">×</span>
                </button>
              </div>
              <div className="space-y-4">
                <Input
                  placeholder="비고"
                  value={currentItem.remarks}
                  onChange={(e) => setCurrentItem({ ...currentItem, remarks: e.target.value })}
                />
                <div className="flex gap-3">
                  <Button 
                    variant="outline" 
                    className="flex-1 bg-orange-500 text-white border-orange-500 hover:bg-orange-600"
                    onClick={() => {
                      addItem()
                      setItemInputStep("confirm")
                    }}
                  >
                    입력 완료
                  </Button>
                  <Button 
                    className="flex-1 bg-orange-500 hover:bg-orange-600"
                    onClick={() => {
                      addItem()
                      setItemInputStep("date")
                    }}
                  >
                    추가 입력
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* 8. 생성 확인 */}
          {itemInputStep === "confirm" && (
            <>
              <div className="flex justify-end mb-4">
                <button onClick={closeForm} className="text-muted-foreground">
                  <span className="text-xl">×</span>
                </button>
              </div>
              <div className="text-center py-4">
                <p className="text-lg mb-6">거래명세서를 생성 하시겠습니까?</p>
                <div className="flex gap-3">
                  <Button 
                    variant="outline" 
                    className="flex-1 bg-transparent"
                    onClick={() => setItemInputStep("date")}
                  >
                    취소
                  </Button>
                  <Button 
                    className="flex-1"
                    onClick={() => {
                      setShowInvoiceForm(false)
                      setShowInvoicePreview(true)
                    }}
                  >
                    생성하기
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  // 거래명세서 목록 화면
  if (showInvoiceList) {
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => setShowInvoiceList(false)}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">거래명세서</h1>
        </header>

        <div className="flex-1 overflow-y-auto pb-40">
          <div className="p-4">
            {savedInvoices.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                저장된 거래명세서가 없습니다.
              </div>
            ) : (
              <div className="space-y-3">
                {savedInvoices.map((invoice) => (
                  <Card key={invoice.id} className="p-4">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-medium">{invoice.recipientName}</p>
                        <p className="text-sm text-muted-foreground">{invoice.date}</p>
<p className="text-sm font-medium mt-1">
{(invoice.totalAmount / 10000).toLocaleString()}만원
</p>
                      </div>
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="bg-transparent"
                        onClick={() => {
                          // 다운로드 기능 (실제로는 PDF 생성 등)
                          alert(`${invoice.recipientName} 거래명세서를 다운로드합니다.`)
                        }}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 하단 버튼 영역 - 퀵버튼 위에 고정 */}
        <div className="fixed bottom-16 left-0 right-0 p-4 bg-card border-t border-border flex gap-3 z-10">
          <Button 
            variant="outline"
            className="flex-1 bg-transparent"
            onClick={() => {
              setShowInvoiceList(false)
              setShowOrderList(true)
            }}
          >
            자동 생성
          </Button>
          <Button 
            className="flex-1"
            onClick={() => {
              setShowInvoiceList(false)
              setShowInvoiceForm(true)
              setItemInputStep("recipient")
            }}
          >
            직접 입력
          </Button>
        </div>
      </div>
    )
  }

  // 수발주 내역 목록 화면 (자동생성용)
  if (showOrderList) {
    // 최신일순 정렬
    const sortedOrders = [...myOrders].sort((a, b) => {
      const dateA = new Date(((a as any).postedAt || a.registeredAt || "").replace(/\//g, '-'))
      const dateB = new Date(((b as any).postedAt || b.registeredAt || "").replace(/\//g, '-'))
      return dateB.getTime() - dateA.getTime()
    })

    const handleSelectOrder = (order: typeof myOrders[0]) => {
      // 선택한 수발주로 거래명세서 자동 생성
      const supplyAmount = order.fee || 0
      const vat = Math.round(supplyAmount * 0.1)
      const total = supplyAmount + vat
      const orderAny = order as any

      setInvoiceData(prev => ({
        ...prev,
        date: new Date().toISOString().split('T')[0],
        recipientName: order.ordererName || "",
        items: [{
          date: order.workDate || new Date().toISOString().split('T')[0],
          itemName: `${order.equipmentType === 'sky' ? '스카이' : order.equipmentType === 'ladder' ? '사다리차' : '장비'} 임대`,
          spec: `${orderAny.tonnage || ''} / ${orderAny.length || ''}`,
          quantity: 1,
          unitPrice: supplyAmount,
          supplyAmount: supplyAmount,
          vat: vat,
          total: total,
          remarks: order.workDuration || "",
        }]
      }))
      
      setShowOrderList(false)
      setShowInvoicePreview(true)
    }

    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => {
            setShowOrderList(false)
            setShowInvoiceTypeSelect(true)
          }}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">수발주 내역 선택</h1>
        </header>

        <div className="flex-1 overflow-y-auto pb-24">
          <div className="p-4">
            <p className="text-sm text-muted-foreground mb-4">거래명세서를 생성할 내역을 선택하세요.</p>
            
            {sortedOrders.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                수발주 내역이 없습니다.
              </div>
            ) : (
              <div className="space-y-3">
                {sortedOrders.map((order) => {
                  const oAny = order as any
                  return (
                  <Card
                    key={order.id}
                    className="p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => handleSelectOrder(order)}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-medium">{order.ordererName}</p>
                        <p className="text-sm text-muted-foreground">{oAny.postedAt || order.registeredAt}</p>
                      </div>
                      <Badge variant={
                        order.status === 'completed' ? 'default' :
                        order.status === 'working' ? 'secondary' :
                        'outline'
                      }>
                        {order.status === 'pending' && '대기'}
                        {order.status === 'matched' && '매칭완료'}
                        {order.status === 'working' && '작업중'}
                        {order.status === 'completed' && '완료'}
                        {order.status === 'cancelled' && '취소'}
                      </Badge>
                    </div>
                    <div className="text-sm space-y-1 text-muted-foreground">
                      <p>장비: {order.equipmentType === 'sky' ? '스카이' : order.equipmentType === 'ladder' ? '사다리차' : order.equipmentType} {oAny.tonnage} {oAny.length}</p>
                      <p>작업일: {order.workDate} ({oAny.workDay})</p>
                      <p>현장: {oAny.siteAddress || oAny.address || order.location}</p>
                      {order.fee > 0 && (
                        <p className="font-medium text-foreground">금액: {(order.fee / 10000).toLocaleString()}만원</p>
                      )}
                    </div>
                  </Card>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

// 거래명세서 생성 유형 선택 모달
  if (showInvoiceTypeSelect) {
  return (
  <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
  <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
  <div className="flex justify-between items-center p-4 border-b border-border shrink-0">
  <h2 className="text-lg font-bold">거래명세서 생성</h2>
  <button onClick={() => setShowInvoiceTypeSelect(false)}>
  <ChevronLeft className="w-5 h-5" />
  </button>
          </div>
          
          <div className="flex gap-3 mb-6">
            <Button 
              variant="outline" 
              className="flex-1 bg-transparent"
              onClick={() => {
                setShowInvoiceTypeSelect(false)
                setShowOrderList(true)
              }}
            >
              자동 생성
            </Button>
            <Button 
              className="flex-1"
              onClick={() => {
                setShowInvoiceTypeSelect(false)
                setShowInvoiceForm(true)
              }}
            >
              직접 입력
            </Button>
          </div>
          
          <div className="text-xs text-muted-foreground space-y-1">
            <p>※ 자동생성: 수 발주 내역에서 불러오기</p>
            <p>※ 수기작성: 작업내용 직접 입력</p>
          </div>
        </div>
      </div>
    )
  }

  // 작업확인서 서명하기 화면 (발주자용)
  if (showSignaturePad && selectedWork) {
    const canvasRef = (canvas: HTMLCanvasElement | null) => {
      if (canvas && !signatureCanvas) {
        setSignatureCanvas(canvas)
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          ctx.strokeStyle = '#000000'
          ctx.lineWidth = 2
          ctx.lineCap = 'round'
        }
      }
    }

    const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
      setIsDrawing(true)
      const canvas = signatureCanvas
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      
      const rect = canvas.getBoundingClientRect()
      const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left
      const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top
      ctx.beginPath()
      ctx.moveTo(x, y)
    }

    const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
      if (!isDrawing || !signatureCanvas) return
      const ctx = signatureCanvas.getContext('2d')
      if (!ctx) return
      
      const rect = signatureCanvas.getBoundingClientRect()
      const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left
      const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top
      ctx.lineTo(x, y)
      ctx.stroke()
    }

    const stopDrawing = () => {
      setIsDrawing(false)
    }

    const clearSignature = () => {
      if (!signatureCanvas) return
      const ctx = signatureCanvas.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, signatureCanvas.width, signatureCanvas.height)
    }

    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => {
            setShowSignaturePad(false)
            setSelectedWork(null)
            setSignatureCanvas(null)
          }}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">작업확인서 서명하기</h1>
        </header>

        <div className="flex-1 overflow-y-auto pb-24">
          <div className="p-4 space-y-6">
            {/* 작업내용 */}
            <div>
              <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">작업내용</h3>
              <Card className="p-4 text-sm space-y-1">
                <p>장비정보: {selectedWork.equipment}</p>
                <p>작업일시: {selectedWork.workDate}</p>
                <p>현장주소: {selectedWork.address}</p>
                <p>작업일정: {selectedWork.schedule}</p>
                <p>작업내용: {selectedWork.workType}</p>
                <p>작업금액: {(selectedWork.amount / 10000).toLocaleString()}만원</p>
              </Card>
            </div>

            {/* 기사 정보 */}
            <div>
              <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">기사 정보</h3>
              <Card className="p-4 text-sm space-y-1">
                <p>작업기사: {selectedWork.operator}</p>
              </Card>
            </div>

            {/* 결재처 정보 */}
            <div>
              <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">결재처 정보</h3>
              <div className="space-y-3">
                <Input
                  placeholder="업체명(이름)"
                  value={signatureRequestData.clientName}
                  onChange={(e) => setSignatureRequestData({
                    ...signatureRequestData,
                    clientName: e.target.value
                  })}
                />
                <Input
                  placeholder="전화번호"
                  value={signatureRequestData.clientPhone}
                  onChange={(e) => setSignatureRequestData({
                    ...signatureRequestData,
                    clientPhone: e.target.value
                  })}
                />
              </div>
            </div>

            {/* 서명 */}
            <div>
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-semibold">서명</h3>
                <button 
                  onClick={clearSignature}
                  className="text-sm text-primary"
                >
                  지우기
                </button>
              </div>
              <div className="border border-border rounded-lg overflow-hidden bg-white">
                <canvas
                  ref={canvasRef}
                  width={320}
                  height={150}
                  className="w-full touch-none"
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                />
                <p className="text-center text-sm text-muted-foreground py-2 border-t border-border">
                  여기에 서명해 주세요
                </p>
              </div>
            </div>

            <p className="text-center text-sm">위와 같이 작업하였음을 확인함.</p>

            {/* 버튼 */}
            <div className="flex gap-3 pt-4">
              <Button 
                variant="outline" 
                className="flex-1 bg-transparent"
                onClick={() => {
                  setShowSignaturePad(false)
                  setSelectedWork(null)
                  setSignatureCanvas(null)
                }}
              >
                취소
              </Button>
              <Button
                className="flex-1"
                disabled={!signatureRequestData.clientName || !signatureRequestData.clientPhone}
                onClick={() => {
                  if (selectedWork) {
                    // 서명 이미지 저장
                    const signatureImage = signatureCanvas?.toDataURL() || ""
                    
                    // 작업 상태를 서명완료로 변경
                    setCompletedWorks(prev => 
                      prev.map(w => 
                        w.id === selectedWork.id 
                          ? { ...w, signed: true }
                          : w
                      )
                    )
                    
                    // 서명 데이터 저장
                    setSignedWorkData(prev => ({
                      ...prev,
                      [selectedWork.id]: {
                        clientName: signatureRequestData.clientName,
                        clientPhone: signatureRequestData.clientPhone,
                        signatureImage: signatureImage,
                        signedDate: new Date().toLocaleString('ko-KR')
                      }
                    }))

                    // 수주자에게 서명 완료 알림 전송 (workConfirmationData 포함)
                    if (pendingSignatureNotification) {
                      const notif = pendingSignatureNotification as Record<string, any>
                      const contractorId = notif.senderId || notif.data?.contractorId || ""
                      const orderId = notif.orderId || notif.data?.orderId || ""
                      const wcData = notif.workConfirmationData || notif.data?.workConfirmationData

                      if (contractorId && orderId) {
                        // TODO: Replace NotificationService.sendConfirmationSigned with API call
                        console.log("TODO: sendConfirmationSigned via API", {
                          contractorId,
                          orderId,
                          dayIndex: wcData?.dayIndex || 1,
                          amount: selectedWork.amount || 0,
                          workDayId: wcData?.workDayId || selectedWork.id,
                          totalPrice: selectedWork.amount || 0,
                          payerInfo: {
                            companyName: signatureRequestData.clientName,
                            phone: signatureRequestData.clientPhone,
                          },
                          workDayDate: selectedWork.workDate || "",
                          workTime: wcData?.workTime || "하루",
                          unitPrice: wcData?.unitPrice || 0,
                          nightExtension: wcData?.nightExtension || 0,
                          signatureImage: signatureImage,
                        })

                        // TODO: Work day confirmation update via API
                        // Previously used useOrderStore.getState().updateWorkDayConfirmation
                        console.log("Work day confirmation update:", {
                          orderId,
                          workDayId: wcData?.workDayId || selectedWork.id,
                          signatureImage,
                          payerInfo: {
                            companyName: signatureRequestData.clientName,
                            phone: signatureRequestData.clientPhone,
                          },
                          signedAt: new Date().toISOString(),
                        })
                      }
                    }
                  }
                  alert("작업확인서가 서명되었습니다.")
                  setShowSignaturePad(false)
                  setSelectedWork(null)
                  setPendingSignatureNotification(null)
                  setSignatureCanvas(null)
                  setSignatureRequestData({
                    clientName: "",
                    clientPhone: "",
                    signature: "",
                  })
                }}
              >
                확인
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 전자작업확인서 요청 팝업
  if (showSignatureRequest && selectedWork) {
    const canvasRef = (canvas: HTMLCanvasElement | null) => {
      if (canvas && !signatureCanvas) {
        setSignatureCanvas(canvas)
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          ctx.strokeStyle = '#000000'
          ctx.lineWidth = 2
          ctx.lineCap = 'round'
        }
      }
    }

    const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
      setIsDrawing(true)
      const canvas = signatureCanvas
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      
      const rect = canvas.getBoundingClientRect()
      const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left
      const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top
      ctx.beginPath()
      ctx.moveTo(x, y)
    }

    const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
      if (!isDrawing || !signatureCanvas) return
      const ctx = signatureCanvas.getContext('2d')
      if (!ctx) return
      
      const rect = signatureCanvas.getBoundingClientRect()
      const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left
      const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top
      ctx.lineTo(x, y)
      ctx.stroke()
    }

    const stopDrawing = () => {
      setIsDrawing(false)
    }

    const clearSignature = () => {
      if (!signatureCanvas) return
      const ctx = signatureCanvas.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, signatureCanvas.width, signatureCanvas.height)
    }

    return (
<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
  <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
  <div className="flex-1 overflow-y-auto p-6">
  <h2 className="text-lg font-bold text-center mb-6">전자작업확인서 요청</h2>
            
            {/* 결재처 정보 */}
            <div className="mb-6">
              <h3 className="font-semibold mb-3">결재처 정보</h3>
              <div className="space-y-3">
                <Input
                  placeholder="업체명(이름)"
                  value={signatureRequestData.clientName}
                  onChange={(e) => setSignatureRequestData({
                    ...signatureRequestData,
                    clientName: e.target.value
                  })}
                />
                <Input
                  placeholder="전화번호"
                  value={signatureRequestData.clientPhone}
                  onChange={(e) => setSignatureRequestData({
                    ...signatureRequestData,
                    clientPhone: e.target.value
                  })}
                />
              </div>
            </div>

            {/* 서명 */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-semibold">서명</h3>
                <button 
                  onClick={clearSignature}
                  className="text-sm text-primary"
                >
                  지우기
                </button>
              </div>
              <div className="border border-border rounded-lg overflow-hidden bg-white">
                <canvas
                  ref={canvasRef}
                  width={280}
                  height={120}
                  className="w-full touch-none"
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                />
                <p className="text-center text-sm text-muted-foreground py-2 border-t border-border">
                  여기에 서명해 주세요
                </p>
              </div>
            </div>

            <p className="text-center text-sm mb-6">위와 같이 작업하였음을 확인함.</p>

            {/* 버튼 */}
            <div className="flex gap-3">
              <Button 
                variant="outline" 
                className="flex-1 bg-transparent"
                onClick={() => {
                  setShowSignatureRequest(false)
                  setSelectedWork(null)
                  setSignatureCanvas(null)
                  setSignatureRequestData({
                    clientName: "",
                    clientPhone: "",
                    signature: "",
                  })
                }}
              >
                취소
              </Button>
              <Button 
                className="flex-1"
                disabled={!signatureRequestData.clientName || !signatureRequestData.clientPhone}
                onClick={() => {
                  if (selectedWork) {
                    setCompletedWorks(prev => 
                      prev.map(w => 
                        w.id === selectedWork.id 
                          ? { 
                              ...w, 
                              signatureRequested: true, 
                              clientName: signatureRequestData.clientName,
                              clientPhone: signatureRequestData.clientPhone
                            }
                          : w
                      )
                    )
                  }
                  alert("전자작업확인서 요청이 전송되었습니다.")
                  setShowSignatureRequest(false)
                  setSelectedWork(null)
                  setSignatureCanvas(null)
                  setSignatureRequestData({
                    clientName: "",
                    clientPhone: "",
                    signature: "",
                  })
                }}
              >
                전송하기
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 확인서 보기 모달
  if (showSignedConfirmation && selectedWork) {
    const signedData = signedWorkData[selectedWork.id]
    
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => {
            setShowSignedConfirmation(false)
            setSelectedWork(null)
          }}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">작업확인서</h1>
        </header>

        <div className="flex-1 overflow-y-auto pb-24">
          <div className="p-4 space-y-6">
            {/* 작업내용 */}
            <div>
              <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">작업내용</h3>
              <Card className="p-4 text-sm space-y-1">
                <p>장비정보: {selectedWork.equipment}</p>
                <p>작업일시: {selectedWork.workDate}</p>
                <p>현장주소: {selectedWork.address}</p>
                <p>작업일정: {selectedWork.schedule}</p>
                <p>작업내용: {selectedWork.workType}</p>
                <p>작업금액: {(selectedWork.amount / 10000).toLocaleString()}만원</p>
              </Card>
            </div>

            {/* 기사 정보 */}
            <div>
              <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">기사 정보</h3>
              <Card className="p-4 text-sm space-y-1">
                <p>작업기사: {selectedWork.operator}</p>
              </Card>
            </div>

            {/* 결재처 정보 */}
            <div>
              <h3 className="font-semibold mb-3 border-l-4 border-primary pl-2">결재처 정보</h3>
              <Card className="p-4 text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">업체명(이름)</span>
                  <span>{signedData?.clientName || selectedWork.clientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">전화번호</span>
                  <span>{signedData?.clientPhone || selectedWork.clientPhone}</span>
                </div>
              </Card>
            </div>

            {/* 서명 */}
            <div>
              <h3 className="font-semibold mb-3">서명</h3>
              <Card className="p-4">
                <div className="border border-border rounded-lg bg-white h-32 flex items-center justify-center">
                  {signedData?.signatureImage ? (
                    <img src={signedData.signatureImage || "/placeholder.svg"} alt="서명" className="max-h-full" />
                  ) : (
                    <p className="text-muted-foreground text-sm">서명 이미지</p>
                  )}
                </div>
                {signedData?.signedDate && (
                  <p className="text-xs text-muted-foreground mt-2 text-right">
                    서명일시: {signedData.signedDate}
                  </p>
                )}
              </Card>
            </div>

            <p className="text-center text-sm font-medium">위와 같이 작업하였음을 확인함.</p>
            
            <Badge className="w-full justify-center py-2 bg-green-100 text-green-700">
              서명 완료
            </Badge>
          </div>
        </div>
      </div>
    )
  }

  // 전자작업확인서 목록 화면
  if (showWorkConfirmation) {
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => setShowWorkConfirmation(false)}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">전자작업 확인서</h1>
        </header>

        <div className="flex-1 overflow-y-auto pb-24">
          <div className="p-4">
            <p className="text-sm text-muted-foreground mb-4">완료된 작업 목록에서 서명 요청을 보내세요.</p>
            
            <div className="space-y-3">
              {completedWorks.map((work) => (
                <Card key={work.id} className="p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-medium">{work.workType}</p>
                      <p className="text-sm text-muted-foreground">{work.workDate}</p>
                    </div>
                    {work.signed ? (
                      <Badge className="bg-green-100 text-green-700">서명완료</Badge>
                    ) : work.signatureRequested ? (
                      <Badge className="bg-blue-100 text-blue-700">요청완료</Badge>
                    ) : (
                      <Badge variant="outline">미요청</Badge>
                    )}
                  </div>
                  <div className="text-sm space-y-1 text-muted-foreground mb-3">
                    <p>작업기사: {work.operator}</p>
                    <p>장비: {work.equipment}</p>
                    <p>금액: {(work.amount / 10000).toLocaleString()}만원</p>
                    {work.signatureRequested && !work.signed && (
                      <p>발주처: {work.clientName} ({work.clientPhone})</p>
                    )}
                  </div>
                  
                  {/* 미요청 상태: 서명 요청하기 버튼 */}
                  {!work.signatureRequested && !work.signed && (
                    <Button 
                      size="sm" 
                      className="w-full"
                      onClick={() => {
                        setSelectedWork(work)
                        setShowSignatureRequest(true)
                      }}
                    >
                      서명 요청하기
                    </Button>
                  )}
                  
                  {/* 요청완료 상태: 요청취소 버튼 */}
                  {work.signatureRequested && !work.signed && (
                    <Button 
                      size="sm" 
                      variant="outline"
                      className="w-full bg-transparent"
                      onClick={() => {
                        setCompletedWorks(prev => 
                          prev.map(w => 
                            w.id === work.id 
                              ? { ...w, signatureRequested: false, clientName: "", clientPhone: "" }
                              : w
                          )
                        )
                        alert("서명 요청이 취소되었습니다.")
                      }}
                    >
                      요청취소
                    </Button>
                  )}
                  
                  {/* 서명완료 상태: 확인서 보기 버튼 */}
                  {work.signed && (
                    <Button 
                      size="sm" 
                      variant="secondary"
                      className="w-full"
                      onClick={() => {
                        setSelectedWork(work)
                        setShowSignedConfirmation(true)
                      }}
                    >
                      확인서 보기
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 발주자용 서명완료 전자작업확인서 목록 화면
  if (showSignedConfirmationList) {
    // 모든 주문에서 서명완료된 workDay들 찾기
    const signedConfirmations: { order: MyOrder; workDay: WorkDay }[] = []
    
    // order.workDays에서 직접 서명된 확인서 찾기
    myOrders.forEach(order => {
      const orderAny = order as any
      const orderWorkDays: WorkDay[] = orderAny.workDays || []
      orderWorkDays.forEach((wd: WorkDay) => {
        if (wd.workConfirmation?.signatureImage) {
          signedConfirmations.push({ order: orderAny as MyOrder, workDay: wd })
        }
      })
    })
    
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => {
            setShowSignedConfirmationList(false)
            setSelectedSignedOrder(null)
            setSelectedSignedWorkDay(null)
          }}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">전자작업확인서</h1>
        </header>

        <div className="flex-1 overflow-y-auto pb-24">
          <div className="p-4">
            <p className="text-sm text-muted-foreground mb-4">
              서명이 완료된 전자작업확인서 목록입니다.
            </p>
            
            {signedConfirmations.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FileCheck className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>서명 완료된 작업확인서가 없습니다.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {signedConfirmations.map(({ order, workDay }) => {
                  const oAny = order as any
                  return (
                  <Card key={`${order.id}-${workDay.id}`} className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-medium">{order.equipment} {oAny.tonnage}</p>
                        <p className="text-sm text-muted-foreground">{order.workDate} ({oAny.workDay})</p>
                      </div>
                      <Badge className="bg-green-100 text-green-700">서명완료</Badge>
                    </div>
                    <div className="text-sm space-y-1 text-muted-foreground mb-3">
                      <p>현장: {order.location}</p>
                      <p>수주자: {oAny.assignedTo || order.contractorName}</p>
                      <p>작업일차: {workDay.dayNumber}일차</p>
                      <p>서명일: {new Date(workDay.workConfirmation!.signedAt!).toLocaleString('ko-KR')}</p>
                    </div>
                    
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="flex-1 bg-transparent"
                        onClick={() => {
                          setSelectedSignedOrder(order)
                          setSelectedSignedWorkDay(workDay)
                        }}
                      >
                        확인서 보기
                      </Button>
                      <Button 
                        size="sm" 
                        className="flex-1"
                        onClick={() => {
                          // PDF 다운로드 생성
                          const confirmation = workDay.workConfirmation!
                          const pdfContent = `
전자작업확인서

작업일: ${order.workDate} (${oAny.workDay})
장비: ${order.equipment} ${oAny.tonnage}
현장: ${order.location}
수주자: ${oAny.assignedTo || order.contractorName}
작업일차: ${workDay.dayNumber}일차
작업내용: ${confirmation.workRecord || "-"}

지불자 정보
업체명: ${confirmation.payerInfo?.companyName}
연락처: ${confirmation.payerInfo?.phone}

서명일시: ${new Date(confirmation.signedAt!).toLocaleString('ko-KR')}
                          `.trim()

                          const blob = new Blob([pdfContent], { type: 'text/plain' })
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = `전자작업확인서_${order.workDate}_${workDay.dayNumber}일차.txt`
                          document.body.appendChild(a)
                          a.click()
                          document.body.removeChild(a)
                          URL.revokeObjectURL(url)

                          alert("전자작업확인서가 다운로드되었습니다.")
                        }}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        PDF 다운로드
                      </Button>
                    </div>
                  </Card>
                  )
                })}
              </div>
            )}
          </div>
        </div>
        
        {/* 확인서 상세 보기 모달 */}
        {selectedSignedOrder && selectedSignedWorkDay && (() => {
          const ssOAny = selectedSignedOrder as any
          const ssWAny = selectedSignedWorkDay as any
          return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" onClick={() => {
              setSelectedSignedOrder(null)
              setSelectedSignedWorkDay(null)
            }} />
            <div className="relative bg-card rounded-2xl w-full max-w-md max-h-[80vh] overflow-y-auto">
              <div className="p-4 border-b border-border">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">전자작업확인서</h2>
                  <button onClick={() => {
                    setSelectedSignedOrder(null)
                    setSelectedSignedWorkDay(null)
                  }}>
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-4">
                {/* 작업내용 */}
                <div>
                  <h3 className="font-semibold mb-2 border-l-4 border-primary pl-2">작업내용</h3>
                  <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">장비정보</span>
                      <span>{selectedSignedOrder.equipmentType === "sky" ? "스카이" : "사다리"}/{ssOAny.tonnage}{ssOAny.length ? `/${ssOAny.length}` : ""}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">작업일시</span>
                      <span>{selectedSignedOrder.workDate} ({ssOAny.workDay})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">현장주소</span>
                      <span className="text-right max-w-[180px] truncate">{selectedSignedOrder.location || ssOAny.siteAddress}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">작업일정</span>
                      <span>{selectedSignedOrder.workDuration || ssWAny.workTime || "-"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">작업일차</span>
                      <span>{selectedSignedWorkDay.dayNumber}일차</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">작업내용</span>
                      <span className="text-right max-w-[180px]">{ssOAny.workContent || selectedSignedWorkDay.workConfirmation?.workRecord || "-"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">작업금액</span>
                      <span>{((selectedSignedWorkDay.workConfirmation?.unitPrice || 0) * 10000 + (selectedSignedWorkDay.workConfirmation?.nightExtension || 0) * 10000).toLocaleString()}원</span>
                    </div>
                    {ssOAny.paymentType && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">결제방법</span>
                        <span>{ssOAny.paymentType}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 기사 정보 */}
                <div>
                  <h3 className="font-semibold mb-2 border-l-4 border-primary pl-2">기사 정보</h3>
                  <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">작업기사</span>
                      <span>{ssOAny.assignedTo || selectedSignedOrder.contractorName || "-"}</span>
                    </div>
                  </div>
                </div>

                {/* 결재처 정보 */}
                <div>
                  <h3 className="font-semibold mb-2 border-l-4 border-primary pl-2">결재처 정보</h3>
                  <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">업체명</span>
                      <span>{selectedSignedWorkDay.workConfirmation?.payerInfo?.companyName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">연락처</span>
                      <span>{selectedSignedWorkDay.workConfirmation?.payerInfo?.phone}</span>
                    </div>
                  </div>
                </div>

                {/* 서명 */}
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">서명</h3>
                  <div className="bg-muted/50 rounded-lg p-3">
                    {selectedSignedWorkDay.workConfirmation?.signatureImage ? (
                      <img
                        src={selectedSignedWorkDay.workConfirmation.signatureImage || "/placeholder.svg"}
                        alt="서명"
                        className="w-full h-24 object-contain"
                      />
                    ) : (
                      <div className="text-center py-4 text-muted-foreground">서명 이미지 없음</div>
                    )}
                    <p className="text-xs text-muted-foreground text-center mt-2">
                      서명일시: {new Date(selectedSignedWorkDay.workConfirmation!.signedAt!).toLocaleString('ko-KR')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-border">
                <Button
                  className="w-full"
                  onClick={() => {
                    const confirmation = selectedSignedWorkDay.workConfirmation!
                    const pdfContent = `
전자작업확인서

작업일: ${selectedSignedOrder.workDate} (${ssOAny.workDay})
장비: ${selectedSignedOrder.equipment} ${ssOAny.tonnage}
현장: ${selectedSignedOrder.location}
수주자: ${ssOAny.assignedTo || selectedSignedOrder.contractorName}
작업일차: ${selectedSignedWorkDay.dayNumber}일차
작업내용: ${confirmation.workRecord || "-"}

지불자 정보
업체명: ${confirmation.payerInfo?.companyName}
연락처: ${confirmation.payerInfo?.phone}

서명일시: ${new Date(confirmation.signedAt!).toLocaleString('ko-KR')}
                    `.trim()
                    
                    const blob = new Blob([pdfContent], { type: 'text/plain' })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = `전자작업확인서_${selectedSignedOrder.workDate}_${selectedSignedWorkDay.dayNumber}일차.txt`
                    document.body.appendChild(a)
                    a.click()
                    document.body.removeChild(a)
                    URL.revokeObjectURL(url)
                    
                    alert("전자작업확인서가 다운로드되었습니다.")
                  }}
                >
                  <Download className="w-4 h-4 mr-2" />
                  PDF 다운로드
                </Button>
              </div>
            </div>
          </div>
          )
        })()}
      </div>
    )
  }

  // 정회원 멤버십 관리 화면
  if (showMembershipManagement) {
    return (
      <div className="flex flex-col h-full bg-background">
        {/* 헤더 */}
        <header className="flex items-center gap-3 p-4 border-b border-border bg-card">
          <button onClick={() => setShowMembershipManagement(false)}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-semibold">정회원 멤버십 관리</h1>
        </header>

        <div className="flex-1 overflow-y-auto">
          {/* 현재 회원 상태 표시 */}
          <div className={cn(
            "p-4 border-b-4",
            isPremiumMember ? "bg-gradient-to-r from-amber-50 to-amber-100 border-amber-400" : "bg-gray-50 border-gray-300"
          )}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {isPremiumMember ? (
                  <div className="w-12 h-12 rounded-full bg-amber-500 flex items-center justify-center">
                    <Crown className="w-6 h-6 text-white" />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gray-400 flex items-center justify-center">
                    <User className="w-6 h-6 text-white" />
                  </div>
                )}
                <div>
                  <p className="font-semibold text-lg">{user?.name || "회원"}</p>
                  <div className="flex items-center gap-2">
                    <Badge className={cn(
                      "text-sm",
                      isPremiumMember 
                        ? "bg-amber-500 text-white hover:bg-amber-600" 
                        : "bg-gray-400 text-white hover:bg-gray-500"
                    )}>
                      {isPremiumMember ? "정회원" : "준회원"}
                    </Badge>
                    {isPremiumMember && membershipInfo.endDate && (
                      <span className="text-xs text-amber-700">
                        ~{membershipInfo.endDate}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {isPremiumMember && membershipInfo.endDate && (
                <div className="text-right">
                  <p className="text-2xl font-bold text-amber-600">
                    {Math.max(0, Math.ceil((new Date(membershipInfo.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))}
                  </p>
                  <p className="text-xs text-amber-700">일 남음</p>
                </div>
              )}
            </div>
          </div>

          {/* 정회원 혜택 정보 */}
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              정회원 혜택
            </h2>
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
                <Bell className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-amber-900">최신 발주정보 우선 알림</p>
                  <p className="text-sm text-amber-700">새로운 발주가 등록되면 일반 회원보다 먼저 알림을 받습니다.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
                <Zap className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-amber-900">매칭 우선권 제공</p>
                  <p className="text-sm text-amber-700">동일 조건 매칭 시 정회원에게 우선 매칭 기회가 제공됩니다.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
                <Award className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-amber-900">정회원 전용 배지</p>
                  <p className="text-sm text-amber-700">프로필에 정회원 배지가 표시되어 신뢰도가 높아집니다.</p>
                </div>
              </div>
            </div>
          </div>

          {/* 정회원 결제하기 (비회원인 경우) */}
          {!isPremiumMember && (
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold text-lg mb-4">정회원 결제하기</h2>
              <div className="space-y-3">
                <button 
                  onClick={() => {
                    if (confirm("매월 결제 (3만원/월)로 정회원 가입하시겠습니까?")) {
                      const { setPremiumStatus, addPaymentLog } = ({ /* TODO: Member store API not yet implemented */ } as Record<string, (...args: unknown[]) => void>)
                      const startDate = new Date().toISOString().split('T')[0]
                      const endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
                      
                      if (user?.id) {
                        const { setPremiumStatus: setPremium, addPaymentLog } = ({ /* TODO: Member store API not yet implemented */ } as Record<string, (...args: unknown[]) => void>)
                        setPremium(user.id, {
                          isPremium: true,
                          startDate,
                          endDate,
                          plan: "monthly"
                        })
                        addPaymentLog({
                          memberId: user.id,
                          memberName: user.name,
                          type: "payment",
                          plan: "monthly",
                          amount: 30000,
                          paymentMethod: "card",
                        })
                      }
                      alert("정회원 가입이 완료되었습니다!")
                    }
                  }}
                  className="w-full p-4 border-2 border-primary rounded-xl hover:bg-primary/5 transition-colors"
                >
                  <div className="flex justify-between items-center">
                    <div className="text-left">
                      <p className="font-semibold text-lg">매월 결제</p>
                      <p className="text-sm text-muted-foreground">매월 자동결제</p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-primary">3만원</p>
                      <p className="text-sm text-muted-foreground">/월</p>
                    </div>
                  </div>
                </button>
                
                <button 
                  onClick={() => {
                    if (confirm("1년 결제 (12만원/년, 월 1만원)로 정회원 가입하시겠습니까?\n\n연간 24만원 절약!")) {
                      const { setPremiumStatus, addPaymentLog } = ({ /* TODO: Member store API not yet implemented */ } as Record<string, (...args: unknown[]) => void>)
                      const startDate = new Date().toISOString().split('T')[0]
                      const endDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
                      
                      if (user?.id) {
                        const { setPremiumStatus: setPremium, addPaymentLog } = ({ /* TODO: Member store API not yet implemented */ } as Record<string, (...args: unknown[]) => void>)
                        setPremium(user.id, {
                          isPremium: true,
                          startDate,
                          endDate,
                          plan: "yearly"
                        })
                        addPaymentLog({
                          memberId: user.id,
                          memberName: user.name,
                          type: "payment",
                          plan: "yearly",
                          amount: 120000,
                          paymentMethod: "card",
                        })
                      }
                      alert("정회원 가입이 완료되었습니다!")
                    }
                  }}
                  className="w-full p-4 border-2 border-amber-500 bg-amber-50 rounded-xl hover:bg-amber-100 transition-colors relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 bg-amber-500 text-white text-xs px-2 py-1 rounded-bl-lg font-medium">
                    67% 할인
                  </div>
                  <div className="flex justify-between items-center">
                    <div className="text-left">
                      <p className="font-semibold text-lg">1년 결제</p>
                      <p className="text-sm text-amber-700">월 1만원 (연 24만원 절약)</p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-amber-600">12만원</p>
                      <p className="text-sm text-muted-foreground">/년</p>
                    </div>
                  </div>
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-3 text-center">
                결제 수단: 카드결제
              </p>
            </div>
          )}

          {/* 정회원인 경우 - 회원 정보 표시 */}
          {isPremiumMember && (
            <>
              {/* 정회원 기간 정보 */}
              <div className="p-4 border-b border-border">
                <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary" />
                  정회원 기간
                </h2>
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm text-muted-foreground">현재 플랜</span>
                    <span className="font-semibold text-primary">
                      {membershipInfo.plan === "yearly" ? "1년 정회원" : "월간 정회원"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm text-muted-foreground">시작일</span>
                    <span className="font-medium">{membershipInfo.startDate}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">종료일</span>
                    <span className="font-medium">{membershipInfo.endDate}</span>
                  </div>
                  {/* 남은 기간 표시 */}
                  <div className="mt-4 pt-3 border-t border-primary/20">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">남은 기간</span>
                      <span className="font-semibold text-primary">
                        {Math.max(0, Math.ceil((new Date(membershipInfo.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))}일
                      </span>
                    </div>
                  </div>
                </div>
                
                {/* 연장 버튼 */}
                <Button 
                  className="w-full mt-4"
                  onClick={() => {
                    if (confirm("정회원 기간을 연장하시겠습니까?")) {
                      const { setPremiumStatus: setPremium, addPaymentLog } = ({ /* TODO: Member store API not yet implemented */ } as Record<string, (...args: unknown[]) => void>)
                      const newEndDate = new Date(membershipInfo.endDate)
                      newEndDate.setFullYear(newEndDate.getFullYear() + 1)
                      
                      if (user?.id) {
                        setPremium(user.id, {
                          isPremium: true,
                          startDate: membershipInfo.startDate,
                          endDate: newEndDate.toISOString().split('T')[0],
                          plan: "yearly"
                        })
                        addPaymentLog({
                          memberId: user.id,
                          memberName: user.name,
                          type: "payment",
                          plan: "yearly",
                          amount: 120000,
                          paymentMethod: "card",
                        })
                      }
                      
                      alert("정회원 기간이 1년 연장되었습니다!")
                    }
                  }}
                >
                  정회원 연장하기
                </Button>
              </div>

              {/* 결제/변경 로그 */}
              <div className="p-4 pb-24">
                <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-primary" />
                  이용 내역
                </h2>
                <div className="space-y-3">
                  {membershipPaymentLogs.length > 0 ? (
                    membershipPaymentLogs.map((log) => (
                      <div key={log.id} className={cn(
                        "p-3 rounded-lg border",
                        log.type === "admin_cancel" ? "bg-red-50 border-red-200" : 
                        log.type === "admin_grant" ? "bg-green-50 border-green-200" : 
                        "bg-muted/30 border-border"
                      )}>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">
                              {log.type === "payment" ? (log.plan === "yearly" ? "1년 결제" : "월간 결제") :
                               log.type === "admin_grant" ? "관리자 부여" :
                               log.type === "admin_cancel" ? "관리자 취소" : log.plan}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(log.createdAt || log.date).toLocaleDateString('ko-KR')} |
                              {log.paymentMethod === "card" ? " 카드결제" : " 관리자"}
                            </p>
                            {log.cancelReason && (
                              <p className="text-xs text-red-600 mt-1">사유: {log.cancelReason}</p>
                            )}
                          </div>
                          <div className="text-right">
                            {log.amount > 0 ? (
                              <p className="font-semibold">{(log.amount / 10000).toLocaleString()}만원</p>
                            ) : (
                              <Badge variant="outline" className={cn(
                                log.type === "admin_grant" ? "bg-green-100 text-green-700" :
                                log.type === "admin_cancel" ? "bg-red-100 text-red-700" : ""
                              )}>
                                {log.type === "admin_grant" ? "부여" : log.type === "admin_cancel" ? "취소" : "-"}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center py-4 text-muted-foreground text-sm">이용 내역이 없습니다.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  // 계좌 등록 화면
  if (showAccountRegistration) {
    const currentImage = accountImage || savedAccount?.image
    const currentData = accountImage ? accountData : (savedAccount ? {
      bankName: savedAccount.bankName,
      accountNumber: savedAccount.accountNumber,
      accountHolder: savedAccount.accountHolder,
    } : accountData)
    
    const canSaveAccount = currentData.bankName && 
      currentData.accountNumber && 
      currentData.accountHolder

    const handleAccountFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']
        if (!validTypes.includes(file.type)) {
          alert('JPG 또는 PDF 파일만 업로드 가능합니다.')
          return
        }

// 추출 시작
        setIsExtractingAccount(true)
        
        // 이미지를 base64로 변환
        const reader = new FileReader()
        reader.onload = async (event) => {
          const base64Data = event.target?.result as string
          
          if (file.type.startsWith('image/')) {
            setAccountImage(base64Data)
          } else {
            setAccountImage('pdf')
          }
          
          try {
            // OCR API 호출
            const response = await fetch('/api/ocr/extract', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                imageBase64: base64Data,
                type: 'bank'
              })
            })
            
            const result = await response.json()
            
if (result.success && result.data) {
  setAccountData({
  bankName: result.data.bankName || "",
  accountNumber: result.data.accountNumber || "",
  accountHolder: result.data.accountHolder || "",
  })
  // API 응답 메시지 표시 (부분 추출 안내 포함)
  alert(result.message || "정보를 확인해주세요.")
  } else {
  alert(result.message || "정보 추출에 실패했습니다.\n직접 입력해주세요.")
  }
          } catch (error) {
            console.error("OCR error:", error)
            alert("정보 추출에 실패했습니다.\n직접 입력해주세요.")
          } finally {
            setIsExtractingAccount(false)
          }
        }
        reader.readAsDataURL(file)
      }
    }

    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => {
            setShowAccountRegistration(false)
            setAccountImage(null)
            setAccountData({
              bankName: "",
              accountNumber: "",
              accountHolder: "",
            })
          }}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">계좌 등록</h1>
        </header>

        <div className="flex-1 overflow-y-auto pb-24">
          <div className="p-4">
            <p className="text-sm text-muted-foreground mb-4">통장 사본</p>
            
            <input
              type="file"
              id="account-upload"
              accept=".jpg,.jpeg,.png,.pdf"
              onChange={handleAccountFileSelect}
              className="hidden"
            />
            
<label
              htmlFor="account-upload"
              className="block w-full aspect-[4/3] border-2 border-dashed border-border rounded-lg cursor-pointer bg-muted/30 hover:bg-muted/50 transition-colors mb-6 overflow-hidden"
            >
              {isExtractingAccount ? (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <p className="text-sm text-primary font-medium">정보 추출 중...</p>
                    <p className="text-xs text-muted-foreground mt-1">잠시만 기다려주세요</p>
                  </div>
                </div>
              ) : currentImage ? (
                currentImage === 'pdf' ? (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="text-center">
                      <FileText className="w-16 h-16 text-red-500 mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">PDF 파일 업로드됨</p>
                      <p className="text-xs text-primary mt-1">클릭하여 변경</p>
                    </div>
                  </div>
                ) : (
                  <div className="relative w-full h-full">
                    <img
                      src={currentImage || "/placeholder.svg"}
                      alt="통장 사본"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute bottom-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                      클릭하여 변경
                    </div>
                  </div>
                )
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="text-center">
                    <Plus className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">JPG 또는 PDF 파일</p>
                    <p className="text-xs text-primary mt-1">업로드 시 자동으로 정보 추출</p>
                  </div>
                </div>
              )}
            </label>

            {(currentImage || savedAccount) && (
              <Card className="p-4">
                <div className="space-y-4">
                  <div className="flex justify-between items-center py-2 border-b border-border">
                    <span className="text-muted-foreground">은행</span>
                    <Input
                      value={accountImage ? accountData.bankName : (savedAccount?.bankName || "")}
                      onChange={(e) => setAccountData({
                        ...accountData,
                        bankName: e.target.value
                      })}
                      placeholder="은행명 입력"
                      className="w-40 text-right border-0 h-auto p-0 focus-visible:ring-0"
                      readOnly={!accountImage && !!savedAccount}
                    />
                  </div>

                  <div className="flex justify-between items-center py-2 border-b border-border">
                    <span className="text-muted-foreground">계좌번호</span>
                    <Input
                      value={accountImage ? accountData.accountNumber : (savedAccount?.accountNumber || "")}
                      onChange={(e) => setAccountData({
                        ...accountData,
                        accountNumber: e.target.value
                      })}
                      placeholder="계좌번호 입력"
                      className="w-40 text-right border-0 h-auto p-0 focus-visible:ring-0"
                      readOnly={!accountImage && !!savedAccount}
                    />
                  </div>

                  <div className="flex justify-between items-center py-2">
                    <span className="text-muted-foreground">예금주명</span>
                    <Input
                      value={accountImage ? accountData.accountHolder : (savedAccount?.accountHolder || "")}
                      onChange={(e) => setAccountData({
                        ...accountData,
                        accountHolder: e.target.value
                      })}
                      placeholder="예금주명 입력"
                      className="w-40 text-right border-0 h-auto p-0 focus-visible:ring-0"
                      readOnly={!accountImage && !!savedAccount}
                    />
                  </div>
                </div>

                {accountImage ? (
                  <Button 
                    className="w-full mt-6"
                    disabled={!canSaveAccount}
                    onClick={() => {
                      setSavedAccount({
                        image: accountImage,
                        bankName: accountData.bankName,
                        accountNumber: accountData.accountNumber,
                        accountHolder: accountData.accountHolder,
                      })
                      alert("계좌가 등록되었습니다.")
                      setShowAccountRegistration(false)
                      setAccountImage(null)
                      setAccountData({
                        bankName: "",
                        accountNumber: "",
                        accountHolder: "",
                      })
                    }}
                  >
                    저장
                  </Button>
                ) : savedAccount && (
                  <Button 
                    variant="destructive"
                    className="w-full mt-6"
                    onClick={() => {
                      setSavedAccount(null)
                      alert("계좌가 삭제되었습니다.")
                    }}
                  >
                    삭제
                  </Button>
                )}
              </Card>
            )}
          </div>
        </div>
      </div>
    )
  }

// 사업자등록증 등록 화면
  if (showBusinessRegistration) {
  // 필수 필드: 사업자등록번호, 상호, 대표자명, 이메일
  const requiredFields = {
    registrationNumber: !!businessRegistrationData.registrationNumber,
    businessName: !!businessRegistrationData.businessName,
    representativeName: !!businessRegistrationData.representativeName,
    email: !!businessRegistrationData.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessRegistrationData.email),
  }
  const canSave = requiredFields.registrationNumber && 
  requiredFields.businessName && 
  requiredFields.representativeName &&
  requiredFields.email
  const missingFields = !requiredFields.email ? ["이메일"] : []

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) {
        // 파일 타입 검증
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']
        if (!validTypes.includes(file.type)) {
          alert('JPG 또는 PDF 파일만 업로드 가능합니다.')
          return
        }

        // 이미지를 base64로 변환하고 OCR API 호출
        const reader = new FileReader()
        reader.onload = async (event) => {
          const base64Data = event.target?.result as string
          
          if (file.type.startsWith('image/')) {
            setBusinessRegistrationImage(base64Data)
          } else {
            setBusinessRegistrationImage('pdf')
          }
          
          try {
            // OCR API 호출
            const response = await fetch('/api/ocr/extract', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                imageBase64: base64Data,
                type: 'business'
              })
            })
            
            const result = await response.json()
            
if (result.success && result.data) {
        setBusinessRegistrationData({
          registrationNumber: result.data.registrationNumber || "",
          businessName: result.data.businessName || "",
          representativeName: result.data.representativeName || "",
          address: result.data.address || "",
          email: "", // 이메일은 사업자등록증에 없으므로 직접 입력
          businessType: result.data.businessType || "",
          businessCategory: result.data.businessCategory || "",
        })
        // API 응답 메시지 표시
        alert(result.message || "사업자등록증 정보를 확인해주세요.\n이메일은 직접 입력해주세요.")
      } else {
        alert(result.message || "정보 추출에 실패했습니다.\n직접 입력해주세요.")
      }
          } catch (error) {
            console.error("OCR error:", error)
            alert("정보 추출에 실패했습니다.\n직접 입력해주세요.")
          }
        }
        reader.readAsDataURL(file)
      }
    }

    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
<button onClick={() => {
  // 업로드된 파일이 있고 필수 정보가 누락된 경우 경고
  if (businessRegistrationImage && !canSave) {
    const missing = []
    if (!requiredFields.registrationNumber) missing.push("사업자등록번호")
    if (!requiredFields.businessName) missing.push("상호")
    if (!requiredFields.representativeName) missing.push("대표자명")
    if (!requiredFields.email) missing.push("이메일")
    
    if (!confirm(`필수 입력 정보가 누락되었습니다.\n\n누락된 항목: ${missing.join(", ")}\n\n저장하지 않고 나가시겠습니까?`)) {
      return
    }
  }
  setShowBusinessRegistration(false)
  setBusinessRegistrationImage(null)
  setBusinessRegistrationData({
  registrationNumber: "",
  businessName: "",
  representativeName: "",
  address: "",
  email: "",
  businessType: "",
  businessCategory: "",
  })
  }}>
  <ChevronLeft className="w-6 h-6" />
  </button>
          <h1 className="font-semibold text-lg">사업자등록증 등록</h1>
        </header>

        <div className="flex-1 overflow-y-auto pb-24">
          <div className="p-4">
            <p className="text-sm text-muted-foreground mb-4">사업자등록증</p>
            
            {/* 숨겨진 파일 입력 */}
            <input
              type="file"
              id="business-reg-upload"
              accept=".jpg,.jpeg,.png,.pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
            
            {/* 이미지 업로드 영역 */}
            <label
              htmlFor="business-reg-upload"
              className="block w-full aspect-[4/3] border-2 border-dashed border-border rounded-lg cursor-pointer bg-muted/30 hover:bg-muted/50 transition-colors mb-6 overflow-hidden"
            >
              {businessRegistrationImage ? (
                businessRegistrationImage === 'pdf' ? (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="text-center">
                      <FileText className="w-16 h-16 text-red-500 mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">PDF 파일 업로드됨</p>
                      <p className="text-xs text-primary mt-1">클릭하여 변경</p>
                    </div>
                  </div>
                ) : (
                  <div className="relative w-full h-full">
                    <img 
                      src={businessRegistrationImage || "/placeholder.svg"} 
                      alt="사업자등록증" 
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute bottom-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                      클릭하여 변경
                    </div>
                  </div>
                )
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="text-center">
                    <Plus className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">JPG 또는 PDF 파일</p>
                  </div>
                </div>
              )}
            </label>

            {/* 추출된 정보 카드 - 이미지 업로드 후에만 표시 */}
            {businessRegistrationImage && (
              <Card className="p-4">
                <div className="space-y-4">
                  <div className="flex justify-between items-center py-2 border-b border-border">
                    <span className="text-muted-foreground">사업자등록번호</span>
                    <Input
                      value={businessRegistrationData.registrationNumber}
                      onChange={(e) => setBusinessRegistrationData({
                        ...businessRegistrationData,
                        registrationNumber: e.target.value
                      })}
                      placeholder="000-00-00000"
                      className="w-40 text-right border-0 h-auto p-0 focus-visible:ring-0"
                    />
                  </div>

                  <div className="flex justify-between items-center py-2 border-b border-border">
                    <span className="text-muted-foreground">상호</span>
                    <Input
                      value={businessRegistrationData.businessName}
                      onChange={(e) => setBusinessRegistrationData({
                        ...businessRegistrationData,
                        businessName: e.target.value
                      })}
                      placeholder="상호명 입력"
                      className="w-40 text-right border-0 h-auto p-0 focus-visible:ring-0"
                    />
                  </div>

                  <div className="flex justify-between items-center py-2 border-b border-border">
                    <span className="text-muted-foreground">대표자명</span>
                    <Input
                      value={businessRegistrationData.representativeName}
                      onChange={(e) => setBusinessRegistrationData({
                        ...businessRegistrationData,
                        representativeName: e.target.value
                      })}
                      placeholder="대표자명 입력"
                      className="w-40 text-right border-0 h-auto p-0 focus-visible:ring-0"
                    />
                  </div>

                  <div className="flex justify-between items-center py-2 border-b border-border">
                    <span className="text-muted-foreground">주소</span>
                    <Input
                      value={businessRegistrationData.address}
                      onChange={(e) => setBusinessRegistrationData({
                        ...businessRegistrationData,
                        address: e.target.value
                      })}
                      placeholder="주소 입력"
                      className="w-48 text-right border-0 h-auto p-0 focus-visible:ring-0"
                    />
                  </div>

<div className={`flex justify-between items-center py-2 border-b ${!requiredFields.email && businessRegistrationImage ? 'border-destructive bg-destructive/5 -mx-4 px-4' : 'border-border'}`}>
  <span className="text-muted-foreground flex items-center gap-1">
    E-mail
    <span className="text-destructive text-xs font-bold">*필수</span>
  </span>
  <Input
  value={businessRegistrationData.email}
  onChange={(e) => setBusinessRegistrationData({
  ...businessRegistrationData,
  email: e.target.value
  })}
  placeholder="이메일 입력"
  className={`w-40 text-right border-0 h-auto p-0 focus-visible:ring-0 ${!businessRegistrationData.email ? 'text-destructive placeholder:text-destructive/70' : 'text-primary'}`}
  />
  </div>
  {!requiredFields.email && businessRegistrationData.email && (
    <p className="text-xs text-destructive mt-1">올바른 이메일 형식을 입력해주세요</p>
  )}

                  <div className="flex justify-between items-center py-2 border-b border-border">
                    <span className="text-muted-foreground">업태</span>
                    <Input
                      value={businessRegistrationData.businessType}
                      onChange={(e) => setBusinessRegistrationData({
                        ...businessRegistrationData,
                        businessType: e.target.value
                      })}
                      placeholder="업태 입력"
                      className="w-40 text-right border-0 h-auto p-0 focus-visible:ring-0"
                    />
                  </div>

                  <div className="flex justify-between items-center py-2">
                    <span className="text-muted-foreground">종목</span>
                    <Input
                      value={businessRegistrationData.businessCategory}
                      onChange={(e) => setBusinessRegistrationData({
                        ...businessRegistrationData,
                        businessCategory: e.target.value
                      })}
                      placeholder="종목 입력"
                      className="w-40 text-right border-0 h-auto p-0 focus-visible:ring-0"
                    />
                  </div>
                </div>

{!canSave && businessRegistrationImage && (
  <div className="mt-4 p-3 bg-destructive/10 border border-destructive/30 rounded-lg">
    <p className="text-sm text-destructive font-medium flex items-center gap-2">
      <AlertCircle className="w-4 h-4" />
      필수 입력 정보를 모두 입력해주세요
    </p>
    <p className="text-xs text-destructive/80 mt-1 ml-6">
      {!requiredFields.email && "이메일은 필수 입력 항목입니다."}
    </p>
  </div>
)}

<Button 
  className="w-full mt-6"
  disabled={!canSave}
  onClick={() => {
  alert("사업자등록증이 저장되었습니다.")
  setShowBusinessRegistration(false)
  }}
  >
  저장
  </Button>
              </Card>
            )}
          </div>
        </div>
      </div>
    )
  }

  // 비밀번호 변경 화면
  if (showPasswordChange) {
    const isValidPassword = passwordForm.newPassword.length >= 10 && 
      /[a-zA-Z]/.test(passwordForm.newPassword) && 
      /[0-9]/.test(passwordForm.newPassword) && 
      /[!@#$%^&*(),.?":{}|<>]/.test(passwordForm.newPassword)
    const isPasswordMatch = passwordForm.newPassword === passwordForm.confirmPassword
    const canSubmit = passwordForm.currentPassword && isValidPassword && isPasswordMatch

    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => {
            setShowPasswordChange(false)
            setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })
          }}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">비밀번호 변경</h1>
        </header>

        <div className="flex-1 p-6">
          <h2 className="text-2xl font-bold mb-2">비밀번호 재설정하기</h2>
          <p className="text-muted-foreground mb-8">새로운 비밀번호를 입력해주세요.</p>

          <div className="space-y-6">
            {/* 현재 비밀번호 */}
            <div>
              <Input
                type="password"
                placeholder="현재 비밀번호"
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                className="h-12 text-base border-0 border-b border-border rounded-none focus-visible:ring-0 focus-visible:border-primary"
              />
              <p className="text-xs text-muted-foreground mt-2">* 현재 사용 중인 비밀번호를 입력하세요</p>
            </div>

            {/* 새 비밀번호 */}
            <div>
              <Input
                type="password"
                placeholder="비밀번호"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                className="h-12 text-base border-0 border-b border-border rounded-none focus-visible:ring-0 focus-visible:border-primary"
              />
              <p className={`text-xs mt-2 ${passwordForm.newPassword && !isValidPassword ? "text-destructive" : "text-muted-foreground"}`}>
                * 10자 이상이면서 영문, 숫자, 특수문자를 모두 포함하세요
              </p>
            </div>

            {/* 비밀번호 재확인 */}
            <div>
              <Input
                type="password"
                placeholder="비밀번호 재확인"
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                className="h-12 text-base border-0 border-b border-border rounded-none focus-visible:ring-0 focus-visible:border-primary"
              />
              <p className={`text-xs mt-2 ${passwordForm.confirmPassword && !isPasswordMatch ? "text-destructive" : "text-muted-foreground"}`}>
                * 비밀번호를 다시 입력해주세요
              </p>
            </div>

            <Button 
              className="w-full h-12 text-base mt-8"
              disabled={!canSubmit}
              onClick={() => {
                alert("비밀번호가 변경되었습니다.")
                setShowPasswordChange(false)
                setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })
              }}
            >
              재설정하기
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (showAddVehicle) {
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => setShowAddVehicle(false)}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">차량 추가</h1>
        </header>

        <div className="flex-1 overflow-y-auto pb-40">
          <div className="divide-y divide-border">
            {/* === 필수 항목 === */}
            <div className="px-4 pt-4 pb-1">
              <p className="text-xs font-semibold text-primary">필수 항목</p>
            </div>

            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-foreground font-semibold">장비 종류 <span className="text-destructive">*</span></Label>
              <Select value={newVehicle.equipmentType} onValueChange={(v: "고소작업차" | "사다리차") => setNewVehicle({ ...newVehicle, equipmentType: v, tonnage: "", maxBoomLength: "", maxFloor: "", maxHeight: "", options: [], canLoadUnload: false, photos: [] })}>
                <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="고소작업차">고소작업차</SelectItem>
                  <SelectItem value="사다리차">사다리차</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-foreground font-semibold">차량 번호 <span className="text-destructive">*</span></Label>
              <Input
                value={newVehicle.plateNumber}
                onChange={(e) => setNewVehicle({ ...newVehicle, plateNumber: e.target.value })}
                placeholder="12라1234"
                className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none focus-visible:ring-0 focus-visible:border-primary"
              />
            </div>

            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-foreground font-semibold">톤수 <span className="text-destructive">*</span></Label>
              <Select value={newVehicle.tonnage} onValueChange={(v) => setNewVehicle({ ...newVehicle, tonnage: v, maxBoomLength: "", maxFloor: "" })}>
                <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                  <SelectValue placeholder="선택" />
                </SelectTrigger>
                <SelectContent>
                  {newVehicle.equipmentType === "고소작업차" ? (
                    skyTonnageListAll.map(ton => (
                      <SelectItem key={ton} value={ton}>{ton}</SelectItem>
                    ))
                  ) : (
                    ladderTonnageList.map(ton => (
                      <SelectItem key={ton} value={ton}>{ton}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* 고소작업차 필수: 최대 붐 길이, 장비 유형 */}
            {newVehicle.equipmentType === "고소작업차" && (
              <>
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-foreground font-semibold">최대 붐 길이 <span className="text-destructive">*</span></Label>
                  <Select value={newVehicle.maxBoomLength} onValueChange={(v) => setNewVehicle({ ...newVehicle, maxBoomLength: v })}>
                    <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                      <SelectValue placeholder="선택" />
                    </SelectTrigger>
                    <SelectContent>
                      {getLengthsForTonnage(newVehicle.tonnage === "굴절" ? "굴절" : newVehicle.tonnage).map(l => (
                        <SelectItem key={l} value={l}>{l}</SelectItem>
                      ))}
                      {!newVehicle.tonnage && getAllStraightLengths().map(l => (
                        <SelectItem key={l} value={l}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {newVehicle.tonnage !== "굴절" && (
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-foreground font-semibold">장비 유형 <span className="text-destructive">*</span></Label>
                  <Select value={newVehicle.skyType} onValueChange={(v: "직진" | "굴절") => setNewVehicle({ ...newVehicle, skyType: v })}>
                    <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="직진">직진</SelectItem>
                      <SelectItem value="굴절">굴절</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                )}
              </>
            )}

            {/* 사다리차 필수: 최대 작업 층수, 작업 유형 */}
            {newVehicle.equipmentType === "사다리차" && (
              <>
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-foreground font-semibold">최대 작업 층수 <span className="text-destructive">*</span></Label>
                  <Select value={newVehicle.maxFloor} onValueChange={(v) => setNewVehicle({ ...newVehicle, maxFloor: v })}>
                    <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                      <SelectValue placeholder="선택" />
                    </SelectTrigger>
                    <SelectContent>
                      {ladderFloorData.map(f => (
                        <SelectItem key={f.label} value={f.label}>{f.label} ({f.height})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-foreground font-semibold">작업 유형 <span className="text-destructive">*</span></Label>
                  <Select value={newVehicle.ladderWorkType} onValueChange={(v: "이삿짐" | "현장" | "둘다") => setNewVehicle({ ...newVehicle, ladderWorkType: v })}>
                    <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="이삿짐">이삿짐</SelectItem>
                      <SelectItem value="현장">현장</SelectItem>
                      <SelectItem value="둘다">둘다</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {/* === 선택 항목 === */}
            <div className="px-4 pt-6 pb-1">
              <p className="text-xs font-semibold text-muted-foreground">선택 항목</p>
            </div>

            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-muted-foreground">제조사</Label>
              <Select value={newVehicle.manufacturer || "__none__"} onValueChange={(v) => setNewVehicle({ ...newVehicle, manufacturer: v === "__none__" ? "" : v })}>
                <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                  <SelectValue placeholder="선택" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">선택 안함</SelectItem>
                  <SelectItem value="호룽">호룽</SelectItem>
                  <SelectItem value="진산">진산</SelectItem>
                  <SelectItem value="현대">현대</SelectItem>
                  <SelectItem value="기타">기타</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-muted-foreground">연식</Label>
              <Input
                type="number"
                value={newVehicle.year || ""}
                onChange={(e) => setNewVehicle({ ...newVehicle, year: Number(e.target.value) })}
                placeholder="예: 2021"
                className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none focus-visible:ring-0 focus-visible:border-primary"
              />
            </div>

            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-muted-foreground">차고지</Label>
              <Select value={newVehicle.garage || "__none__"} onValueChange={(v) => setNewVehicle({ ...newVehicle, garage: v === "__none__" ? "" : v })}>
                <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                  <SelectValue placeholder="선택" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">선택 안함</SelectItem>
                  <SelectItem value="서울">서울</SelectItem>
                  <SelectItem value="경기">경기</SelectItem>
                  <SelectItem value="인천">인천</SelectItem>
                  <SelectItem value="부산">부산</SelectItem>
                  <SelectItem value="대구">대구</SelectItem>
                  <SelectItem value="광주">광주</SelectItem>
                  <SelectItem value="대전">대전</SelectItem>
                  <SelectItem value="충남">충남</SelectItem>
                  <SelectItem value="충북">충북</SelectItem>
                  <SelectItem value="전남">전남</SelectItem>
                  <SelectItem value="전북">전북</SelectItem>
                  <SelectItem value="경남">경남</SelectItem>
                  <SelectItem value="경북">경북</SelectItem>
                  <SelectItem value="강원">강원</SelectItem>
                  <SelectItem value="제주">제주</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 전고 (스카이/사다리 공통 옵션) */}
            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-muted-foreground">전고</Label>
              <Select value={newVehicle.maxHeight || "__none__"} onValueChange={(v) => setNewVehicle({ ...newVehicle, maxHeight: v === "__none__" ? "" : v })}>
                <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                  <SelectValue placeholder="선택 안함" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">선택 안함</SelectItem>
                  {skyMaxHeightOptions.map(h => (
                    <SelectItem key={h} value={h}>{h}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 고소작업차 선택: 옵션 (윈찌, 인버터, 단축) */}
            {newVehicle.equipmentType === "고소작업차" && (
              <div className="px-4 py-5">
                <Label className="text-base text-muted-foreground mb-3 block">옵션</Label>
                <div className="flex flex-wrap gap-2">
                  {skyOptionsList.map(opt => (
                    <button
                      key={opt}
                      onClick={() => {
                        const opts = newVehicle.options.includes(opt)
                          ? newVehicle.options.filter(o => o !== opt)
                          : [...newVehicle.options, opt]
                        setNewVehicle({ ...newVehicle, options: opts })
                      }}
                      className={cn(
                        "px-4 py-2 rounded-full text-sm border transition-colors",
                        newVehicle.options.includes(opt)
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card text-muted-foreground border-border"
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 차량 사진 업로드 */}
            <div className="px-4 py-5">
              <div className="mb-2">
                <Label className="text-base text-muted-foreground">차량 사진</Label>
                <p className="text-xs text-muted-foreground mt-1">번호판과 붐대가 보이게 찍어주세요. (최대 5장)</p>
              </div>
              <div className="flex gap-2 flex-wrap mt-3">
                {newVehicle.photos.map((photo, index) => (
                  <div key={index} className="relative w-20 h-20">
                    <img
                      src={photo}
                      alt={`차량 사진 ${index + 1}`}
                      className="w-full h-full object-cover rounded-lg cursor-pointer"
                      onClick={() => setVehiclePreviewPhoto(photo)}
                    />
                    <div
                      className="absolute -top-2 -right-2 w-6 h-6 flex items-center justify-center z-20 cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation()
                        setNewVehicle(prev => ({
                          ...prev,
                          photos: prev.photos.filter((_, i) => i !== index)
                        }))
                      }}
                    >
                      <div className="w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center">
                        <X className="w-3 h-3" />
                      </div>
                    </div>
                  </div>
                ))}
                {newVehicle.photos.length < 5 && (
                  <label className="w-20 h-20 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 transition-colors">
                    <Camera className="w-6 h-6 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground mt-1">{newVehicle.photos.length}/5</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        const files = e.target.files
                        if (!files) return
                        const maxPhotos = 5
                        const remainingSlots = maxPhotos - newVehicle.photos.length
                        const filesToProcess = Array.from(files).slice(0, remainingSlots)
                        for (const file of filesToProcess) {
                          try {
                            const compressed = await fileToCompressedBase64(file, 800, 0.5)
                            setNewVehicle(prev => ({
                              ...prev,
                              photos: [...prev.photos, compressed].slice(0, maxPhotos)
                            }))
                          } catch (error) {
                            console.error("Error compressing vehicle photo:", error)
                          }
                        }
                        e.target.value = ""
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="fixed bottom-20 left-0 right-0 p-4 bg-card border-t border-border">
          <Button className="w-full h-12 text-base" onClick={() => {
            if (!newVehicle.plateNumber.trim()) {
              alert("차량번호를 입력해주세요.")
              return
            }
            if (!newVehicle.tonnage) {
              alert("톤수를 선택해주세요.")
              return
            }
            if (newVehicle.equipmentType === "고소작업차" && !newVehicle.maxBoomLength) {
              alert("최대 붐 길이를 선택해주세요.")
              return
            }
            if (newVehicle.equipmentType === "사다리차" && !newVehicle.maxFloor) {
              alert("최대 작업 층수를 선택해주세요.")
              return
            }
            if (!user) return
            storeAddVehicle({
              id: Date.now().toString(),
              ownerId: user.id,
              plateNumber: newVehicle.plateNumber.trim(),
              equipmentType: newVehicle.equipmentType,
              tonnage: newVehicle.tonnage,
              maxHeight: newVehicle.maxHeight || undefined,
              maxBoomLength: newVehicle.equipmentType === "고소작업차" ? newVehicle.maxBoomLength : undefined,
              skyType: newVehicle.equipmentType === "고소작업차" ? newVehicle.skyType : undefined,
              options: newVehicle.equipmentType === "고소작업차" && newVehicle.options.length > 0 ? newVehicle.options : undefined,
              maxFloor: newVehicle.equipmentType === "사다리차" ? newVehicle.maxFloor : undefined,
              ladderWorkType: newVehicle.equipmentType === "사다리차" ? newVehicle.ladderWorkType : undefined,
              canLoadUnload: newVehicle.equipmentType === "사다리차" ? (newVehicle.canLoadUnload || undefined) : undefined,
              manufacturer: newVehicle.manufacturer || undefined,
              garage: newVehicle.garage || undefined,
              year: newVehicle.year || undefined,
              photos: newVehicle.photos.length > 0 ? newVehicle.photos : undefined,
            } as Vehicle)
            setNewVehicle({
              plateNumber: "", equipmentType: "고소작업차", tonnage: "",
              maxBoomLength: "", skyType: "직진", maxFloor: "", ladderWorkType: "둘다",
              manufacturer: "", garage: "", year: 0, maxHeight: "", options: [], canLoadUnload: false,
              photos: [],
            })
            setShowAddVehicle(false)
            alert("차량이 추가되었습니다.")
          }}>
            추가하기
          </Button>
        </div>
      </div>
    )
  }

  if (showVehicleDetail) {
    const v = showVehicleDetail
    const editing = isEditingVehicle
    const ed = editVehicleData
    const editPhotos = (ed.photos ?? v.photos) || []

    const enterEditMode = () => {
      setEditVehicleData({
        manufacturer: v.manufacturer || "",
        year: v.year || 0,
        garage: v.garage || "",
        maxHeight: v.maxHeight || "",
        options: v.options ? [...v.options] : [],
        photos: v.photos ? [...v.photos] : [],
      })
      setIsEditingVehicle(true)
    }

    const cancelEdit = () => {
      setIsEditingVehicle(false)
      setEditVehicleData({})
    }

    const saveEdit = () => {
      storeUpdateVehicle(v.id, editVehicleData)
      const updated = { ...v, ...editVehicleData }
      setShowVehicleDetail(updated as Vehicle)
      setIsEditingVehicle(false)
      setEditVehicleData({})
    }

    const handleEditAddPhotos = async (files: FileList) => {
      const maxPhotos = 5
      const remaining = maxPhotos - editPhotos.length
      const filesToProcess = Array.from(files).slice(0, remaining)
      const newPhotos = [...editPhotos]
      for (const file of filesToProcess) {
        try {
          const compressed = await fileToCompressedBase64(file, 800, 0.5)
          newPhotos.push(compressed)
        } catch (e) {
          console.error("Photo compress error:", e)
        }
      }
      setEditVehicleData(prev => ({ ...prev, photos: newPhotos.slice(0, maxPhotos) }))
    }

    const handleEditRemovePhoto = (index: number) => {
      setEditVehicleData(prev => ({
        ...prev,
        photos: editPhotos.filter((_, i) => i !== index),
      }))
    }

    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
          <div className="flex items-center gap-3">
            <button onClick={() => {
              if (editing) { cancelEdit() } else { setShowVehicleDetail(null) }
            }}>
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="font-semibold text-lg">{editing ? "차량 정보 수정" : "차량 정보"}</h1>
          </div>
          <div />
        </header>

        <div className="flex-1 overflow-y-auto pb-40">
          <div className="divide-y divide-border">
            {/* 읽기 전용 필수 항목 */}
            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-muted-foreground">장비 종류</Label>
              <p className="text-xl font-medium">{v.equipmentType}</p>
            </div>
            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-muted-foreground">차량 번호</Label>
              <p className="text-xl font-medium">{v.plateNumber}</p>
            </div>
            <div className="flex items-center justify-between px-4 py-5">
              <Label className="text-base text-muted-foreground">톤수</Label>
              <p className="text-xl font-medium">{v.tonnage}</p>
            </div>

            {v.equipmentType === "고소작업차" && (
              <>
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-muted-foreground">최대 붐 길이</Label>
                  <p className="text-xl font-medium">{v.maxBoomLength}</p>
                </div>
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-muted-foreground">장비 유형</Label>
                  <p className="text-xl font-medium">{v.skyType}</p>
                </div>
              </>
            )}

            {v.equipmentType === "사다리차" && (
              <>
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-muted-foreground">최대 작업 층수</Label>
                  <p className="text-xl font-medium">{v.maxFloor}</p>
                </div>
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-muted-foreground">작업 유형</Label>
                  <p className="text-xl font-medium">{v.ladderWorkType}</p>
                </div>

              </>
            )}

            {/* 수정 가능 항목들 */}
            {editing ? (
              <>
                {/* 제조사 */}
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-muted-foreground">제조사</Label>
                  <Select value={ed.manufacturer || "__none__"} onValueChange={(val) => setEditVehicleData(prev => ({ ...prev, manufacturer: val === "__none__" ? "" : val }))}>
                    <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                      <SelectValue placeholder="선택 안함" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">선택 안함</SelectItem>
                      {["진산", "호룡", "한성", "에이스", "광림", "수산", "삼우", "테이팩", "기타"].map(m => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {/* 연식 */}
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-muted-foreground">연식</Label>
                  <Input
                    type="number"
                    value={ed.year || ""}
                    onChange={(e) => setEditVehicleData(prev => ({ ...prev, year: Number(e.target.value) }))}
                    placeholder="예: 2021"
                    className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none"
                  />
                </div>
                {/* 차고지 */}
                <div className="flex items-center justify-between px-4 py-5">
                  <Label className="text-base text-muted-foreground">차고지</Label>
                  <Select value={ed.garage || "__none__"} onValueChange={(val) => setEditVehicleData(prev => ({ ...prev, garage: val === "__none__" ? "" : val }))}>
                    <SelectTrigger className="w-1/2 text-right text-lg font-medium border-0 border-b border-border rounded-none">
                      <SelectValue placeholder="선택 안함" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">선택 안함</SelectItem>
                      {["서울", "경기", "인천", "강원", "충북", "충남", "대전", "세종", "전북", "전남", "광주", "경북", "경남", "대구", "울산", "부산", "제주"].map(g => (
                        <SelectItem key={g} value={g}>{g}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {/* 고소작업차 옵션 */}
                {v.equipmentType === "고소작업차" && (
                  <div className="px-4 py-5">
                    <Label className="text-base text-muted-foreground mb-3 block">옵션</Label>
                    <div className="flex flex-wrap gap-2">
                      {(skyOptionsList || ["윈찌", "인버터", "단축"]).map(opt => (
                        <button
                          key={opt}
                          onClick={() => {
                            const opts = ed.options || []
                            const updated = opts.includes(opt) ? opts.filter(o => o !== opt) : [...opts, opt]
                            setEditVehicleData(prev => ({ ...prev, options: updated }))
                          }}
                          className={cn(
                            "px-4 py-2 rounded-full text-sm border transition-colors",
                            (ed.options || []).includes(opt)
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-card text-muted-foreground border-border"
                          )}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {/* 사진 수정 */}
                <div className="px-4 py-5">
                  <Label className="text-base text-muted-foreground mb-2 block">차량 사진</Label>
                  <p className="text-xs text-muted-foreground mb-3">번호판과 붐대가 보이게 찍어주세요. (최대 5장)</p>
                  <div className="flex gap-2 flex-wrap">
                    {editPhotos.map((photo, index) => (
                      <div key={index} className="relative w-20 h-20">
                        <img
                          src={photo}
                          alt={`차량 사진 ${index + 1}`}
                          className="w-full h-full object-cover rounded-lg cursor-pointer"
                          onClick={() => setVehiclePreviewPhoto(photo)}
                        />
                        <div
                          className="absolute -top-2 -right-2 w-6 h-6 flex items-center justify-center z-20 cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleEditRemovePhoto(index)
                          }}
                        >
                          <div className="w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center">
                            <X className="w-3 h-3" />
                          </div>
                        </div>
                      </div>
                    ))}
                    {editPhotos.length < 5 && (
                      <label className="w-20 h-20 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 transition-colors">
                        <Camera className="w-6 h-6 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground mt-1">{editPhotos.length}/5</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files) handleEditAddPhotos(e.target.files)
                            e.target.value = ""
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* 읽기 모드 선택 항목 */}
                {v.equipmentType === "고소작업차" && v.options && v.options.length > 0 && (
                  <div className="flex items-center justify-between px-4 py-5">
                    <Label className="text-base text-muted-foreground">옵션</Label>
                    <p className="text-xl font-medium">{v.options.join(", ")}</p>
                  </div>
                )}
                {v.manufacturer && (
                  <div className="flex items-center justify-between px-4 py-5">
                    <Label className="text-base text-muted-foreground">제조사</Label>
                    <p className="text-xl font-medium">{v.manufacturer}</p>
                  </div>
                )}
                {v.year ? (
                  <div className="flex items-center justify-between px-4 py-5">
                    <Label className="text-base text-muted-foreground">연식</Label>
                    <p className="text-xl font-medium">{v.year}년</p>
                  </div>
                ) : null}
                {v.garage && (
                  <div className="flex items-center justify-between px-4 py-5">
                    <Label className="text-base text-muted-foreground">차고지</Label>
                    <p className="text-xl font-medium">{v.garage}</p>
                  </div>
                )}

                {/* 차량 사진 보기 (읽기 모드) */}
                <div className="px-4 py-5">
                  <Label className="text-base text-muted-foreground mb-2 block">차량 사진</Label>
                  {v.photos && v.photos.length > 0 ? (
                    <div className="flex gap-2 flex-wrap mt-2">
                      {v.photos.map((photo, index) => (
                        <div key={index} className="w-20 h-20">
                          <img
                            src={photo}
                            alt={`차량 사진 ${index + 1}`}
                            className="w-full h-full object-cover rounded-lg cursor-pointer"
                            onClick={() => setVehiclePreviewPhoto(photo)}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">등록된 사진이 없습니다.</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* 하단 버튼 */}
        <div className="fixed bottom-20 left-0 right-0 p-4 bg-card border-t border-border flex gap-3">
          {editing ? (
            <>
              <Button variant="outline" className="flex-1 h-12 text-base" onClick={cancelEdit}>취소</Button>
              <Button className="flex-1 h-12 text-base" onClick={saveEdit}>저장</Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                className="flex-1 h-12 text-base text-destructive border-destructive hover:bg-destructive/10"
                onClick={() => {
                  if (confirm("이 차량을 삭제하시겠습니까?")) {
                    storeRemoveVehicle(v.id)
                    setShowVehicleDetail(null)
                  }
                }}
              >
                삭제
              </Button>
              <Button className="flex-1 h-12 text-base" onClick={enterEditMode}>수정</Button>
            </>
          )}
        </div>
      </div>
    )
  }

  // 캐시포인트 충전 화면
  if (showCashPointCharge) {
    const copyToClipboard = (text: string) => {
      navigator.clipboard.writeText(text.replace(/-/g, ''))
      alert("계좌번호가 복사되었습니다.")
    }

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowCashPointCharge(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">충전</h1>
            </div>
            <button onClick={() => setShowCashPointCharge(false)} className="text-muted-foreground">
              <span className="text-xl">×</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 포인트 현황 */}
            <Card className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">{mockProfile.name || "사용자"} 님</span>
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground mb-1">
                <span>전체포인트</span>
                <span>{cashPointData.totalCash.toLocaleString()} P</span>
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground mb-2">
                <span>홀드포인트</span>
                <span>{cashPointData.holdCash.toLocaleString()} P</span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2">
                <span className="font-medium">사용가능 포인트</span>
                <span className="text-xl font-bold text-primary">{cashPointData.availableCash.toLocaleString()} P</span>
              </div>
            </Card>

            {/* 가상계좌 정보 */}
            <Card className="p-4 bg-blue-50 border-blue-200">
              <h3 className="font-semibold mb-3">{mockProfile.name || "사용자"} 님 가상계좌번호</h3>
              <div className="space-y-1 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">입금처:</span>
                  <span className="font-medium">{cashPointData.virtualAccount.bank} {cashPointData.virtualAccount.accountNumber}</span>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="h-6 px-2 text-xs bg-white"
                    onClick={() => copyToClipboard(cashPointData.virtualAccount.accountNumber)}
                  >
                    복사
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">예금주:</span>
                  <span className="font-medium">{cashPointData.virtualAccount.accountHolder}</span>
                </div>
              </div>
            </Card>

            {/* 안내사항 */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm">
              <p className="text-yellow-800 mb-2">
                * 입금 후 잔액 업데이트까지는 5~10분 정도 소요 (은행상황에 따라 지연)
              </p>
              <p className="text-yellow-800 mb-2">
                <strong>※ 주의:</strong> 해당 가상계좌로 입금 시 자동으로 포인트가 충전됩니다. (최소충전 1만원 이상)
              </p>
              <p className="text-yellow-800">
                잘못된 계좌로 입금한 경우 고객센터로 문의 바랍니다.
              </p>
            </div>

{/* 홀드 포인트 상세 (있는 경우) */}
              {heldItems.filter(h => h.status === "held").length > 0 && (
                <div className="mb-4">
                  <h3 className="font-semibold mb-3">홀드 포인트 상세</h3>
                  <div className="space-y-2">
                    {heldItems.filter(h => h.status === "held").map((item) => (
                      <Card key={item.id} className="p-3 border-amber-200 bg-amber-50/50">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium">발주 #{(item.orderId || "").slice(-6)}</span>
                          <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-300">
                            홀드중
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            {item.totalDays}일 작업 ({item.completedDays}/{item.totalDays}일 완료)
                          </span>
                          <span className="font-medium text-amber-700">
                            {(item.amount / 10000).toLocaleString()}만원
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          * 전체 작업 완료 시 정산됩니다
                        </p>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

{/* 포인트 내역 */}
  <div>
<h3 className="font-semibold mb-3">포인트 내역</h3>
                {cashHistory.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    거래 내역이 없습니다
                  </div>
                ) : (
                <div className="border border-border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-2 py-2 text-left font-medium">일시</th>
                        <th className="px-2 py-2 text-right font-medium">금액</th>
                        <th className="px-2 py-2 text-center font-medium">내역</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cashHistory.map((item, idx) => (
                        <tr key={item.id} className={idx % 2 === 0 ? "bg-white dark:bg-background" : "bg-muted/20"}>
                          <td className="px-2 py-2 text-muted-foreground text-xs">
                            {formatTransactionDate(item.date)}
                          </td>
                          <td className={`px-2 py-2 text-right font-medium ${item.amount > 0 ? "text-primary" : item.amount < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                            {item.amount > 0 ? "+" : ""}{item.amount.toLocaleString()}
                          </td>
                          <td className={`px-2 py-2 text-center text-xs ${getTransactionTypeColor(item.type)}`}>
                            {getTransactionTypeLabel(item.type)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}

              {/* 페이지네이션 */}
              {cashHistory.length > 0 && (
              <div className="flex items-center justify-center gap-2 mt-4">
                <Button variant="outline" size="sm" className="bg-transparent">
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                {Array.from({ length: Math.min(5, Math.ceil(cashHistory.length / 10)) }, (_, i) => i + 1).map(page => (
                  <Button 
                    key={page}
                    variant={page === 1 ? "default" : "outline"} 
                    size="sm"
                    className={page !== 1 ? "bg-transparent" : ""}
                  >
                    {page}
                  </Button>
                ))}
                <Button variant="outline" size="sm" className="bg-transparent">
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 캐시포인트 출금 화면
  if (showCashPointWithdraw) {
    const handleWithdraw = async () => {
      const amount = Number(withdrawAmount.replace(/,/g, ''))
      if (!amount || amount <= 0) {
        alert("출금 금액을 입력해주세요.")
        return
      }
      if (amount > cashPointData.availableCash) {
        alert("출금 가능 금액을 초과했습니다.")
        return
      }
      if (amount < 10000) {
        alert("최소 출금 금액은 1만원 이상입니다.")
        return
      }
      
      // 캐시 출금 처리 via API
      try {
        await cashActions.withdraw(amount)
        setWithdrawAmount("")
        alert("출금 요청이 완료되었습니다. 평일 09:00~17:00 내에 처리됩니다.")
      } catch {
        alert("출금 처리에 실패했습니다.")
      }
    }

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowCashPointWithdraw(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">출금</h1>
            </div>
            <button onClick={() => setShowCashPointWithdraw(false)} className="text-muted-foreground">
              <span className="text-xl">×</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 포인트 현황 */}
            <Card className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">{mockProfile.name} 님</span>
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground mb-1">
                <span>총 충전금</span>
                <span>{cashPointData.totalCash.toLocaleString()} P</span>
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground mb-2">
                <span>홀드 충전금</span>
                <span>{cashPointData.holdCash.toLocaleString()} P</span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2">
                <span className="font-medium">출금가능 충전금</span>
                <span className="text-xl font-bold text-primary">{cashPointData.availableCash.toLocaleString()} P</span>
              </div>
            </Card>

            {/* 출금계좌 정보 */}
            <Card className="p-4">
              <h3 className="font-semibold mb-3">출금계좌</h3>
              <p className="text-sm mb-4">
                {withdrawAccount.bank} {withdrawAccount.accountNumber} {withdrawAccount.accountHolder}
              </p>
              
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground whitespace-nowrap">출금 요청액</span>
                <div className="flex-1 flex items-center gap-2">
                  <Input
                    type="text"
                    placeholder="금액입력"
                    value={withdrawAmount}
                    onChange={(e) => {
                      const value = e.target.value.replace(/[^0-9]/g, '')
                      if (value) {
                        setWithdrawAmount(Number(value).toLocaleString())
                      } else {
                        setWithdrawAmount('')
                      }
                    }}
                    className="flex-1"
                  />
                  <span className="text-sm">원</span>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="bg-transparent"
                    onClick={() => setWithdrawAmount(cashPointData.availableCash.toLocaleString())}
                  >
                    전액
                  </Button>
                </div>
              </div>
              
              <Button 
                className="w-full mt-4"
                onClick={handleWithdraw}
              >
                출금요청
              </Button>
            </Card>

            {/* 안내사항 */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm">
              <p className="text-yellow-800 mb-1">
                * 출금 및 계좌등록(변경) 운영시간 : <strong>평일 09:00 ~ 17:00</strong>
              </p>
              <p className="text-yellow-800">
                (3시간 이내 처리, 주말/공휴일은 제외)
              </p>
            </div>

            {/* 출금 내역 */}
            <div>
              <h3 className="font-semibold mb-3">출금 내역</h3>
              {withdrawHistory.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  출금 내역이 없습니다
                </div>
              ) : (
              <>
              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-2 py-2 text-left font-medium">일시</th>
                      <th className="px-2 py-2 text-left font-medium">이름</th>
                      <th className="px-2 py-2 text-right font-medium">출금액</th>
                      <th className="px-2 py-2 text-center font-medium">은행</th>
                      <th className="px-2 py-2 text-center font-medium">내역</th>
                    </tr>
                  </thead>
                  <tbody>
                    {withdrawHistory.map((item, idx) => (
                      <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-muted/20"}>
                        <td className="px-2 py-2 text-muted-foreground text-xs">{item.date}</td>
                        <td className="px-2 py-2">{item.name}</td>
                        <td className="px-2 py-2 text-right">{item.amount.toLocaleString()}</td>
                        <td className="px-2 py-2 text-center">{item.bank}</td>
                        <td className={`px-2 py-2 text-center ${
                          item.status === "완료" ? "text-blue-600" : item.status === "대기" ? "text-orange-500" : "text-muted-foreground"
                        }`}>
                          {item.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 페이지네이션 */}
              {withdrawHistory.length > 10 && (
              <div className="flex items-center justify-center gap-2 mt-4">
                <Button variant="outline" size="sm" className="bg-transparent">
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                {Array.from({ length: Math.min(5, Math.ceil(withdrawHistory.length / 10)) }, (_, i) => i + 1).map(page => (
                  <Button 
                    key={page}
                    variant={page === 1 ? "default" : "outline"} 
                    size="sm"
                    className={page !== 1 ? "bg-transparent" : ""}
                  >
                    {page}
                  </Button>
                ))}
                <Button variant="outline" size="sm" className="bg-transparent">
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
              )}
              </>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 작업 상세 모달
  if (selectedUsageDetail?.orderInfo) {
    const orderInfo = selectedUsageDetail.orderInfo
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex justify-end p-2">
            <button 
              onClick={() => setSelectedUsageDetail(null)} 
              className="w-8 h-8 rounded-full bg-orange-400 text-white flex items-center justify-center"
            >
              <span className="text-lg">×</span>
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <h2 className="text-lg font-bold text-center mb-4">작업내용</h2>
            
            <p className="text-sm mb-3">오더번호 : {orderInfo.orderNumber}</p>
            
            <div className="border border-border rounded-lg overflow-hidden mb-4">
              <table className="w-full text-sm">
                <tbody>
                  <tr className="border-b border-border">
                    <td className="bg-muted/50 px-3 py-2 font-medium w-24">작업일시</td>
                    <td className="px-3 py-2">{orderInfo.workDate}</td>
                  </tr>
                  <tr className="border-b border-border">
                    <td className="bg-muted/50 px-3 py-2 font-medium">기종</td>
                    <td className="px-3 py-2">{orderInfo.equipment}</td>
                  </tr>
                  <tr className="border-b border-border">
                    <td className="bg-muted/50 px-3 py-2 font-medium">결제</td>
                    <td className="px-3 py-2">{orderInfo.payment} {orderInfo.fee} {orderInfo.paymentType}</td>
                  </tr>
                  <tr className="border-b border-border">
                    <td className="bg-muted/50 px-3 py-2 font-medium">사용시간</td>
                    <td className="px-3 py-2">{orderInfo.workTime}</td>
                  </tr>
                  <tr className="border-b border-border">
                    <td className="bg-muted/50 px-3 py-2 font-medium">발주자</td>
                    <td className="px-3 py-2">{orderInfo.orderer}</td>
                  </tr>
                  <tr className="border-b border-border">
                    <td className="bg-muted/50 px-3 py-2 font-medium">수주자</td>
                    <td className="px-3 py-2">{orderInfo.contractor}</td>
                  </tr>
                  <tr>
                    <td className="bg-muted/50 px-3 py-2 font-medium">주소</td>
                    <td className="px-3 py-2">{orderInfo.address}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <h3 className="text-center font-bold mb-3">충전금 상세</h3>
            <div className="border border-border rounded-lg overflow-hidden mb-4">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-2 py-2 text-left font-medium">일시</th>
                    <th className="px-2 py-2 text-left font-medium">내용</th>
                    <th className="px-2 py-2 text-right font-medium">입금/사용</th>
                    <th className="px-2 py-2 text-right font-medium">홀드</th>
                  </tr>
                </thead>
                <tbody>
                  {orderInfo.transactions.map((tx, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-muted/20"}>
                      <td className="px-2 py-2 text-xs">{tx.date}</td>
                      <td className="px-2 py-2">{tx.content}</td>
                      <td className={`px-2 py-2 text-right ${tx.change < 0 ? "text-red-500" : ""}`}>
                        {tx.change !== 0 ? tx.change.toLocaleString() : "0"}
                      </td>
                      <td className={`px-2 py-2 text-right ${tx.hold < 0 ? "text-red-500" : ""}`}>
                        {tx.hold !== 0 ? tx.hold.toLocaleString() : "0"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <Button className="w-full bg-transparent" variant="outline">
              일지보기
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // 수주 포인트 교환 화면 (활동점수 화면보다 먼저 체크해야 함)
  if (showActivityExchange) {
    const maxExchange = Math.floor(activityScoreData.totalScore / activityScoreData.exchangeRate)
    
    const handleExchange = () => {
      const amount = Number(exchangeAmount)
      if (!amount || amount <= 0) {
        alert("교환할 개수를 입력해주세요.")
        return
      }
      if (amount > maxExchange) {
        alert(`최대 ${maxExchange}개까지 교환 가능합니다.`)
        return
      }
      alert(`${amount}개의 발주개수로 교환되었습니다.\n(${amount * activityScoreData.exchangeRate}P 차감)`)
      setExchangeAmount("")
      setShowActivityExchange(false)
    }

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowActivityExchange(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">수주</h1>
            </div>
            <button onClick={() => setShowActivityExchange(false)} className="text-muted-foreground">
              <span className="text-xl">×</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 안내 */}
            <Card className="p-3 bg-yellow-50 border-yellow-200">
              <p className="text-sm text-center">
                수주 포인트 <strong>100P</strong> ={">"} 발주개수 <strong>1개</strong>로 교환 가능
              </p>
            </Card>

            {/* 포인트 현황 */}
            <Card className="p-4">
              <div className="grid grid-cols-3 gap-4 text-center mb-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">총 포인트</p>
                  <p className="font-bold text-lg">{activityScoreData.totalScore.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">가능({maxExchange})</p>
                  <Input
                    type="number"
                    value={exchangeAmount}
                    onChange={(e) => setExchangeAmount(e.target.value)}
                    className="text-center h-8"
                    placeholder="0"
                    max={maxExchange}
                  />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">현재 발주개수</p>
                  <p className="font-bold text-lg">[{activityScoreData.currentOrderCount}]개</p>
                </div>
              </div>
              
              <Button 
                className="w-full bg-yellow-400 hover:bg-yellow-500 text-black"
                onClick={handleExchange}
              >
                발주개수로 교환
              </Button>
            </Card>



            {/* 안내 텍스트 */}
            <div className="text-sm">
              <p className="text-muted-foreground text-xs">
                * 현장사진, 노트 작성시 수주포인트 적립, 홍보 및 마케팅 활용 미동의시 적립 안됨
              </p>
            </div>

            {/* 수주 포인트 내역 테이블 */}
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-2 py-2 text-left font-medium">일시</th>
                    <th className="px-2 py-2 text-left font-medium">내용</th>
                    <th className="px-2 py-2 text-right font-medium">증감</th>
                    <th className="px-2 py-2 text-right font-medium">누적</th>
                    <th className="px-2 py-2 text-right font-medium">오더</th>
                  </tr>
                </thead>
                <tbody>
                  {activityScoreHistory.map((item, idx) => (
                    <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-muted/20"}>
                      <td className="px-2 py-2 text-xs text-blue-500 underline">{item.date}</td>
                      <td className="px-2 py-2">{item.content}</td>
                      <td className={`px-2 py-2 text-right font-medium ${
                        item.change > 0 ? "text-blue-500" : item.change < 0 ? "text-red-500" : ""
                      }`}>
                        {item.change > 0 ? `+${item.change}` : item.change}
                      </td>
                      <td className="px-2 py-2 text-right">{item.accumulated.toLocaleString()}</td>
                      <td className="px-2 py-2 text-right text-muted-foreground">{item.orderId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 페이지네이션 */}
            <div className="flex items-center justify-center gap-1 mt-4">
              <Button variant="outline" size="sm" className="bg-transparent px-2">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              {[1, 2, 3, 4, 5].map(page => (
                <Button 
                  key={page}
                  variant={page === 1 ? "default" : "outline"} 
                  size="sm"
                  className={`px-3 ${page !== 1 ? "bg-transparent" : ""}`}
                >
                  {page}
                </Button>
              ))}
              <Button variant="outline" size="sm" className="bg-transparent px-2">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 지정차 등록 모달
  if (showDesignatedVehicleRegister) {
    const handleRegisterDesignatedVehicle = () => {
      if (!newDesignatedVehicle.name || !newDesignatedVehicle.phone) {
        alert("등록명과 전화번호를 입력해주세요.")
        return
      }
      const newVehicle = {
        id: `dv-${Date.now()}`,
        name: newDesignatedVehicle.name,
        phone: newDesignatedVehicle.phone,
        fee: newDesignatedVehicle.fee,
        lastWorkDate: "",
        workType: "",
      }
      setDesignatedVehicles([...designatedVehicles, newVehicle])
      setNewDesignatedVehicle({ name: "", phone: "", fee: 0 })
      setShowDesignatedVehicleRegister(false)
      alert("지정차가 등록되었습니다.")
    }

    return (
<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
  <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
  <div className="flex justify-between items-center p-4 border-b border-border shrink-0">
  <h2 className="text-lg font-bold">지정차 등록</h2>
  <button onClick={() => setShowDesignatedVehicleRegister(false)} className="text-muted-foreground">
  <span className="text-xl">×</span>
            </button>
          </div>

          <div className="space-y-4">
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm">
              <p className="font-medium mb-2">등록 조건</p>
              <ul className="text-muted-foreground text-xs space-y-1">
                <li>- 수주 또는 발주 이력이 있는 사용자만 등록 가능</li>
                <li>- 같은 모임방 가입 회원은 등록 가능</li>
                <li>- 다차주는 실제 작업 이력이 있는 차량만 등록 가능</li>
              </ul>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dv-name">등록명 *</Label>
              <Input
                id="dv-name"
                value={newDesignatedVehicle.name}
                onChange={(e) => setNewDesignatedVehicle({ ...newDesignatedVehicle, name: e.target.value })}
                placeholder="예: 김철수 (스카이)"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dv-phone">전화번호 *</Label>
              <Input
                id="dv-phone"
                value={newDesignatedVehicle.phone}
                onChange={(e) => setNewDesignatedVehicle({ ...newDesignatedVehicle, phone: e.target.value })}
                placeholder="010-0000-0000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dv-fee">수수료 (%)</Label>
              <Input
                id="dv-fee"
                type="number"
                value={newDesignatedVehicle.fee}
                onChange={(e) => setNewDesignatedVehicle({ ...newDesignatedVehicle, fee: Number(e.target.value) })}
                placeholder="0"
              />
            </div>

            <Button className="w-full" onClick={handleRegisterDesignatedVehicle}>
              등록하기
            </Button>
          </div>
        </div>
      </div>
)
  }

  // 수·발주 제한 검색 리스트 모달
  if (showOrderRestrictionSearch) {
    const filteredOrderMembers = orderHistoryMembers.filter(m =>
      m.name.includes(searchMemberKeyword) || m.phone.includes(searchMemberKeyword)
    )
    const filteredGroupMembers = groupMembers.filter(m =>
      m.name.includes(searchMemberKeyword) || m.phone.includes(searchMemberKeyword)
    )

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h1 className="font-semibold text-lg">검색 리스트</h1>
            <button onClick={() => setShowOrderRestrictionSearch(false)} className="text-muted-foreground">
              <span className="text-xl">(X)</span>
            </button>
          </div>

          {/* 탭 */}
          <div className="flex border-b border-border">
            <button
              className={`flex-1 py-3 text-sm font-medium ${searchListTab === "order" ? "bg-yellow-400 text-black" : "bg-muted/30"}`}
              onClick={() => setSearchListTab("order")}
            >
              수 발주
            </button>
            <button
              className={`flex-1 py-3 text-sm font-medium ${searchListTab === "group" ? "bg-yellow-400 text-black" : "bg-muted/30"}`}
              onClick={() => setSearchListTab("group")}
            >
              모임방
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto">
            {searchListTab === "order" ? (
              <div className="border border-border rounded-lg overflow-hidden m-2">
                <table className="w-full text-xs">
                  <thead className="bg-blue-500 text-white">
                    <tr>
                      <th className="px-2 py-2 text-left font-medium">선택</th>
                      <th className="px-2 py-2 text-left font-medium">성명</th>
                      <th className="px-2 py-2 text-left font-medium">전화번호</th>
                      <th className="px-2 py-2 text-left font-medium">작업차량</th>
                      <th className="px-2 py-2 text-left font-medium">세부</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrderMembers.map((member, idx) => (
                      <tr 
                        key={member.id} 
                        className={`${idx % 2 === 0 ? "bg-white" : "bg-muted/20"} cursor-pointer hover:bg-blue-50`}
                        onClick={() => {
                          setSelectedSearchMember({
                            name: member.name,
                            phone: member.phone,
                            vehicle: member.vehicle,
                            detail: member.detail
                          })
                        }}
                      >
                        <td className="px-2 py-2">
                          <input 
                            type="checkbox" 
                            checked={selectedSearchMember?.phone === member.phone && selectedSearchMember?.name === member.name}
                            onChange={() => {
                              setSelectedSearchMember({
                                name: member.name,
                                phone: member.phone,
                                vehicle: member.vehicle,
                                detail: member.detail
                              })
                            }}
                            className="w-4 h-4"
                          />
                        </td>
                        <td className="px-2 py-2 text-blue-500">{member.name}</td>
                        <td className="px-2 py-2">{member.phone}</td>
                        <td className="px-2 py-2 text-blue-500">{member.vehicle}</td>
                        <td className="px-2 py-2 text-muted-foreground text-xs">{member.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden m-2">
                <table className="w-full text-xs">
                  <thead className="bg-blue-500 text-white">
                    <tr>
                      <th className="px-2 py-2 text-left font-medium">선택</th>
                      <th className="px-2 py-2 text-left font-medium">성명</th>
                      <th className="px-2 py-2 text-left font-medium">전화번호</th>
                      <th className="px-2 py-2 text-left font-medium">대표차량</th>
                      <th className="px-2 py-2 text-left font-medium">모임방</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGroupMembers.map((member, idx) => (
                      <tr 
                        key={member.id} 
                        className={`${idx % 2 === 0 ? "bg-white" : "bg-muted/20"} cursor-pointer hover:bg-blue-50`}
                        onClick={() => {
                          setSelectedSearchMember({
                            name: member.name,
                            phone: member.phone,
                            vehicle: member.vehicle,
                            detail: member.group
                          })
                        }}
                      >
                        <td className="px-2 py-2">
                          <input 
                            type="checkbox" 
                            checked={selectedSearchMember?.phone === member.phone && selectedSearchMember?.name === member.name}
                            onChange={() => {
                              setSelectedSearchMember({
                                name: member.name,
                                phone: member.phone,
                                vehicle: member.vehicle,
                                detail: member.group
                              })
                            }}
                            className="w-4 h-4"
                          />
                        </td>
                        <td className="px-2 py-2 text-blue-500">{member.name}</td>
                        <td className="px-2 py-2">{member.phone}</td>
                        <td className="px-2 py-2 text-blue-500">{member.vehicle}</td>
                        <td className="px-2 py-2">{member.group}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 하단 버튼 */}
          <div className="flex gap-2 p-4 border-t border-border">
            <Button 
              variant="outline" 
              className="flex-1 bg-transparent"
              onClick={() => {
                setSelectedSearchMember(null)
                setShowOrderRestrictionSearch(false)
              }}
            >
              취소
            </Button>
            <Button 
              className="flex-1 bg-blue-500 hover:bg-blue-600"
              onClick={() => {
                if (selectedSearchMember) {
                  setShowOrderRestrictionSearch(false)
                }
              }}
              disabled={!selectedSearchMember}
            >
              확인
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // 수·발주 제한 등록 모달
  if (showOrderRestrictionRegister) {
    const handleRegisterRestriction = () => {
      if (!selectedSearchMember) {
        alert("회원을 검색하여 선택해주세요.")
        return
      }
      const newRestriction = {
        id: `or-${Date.now()}`,
        name: selectedSearchMember.name,
        phone: selectedSearchMember.phone,
        restrictionType: newRestrictionType,
        registeredDate: new Date().toISOString().split('T')[0],
      }
      setOrderRestrictions([...orderRestrictions, newRestriction])
      setSelectedSearchMember(null)
      setNewRestrictionType("receive")
      setShowOrderRestrictionRegister(false)
      alert("수·발주 제한이 등록되었습니다.")
    }

    return (
<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
  <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
  <div className="flex justify-between items-center p-4 border-b border-border shrink-0">
  <h2 className="text-lg font-bold">수 발주 제한 등록</h2>
            <button onClick={() => {
              setSelectedSearchMember(null)
              setShowOrderRestrictionRegister(false)
            }} className="text-muted-foreground">
              <span className="text-xl">(X)</span>
            </button>
          </div>

          <div className="space-y-4">
            {/* 검색 입력 */}
            <div className="flex gap-2">
              <Input
                value={selectedSearchMember ? `${selectedSearchMember.name} (${selectedSearchMember.phone})` : ""}
                placeholder="회원 검색"
                readOnly
                className="flex-1"
              />
              <Button 
                variant="outline" 
                className="bg-transparent"
                onClick={() => setShowOrderRestrictionSearch(true)}
              >
                검색
              </Button>
            </div>

            {/* 제한설정 */}
            <div className="space-y-2">
              <Label>제한설정</Label>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="restrictionType"
                    checked={newRestrictionType === "receive"}
                    onChange={() => setNewRestrictionType("receive")}
                    className="w-4 h-4 text-blue-500"
                  />
                  <span className="text-sm">수주제한</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="restrictionType"
                    checked={newRestrictionType === "send"}
                    onChange={() => setNewRestrictionType("send")}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">발주제한</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="restrictionType"
                    checked={newRestrictionType === "both"}
                    onChange={() => setNewRestrictionType("both")}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">수발주제한</span>
                </label>
              </div>
            </div>

            {/* 안내 */}
            <p className="text-center text-sm text-muted-foreground">
              위 회원을 등록 하기
            </p>

            {/* 버튼 */}
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                className="flex-1 bg-transparent"
                onClick={() => {
                  setSelectedSearchMember(null)
                  setShowOrderRestrictionRegister(false)
                }}
              >
                취소
              </Button>
              <Button 
                className="flex-1 bg-yellow-400 hover:bg-yellow-500 text-black"
                onClick={handleRegisterRestriction}
              >
                확인
              </Button>
            </div>
          </div>
        </div>
      </div>
)
  }

// FAQ 화면
  if (showFAQ) {
  const faqCategories = ["전체", "이용안내", "결제/정산", "수주/발주", "기타"]
  const filteredFaqs = faqCategory === "전체" ? faqs : faqs.filter(f => f.category === faqCategory)
    
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowFAQ(false)}><ChevronLeft className="w-6 h-6" /></button>
              <h1 className="font-semibold text-lg">자주 묻는 질문 (FAQ)</h1>
            </div>
            <button onClick={() => setShowFAQ(false)} className="text-muted-foreground"><span className="text-xl">X</span></button>
          </div>
          
          <div className="flex gap-2 p-3 overflow-x-auto border-b border-border">
            {faqCategories.map(cat => (
              <Button
                key={cat}
                size="sm"
                variant={faqCategory === cat ? "default" : "outline"}
                className={faqCategory === cat ? "bg-yellow-400 hover:bg-yellow-500 text-black" : "bg-transparent"}
                onClick={() => setFaqCategory(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>
          
          <div className="flex-1 overflow-y-auto">
            {filteredFaqs.map(faq => (
              <div key={faq.id} className="border-b border-border">
                <button
                  className="w-full px-4 py-3 text-left flex items-center justify-between hover:bg-muted/30"
                  onClick={() => setSelectedFAQ(selectedFAQ === faq.id ? null : faq.id)}
                >
                  <div>
                    <Badge variant="outline" className="text-xs mb-1">{faq.category}</Badge>
                    <p className="text-sm font-medium">Q. {faq.question}</p>
                  </div>
                  <ChevronRight className={`w-5 h-5 transition-transform ${selectedFAQ === faq.id ? "rotate-90" : ""}`} />
                </button>
                {selectedFAQ === faq.id && (
                  <div className="px-4 py-3 bg-muted/30 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground mb-1">A.</p>
                    {faq.answer}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // 1:1 문의 작성 폼
  if (showInquiryForm) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowInquiryForm(false)}><ChevronLeft className="w-6 h-6" /></button>
              <h1 className="font-semibold text-lg">문의하기</h1>
            </div>
            <button onClick={() => setShowInquiryForm(false)} className="text-muted-foreground"><span className="text-xl">X</span></button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="space-y-2">
              <Label>문의 유형</Label>
              <Select value={inquiryForm.category} onValueChange={(v) => setInquiryForm({...inquiryForm, category: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="일반문의">일반문의</SelectItem>
                  <SelectItem value="이용문의">이용문의</SelectItem>
                  <SelectItem value="결제/정산">결제/정산</SelectItem>
                  <SelectItem value="오류신고">오류신고</SelectItem>
                  <SelectItem value="기타">기타</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>제목</Label>
              <Input
                value={inquiryForm.title}
                onChange={(e) => setInquiryForm({...inquiryForm, title: e.target.value})}
                placeholder="제목을 입력하세요"
              />
            </div>
            
            <div className="space-y-2">
              <Label>내용</Label>
              <textarea
                value={inquiryForm.content}
                onChange={(e) => setInquiryForm({...inquiryForm, content: e.target.value})}
                placeholder="문의 내용을 입력하세요"
                className="w-full min-h-[200px] p-3 border border-border rounded-lg text-sm resize-none"
              />
            </div>
          </div>
          
          <div className="p-4 border-t border-border">
            <Button 
              className="w-full bg-yellow-400 hover:bg-yellow-500 text-black"
              onClick={() => {
                if (!inquiryForm.title || !inquiryForm.content) {
                  alert("제목과 내용을 입력해주세요.")
                  return
                }
                setInquiries([{
                  id: `inq-${Date.now()}`,
                  title: inquiryForm.title,
                  category: inquiryForm.category,
                  status: "처리중",
                  date: new Date().toISOString().split('T')[0],
                  content: inquiryForm.content,
                  answer: ""
                }, ...inquiries])
                setInquiryForm({ title: "", content: "", category: "일반문의" })
                setShowInquiryForm(false)
                alert("문의가 등록되었습니다.")
              }}
            >
              문의 등록
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // 1:1 문의 목록
  if (showInquiry) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowInquiry(false)}><ChevronLeft className="w-6 h-6" /></button>
              <h1 className="font-semibold text-lg">1:1 문의</h1>
            </div>
            <button onClick={() => setShowInquiry(false)} className="text-muted-foreground"><span className="text-xl">X</span></button>
          </div>
          
          <div className="flex-1 overflow-y-auto">
            {inquiries.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <p>문의 내역이 없습니다.</p>
              </div>
            ) : (
              inquiries.map(inq => (
                <div key={inq.id} className="border-b border-border p-4">
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant={inq.status === "답변완료" ? "default" : "outline"} className={inq.status === "답변완료" ? "bg-green-500" : ""}>
                      {inq.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{inq.date}</span>
                  </div>
                  <p className="font-medium text-sm mb-1">{inq.title}</p>
                  <p className="text-xs text-muted-foreground mb-2">{inq.content}</p>
                  {inq.answer && (
                    <div className="bg-muted/30 p-3 rounded-lg mt-2">
                      <p className="text-xs font-medium mb-1">답변</p>
                      <p className="text-xs text-muted-foreground">{inq.answer}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
          
          <div className="p-4 border-t border-border">
            <Button 
              className="w-full bg-yellow-400 hover:bg-yellow-500 text-black"
              onClick={() => setShowInquiryForm(true)}
            >
              <Plus className="w-4 h-4 mr-2" />
              문의하기
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // 공지사항 상세
  if (selectedNotice) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setSelectedNotice(null)}><ChevronLeft className="w-6 h-6" /></button>
              <h1 className="font-semibold text-lg">공지사항</h1>
            </div>
            <button onClick={() => setSelectedNotice(null)} className="text-muted-foreground"><span className="text-xl">X</span></button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4">
            <div className="mb-4">
              {selectedNotice.isImportant && <Badge className="bg-red-500 mb-2">중요</Badge>}
              <h2 className="font-semibold text-lg">{selectedNotice.title}</h2>
              <p className="text-sm text-muted-foreground mt-1">{selectedNotice.date}</p>
            </div>
            <div className="whitespace-pre-wrap text-sm leading-relaxed">
              {selectedNotice.content}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 공지사항 목록
  if (showNotice) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowNotice(false)}><ChevronLeft className="w-6 h-6" /></button>
              <h1 className="font-semibold text-lg">공지사항</h1>
            </div>
            <button onClick={() => setShowNotice(false)} className="text-muted-foreground"><span className="text-xl">X</span></button>
          </div>
          
          <div className="flex-1 overflow-y-auto">
            {notices.map(notice => (
              <button
                key={notice.id}
                className="w-full border-b border-border p-4 text-left hover:bg-muted/30"
                onClick={() => setSelectedNotice(notice)}
              >
                <div className="flex items-center gap-2 mb-1">
                  {notice.isImportant && <Badge className="bg-red-500 text-xs">중요</Badge>}
                  <span className="text-xs text-muted-foreground">{notice.date}</span>
                </div>
                <p className="font-medium text-sm truncate">{notice.title}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // 고객센터 안내
  if (showCustomerCenter) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowCustomerCenter(false)}><ChevronLeft className="w-6 h-6" /></button>
              <h1 className="font-semibold text-lg">고객센터</h1>
            </div>
            <button onClick={() => setShowCustomerCenter(false)} className="text-muted-foreground"><span className="text-xl">X</span></button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            <div className="text-center py-6">
              <div className="w-16 h-16 bg-yellow-400 rounded-full flex items-center justify-center mx-auto mb-4">
                <Phone className="w-8 h-8 text-black" />
              </div>
              <h2 className="text-2xl font-bold mb-2">1588-0000</h2>
              <p className="text-muted-foreground text-sm">상담 가능 시간</p>
              <p className="text-sm font-medium">평일 09:00 ~ 18:00</p>
              <p className="text-xs text-muted-foreground">(점심시간 12:00 ~ 13:00 / 주말, 공휴일 휴무)</p>
            </div>
            
            <Button 
              className="w-full bg-green-500 hover:bg-green-600"
              onClick={() => window.location.href = 'tel:1588-0000'}
            >
              <Phone className="w-4 h-4 mr-2" />
              전화 상담
            </Button>
            
            <div className="space-y-3">
              <h3 className="font-semibold">문의 안내</h3>
              <Card className="p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-sm">이메일</span>
                  <span className="text-sm">support@jangbicall.com</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-sm">카카오톡</span>
                  <span className="text-sm">@장비콜</span>
                </div>
              </Card>
            </div>
            
            <div className="space-y-3">
              <h3 className="font-semibold">회사 정보</h3>
              <Card className="p-4 space-y-2 text-sm">
                <p><span className="text-muted-foreground">상호:</span> 비블로 주식회사</p>
                <p><span className="text-muted-foreground">대표:</span> 김철형</p>
                <p><span className="text-muted-foreground">사업자등록번호:</span> 572-87-03804</p>
                <p><span className="text-muted-foreground">주소:</span> 서울특별시 강남구 봉은사로105길 54-5</p>
              </Card>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 이용약관
  if (showTerms) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowTerms(false)}><ChevronLeft className="w-6 h-6" /></button>
              <h1 className="font-semibold text-lg">이용약관</h1>
            </div>
            <button onClick={() => setShowTerms(false)} className="text-muted-foreground"><span className="text-xl">X</span></button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 text-sm leading-relaxed">
            <h2 className="font-bold text-lg mb-4">장비콜 서비스 이용약관</h2>
            
            <section className="mb-6">
              <h3 className="font-semibold mb-2">제1조 (목적)</h3>
              <p className="text-muted-foreground">
                이 약관은 비블로 주식회사(이하 "회사")가 제공하는 장비콜 서비스(이하 "서비스")의 이용조건 및 절차, 회사와 회원 간의 권리, 의무 및 책임사항 등을 규정함을 목적으로 합니다.
              </p>
            </section>
            
            <section className="mb-6">
              <h3 className="font-semibold mb-2">제2조 (정의)</h3>
              <p className="text-muted-foreground">
                1. "서비스"란 회사가 제공하는 건설장비 중개 플랫폼 서비스를 의미합니다.<br/>
                2. "회원"이란 서비스에 가입하여 이용계약을 체결한 자를 의미합니다.<br/>
                3. "발주자"란 서비스를 통해 장비 이용을 요청하는 회원을 의미합니다.<br/>
                4. "수주자"란 서비스를 통해 장비를 제공하는 회원을 의미합니다.
              </p>
            </section>
            
            <section className="mb-6">
              <h3 className="font-semibold mb-2">제3조 (약관의 효력 및 변경)</h3>
              <p className="text-muted-foreground">
                1. 이 약관은 서비스 화면에 게시하거나 기타의 방법으로 공지함으로써 효력이 발생합니다.<br/>
                2. 회사는 필요한 경우 관련 법령을 위배하지 않는 범위에서 이 약관을 변경할 수 있습니다.<br/>
                3. 변경된 약관은 공지 후 7일이 경과한 날부터 효력이 발생합니다.
              </p>
            </section>
            
            <section className="mb-6">
              <h3 className="font-semibold mb-2">제4조 (서비스의 제공)</h3>
              <p className="text-muted-foreground">
                1. 회사는 다음의 서비스를 제공합니다.<br/>
                &nbsp;&nbsp;- 장비 발주/수주 중개 서비스<br/>
                &nbsp;&nbsp;- 포인트 충전 및 결제 서비스<br/>
                &nbsp;&nbsp;- 전자작업확인서 발급 서비스<br/>
                &nbsp;&nbsp;- 거래명세서 발급 서비스<br/>
                2. 서비스는 연중무휴, 1일 24시간 제공함을 원칙으로 합니다.
              </p>
            </section>
            
            <section className="mb-6">
              <h3 className="font-semibold mb-2">제5조 (회원가입)</h3>
              <p className="text-muted-foreground">
                1. 이용자는 회사가 정한 절차에 따라 회원가입을 신청합니다.<br/>
                2. 회사는 다음의 경우 가입을 제한할 수 있습니다.<br/>
                &nbsp;&nbsp;- 실명이 아니거나 타인의 명의를 이용한 경우<br/>
                &nbsp;&nbsp;- 허위 정보를 기재한 경우<br/>
                &nbsp;&nbsp;- 기타 회사가 정한 요건을 충족하지 못한 경우
              </p>
            </section>
            
            <section className="mb-6">
              <h3 className="font-semibold mb-2">제6조 (수수료)</h3>
              <p className="text-muted-foreground">
                1. 회사는 서비스 이용에 대해 수수료를 부과할 수 있습니다.<br/>
                2. 수수료는 수주 완료 시 자동으로 차감됩니다.<br/>
                3. 수수료율은 서비스 내 공지를 통해 안내합니다.
              </p>
            </section>
            
            <section className="mb-6">
              <h3 className="font-semibold mb-2">제7조 (개인정보보호)</h3>
              <p className="text-muted-foreground">
                회사는 관련 법령이 정하는 바에 따라 회원의 개인정보를 보호하기 위해 노력합니다. 개인정보 보호에 관한 사항은 별도의 개인정보처리방침에 따릅니다.
              </p>
            </section>
            
            <section className="mb-6">
              <h3 className="font-semibold mb-2">제8조 (면책조항)</h3>
              <p className="text-muted-foreground">
                1. 회사는 회원 간 거래에서 발생하는 분쟁에 대해 중개자 역할만 수행하며, 거래 당사자 간의 분쟁에 대해서는 책임을 지지 않습니다.<br/>
                2. 회사는 천재지변, 전쟁, 기타 불가항력적 사유로 서비스를 제공할 수 없는 경우 책임이 면제됩니다.
              </p>
            </section>
            
            <p className="text-muted-foreground text-xs mt-8">
              시행일: 2024년 1월 1일<br/>
              최종 수정일: 2025년 12월 1일
            </p>
          </div>
        </div>
      </div>
    )
  }
  
  // 수주반경설정 화면
  if (showOrderRadius) {
  return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowOrderRadius(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">수주반경설정</h1>
            </div>
            <button onClick={() => setShowOrderRadius(false)} className="text-muted-foreground">
              <span className="text-xl">X</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto">
            <div className="divide-y divide-border">
              {radiusOptions.map((option) => (
                <button
                  key={option.value}
                  className="w-full flex items-center justify-between px-4 py-4 hover:bg-muted/30"
                  onClick={() => {
                    setOrderRadius(option.value)
                  }}
                >
                  <span className={option.value === 0 ? "text-muted-foreground" : ""}>
                    {option.label}
                  </span>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    orderRadius === option.value 
                      ? "border-primary bg-primary" 
                      : "border-muted-foreground"
                  }`}>
                    {orderRadius === option.value && (
                      <div className="w-2 h-2 rounded-full bg-white" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 저장 버튼 */}
          <div className="p-4 border-t border-border">
            <Button 
              className="w-full bg-yellow-400 hover:bg-yellow-500 text-black"
              onClick={() => {
                alert(`수주반경이 ${orderRadius === -1 ? "전국(제한없음)" : orderRadius + "KM"}으로 설정되었습니다.`)
                setShowOrderRadius(false)
              }}
            >
              저장
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // 소리설정 화면
  if (showSoundSettings) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowSoundSettings(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">소리설정</h1>
            </div>
            <button onClick={() => setShowSoundSettings(false)} className="text-muted-foreground">
              <span className="text-xl">X</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 소리 ON/OFF */}
            <div className="flex items-center justify-between py-2">
              <span className="font-medium">소리 ON/OFF</span>
              <Switch
                checked={soundEnabled}
                onCheckedChange={setSoundEnabled}
              />
            </div>

            {/* 진동 ON/OFF */}
            <div className="flex items-center justify-between py-2">
              <span className="font-medium">진동 ON/OFF</span>
              <Switch
                checked={vibrationEnabled}
                onCheckedChange={setVibrationEnabled}
              />
            </div>

            {/* 구분선 */}
            <div className="border-t border-border pt-4">
              {/* 전체 발주(지정발주) 소리종류 */}
              <div className="space-y-2">
                <button
                  className="w-full flex items-center justify-between py-2"
                  onClick={() => setShowAllOrderSound(!showAllOrderSound)}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">▷</span>
                    <span>전체 발주(지정발주)</span>
                  </div>
                </button>
                <div className="ml-6 text-sm text-muted-foreground">
                  소리종류
                </div>
                {showAllOrderSound && (
                  <div className="ml-6 space-y-2 bg-muted/30 rounded-lg p-3">
                    {soundTypes.map((type) => (
                      <div key={type} className="flex items-center justify-between py-2 px-2 hover:bg-muted/50 rounded">
                        <button
                          className="flex-1 text-left"
                          onClick={() => {
                            setAllOrderSoundType(type)
                            setShowAllOrderSound(false)
                          }}
                        >
                          <span className={allOrderSoundType === type ? "font-medium" : ""}>{type}</span>
                        </button>
                        <div className="flex items-center gap-2">
                          {type !== "무음" && (
                            <button
                              className="text-xs px-2 py-1 bg-blue-100 text-blue-600 rounded hover:bg-blue-200"
                              onClick={(e) => {
                                e.stopPropagation()
                                playPreviewSound(type)
                              }}
                            >
                              미리듣기
                            </button>
                          )}
                          {allOrderSoundType === type && (
                            <Check className="w-4 h-4 text-primary" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 모임방 발주 소리종류 */}
              <div className="space-y-2 mt-4">
                <button
                  className="w-full flex items-center justify-between py-2"
                  onClick={() => setShowGroupOrderSound(!showGroupOrderSound)}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">▷</span>
                    <span>모임방 발주</span>
                  </div>
                </button>
                <div className="ml-6 text-sm text-muted-foreground">
                  소리종류
                </div>
                {showGroupOrderSound && (
                  <div className="ml-6 space-y-2 bg-muted/30 rounded-lg p-3">
                    {soundTypes.map((type) => (
                      <div key={type} className="flex items-center justify-between py-2 px-2 hover:bg-muted/50 rounded">
                        <button
                          className="flex-1 text-left"
                          onClick={() => {
                            setGroupOrderSoundType(type)
                            setShowGroupOrderSound(false)
                          }}
                        >
                          <span className={groupOrderSoundType === type ? "font-medium" : ""}>{type}</span>
                        </button>
                        <div className="flex items-center gap-2">
                          {type !== "무음" && (
                            <button
                              className="text-xs px-2 py-1 bg-blue-100 text-blue-600 rounded hover:bg-blue-200"
                              onClick={(e) => {
                                e.stopPropagation()
                                playPreviewSound(type)
                              }}
                            >
                              미리듣기
                            </button>
                          )}
                          {groupOrderSoundType === type && (
                            <Check className="w-4 h-4 text-primary" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 저장 버튼 */}
          <div className="p-4 border-t border-border">
            <Button 
              className="w-full bg-yellow-400 hover:bg-yellow-500 text-black"
              onClick={() => {
                alert("소리설정이 저장되었습니다.")
                setShowSoundSettings(false)
              }}
            >
              저장
            </Button>
          </div>
        </div>
      </div>
    )
  }
  
  // 악덕업체 세부정보 모달
  if (showBadCompanyDetail) {
  return (
  <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-sm rounded-2xl overflow-hidden">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h1 className="font-semibold text-lg">세부정보</h1>
            <button onClick={() => setShowBadCompanyDetail(null)} className="text-muted-foreground">
              <span className="text-xl">(X)</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="p-4">
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-border">
                  <td className="py-2 text-muted-foreground w-24">업체명(성명)</td>
                  <td className="py-2 font-medium">{showBadCompanyDetail.name}</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-2 text-muted-foreground">전화번호</td>
                  <td className="py-2">
                    <a href={`tel:${showBadCompanyDetail.phone}`} className="text-blue-500 flex items-center gap-1">
                      {showBadCompanyDetail.phone}
                      <span className="text-xs bg-blue-100 text-blue-600 px-1 rounded">(통화)</span>
                    </a>
                  </td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-2 text-muted-foreground">체불금액</td>
                  <td className="py-2 font-medium text-red-500">{(showBadCompanyDetail.unpaidAmount / 10000).toLocaleString()}만원</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-2 text-muted-foreground">작업날짜</td>
                  <td className="py-2">{showBadCompanyDetail.workDate}</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-2 text-muted-foreground">피해지역</td>
                  <td className="py-2">{showBadCompanyDetail.region}</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-2 text-muted-foreground align-top">내용</td>
                  <td className="py-2 text-sm">{showBadCompanyDetail.content}</td>
                </tr>
              </tbody>
            </table>

            {/* 등록자 */}
            <div className="mt-4 pt-3 border-t border-border flex items-center justify-between">
              <span className="text-sm text-muted-foreground">등록자</span>
              <a href={`tel:${showBadCompanyDetail.registrantPhone}`} className="text-blue-500 flex items-center gap-1 text-sm">
                {showBadCompanyDetail.registrantPhone}
                <span className="text-xs bg-blue-100 text-blue-600 px-1 rounded">(통화)</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 악덕업체 등록 모달
  if (showBadCompanyRegister) {
    const handleRegisterBadCompany = () => {
      if (!newBadCompany.name || !newBadCompany.phone || !newBadCompany.unpaidAmount) {
        alert("업체명, 전화번호, 체불금액은 필수 입력입니다.")
        return
      }
      const newCompany = {
        id: `bc-${Date.now()}`,
        name: newBadCompany.name,
        phone: newBadCompany.phone,
        unpaidAmount: Number(newBadCompany.unpaidAmount),
        workDate: newBadCompany.workDate || "",
        region: newBadCompany.region || "",
        content: newBadCompany.content || "",
        registeredDate: new Date().toLocaleString('ko-KR', { year: '2-digit', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(/\. /g, '/').replace('.', ''),
        registrantPhone: mockProfile.phone,
      }
      setBadCompanies([newCompany, ...badCompanies])
      setNewBadCompany({ name: "", phone: "", unpaidAmount: "", workDate: "", region: "", content: "" })
      setShowBadCompanyRegister(false)
      alert("악덕업체가 등록되었습니다.")
    }

    return (
<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
  <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
  {/* 헤더 */}
  <div className="flex items-center justify-between px-4 py-3 border-b border-blue-500 bg-blue-50 shrink-0">
  <h1 className="font-semibold text-lg">악덕업체 등록</h1>
            <button onClick={() => setShowBadCompanyRegister(false)} className="text-muted-foreground">
              <span className="text-xl">(X)</span>
            </button>
          </div>

{/* 폼 */}
  <div className="flex-1 overflow-y-auto p-4 space-y-3">
  <div className="flex items-center">
  <label className="w-24 text-sm text-muted-foreground">업체명(성명)</label>
  <Input
  value={newBadCompany.name}
  onChange={(e) => setNewBadCompany({ ...newBadCompany, name: e.target.value })}
  placeholder="필수"
  className="flex-1 border-red-300 placeholder:text-red-400"
  />
  </div>
  <div className="flex items-center">
  <label className="w-24 text-sm text-muted-foreground">전화번호</label>
  <Input
  value={newBadCompany.phone}
                onChange={(e) => setNewBadCompany({ ...newBadCompany, phone: e.target.value })}
                placeholder="필수"
                className="flex-1 border-red-300 placeholder:text-red-400"
              />
            </div>
            <div className="flex items-center">
              <label className="w-24 text-sm text-muted-foreground">체불금액</label>
              <Input
                type="number"
                value={newBadCompany.unpaidAmount}
                onChange={(e) => setNewBadCompany({ ...newBadCompany, unpaidAmount: e.target.value })}
                placeholder="필수"
                className="flex-1 border-red-300 placeholder:text-red-400"
              />
            </div>
            <div className="flex items-center">
              <label className="w-24 text-sm text-muted-foreground">작업날짜</label>
              <Input
                type="date"
                value={newBadCompany.workDate}
                onChange={(e) => setNewBadCompany({ ...newBadCompany, workDate: e.target.value })}
                placeholder="선택"
                className="flex-1"
              />
            </div>
            <div className="flex items-center">
              <label className="w-24 text-sm text-muted-foreground">피해지역</label>
              <Input
                value={newBadCompany.region}
                onChange={(e) => setNewBadCompany({ ...newBadCompany, region: e.target.value })}
                placeholder="선택"
                className="flex-1"
              />
            </div>
            <div className="flex items-start">
              <label className="w-24 text-sm text-muted-foreground pt-2">내용</label>
              <textarea
                value={newBadCompany.content}
                onChange={(e) => setNewBadCompany({ ...newBadCompany, content: e.target.value })}
                placeholder="선택"
                className="flex-1 min-h-[80px] p-2 border border-border rounded-md text-sm resize-none"
              />
            </div>

            {/* 버튼 */}
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                className="flex-1 bg-transparent"
                onClick={() => setShowBadCompanyRegister(false)}
              >
                취소
              </Button>
              <Button
                className="flex-1 bg-blue-500 hover:bg-blue-600"
                onClick={handleRegisterBadCompany}
              >
                확인
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 악덕업체 관리 화면
  if (showBadCompany) {
    const filteredBadCompanies = badCompanies.filter(c =>
      c.name.includes(badCompanySearch) || c.phone.includes(badCompanySearch)
    )

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowBadCompany(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">악덕업체 관리</h1>
            </div>
            <button onClick={() => setShowBadCompany(false)} className="text-muted-foreground">
              <span className="text-xl">X</span>
            </button>
          </div>

          {/* 탭 및 검색 */}
          <div className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                className="bg-yellow-400 hover:bg-yellow-500 text-black"
                onClick={() => setShowBadCompanyRegister(true)}
              >
                등록
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent"
                onClick={() => setBadCompanies([...badCompanies])}
              >
                새로고침
              </Button>
              <div className="flex-1 flex items-center gap-1">
                <Input
                  placeholder="악덕업체검색"
                  value={badCompanySearch}
                  onChange={(e) => setBadCompanySearch(e.target.value)}
                  className="h-8 text-sm"
                />
                <Button variant="outline" size="sm" className="bg-transparent px-2">
                  <Filter className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* 테이블 */}
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-2 py-2 text-left font-medium">악덕명</th>
                    <th className="px-2 py-2 text-left font-medium">전화번호</th>
                    <th className="px-2 py-2 text-right font-medium">등록일</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBadCompanies.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-8 text-center text-muted-foreground">
                        <p>등록된 데이터가 없습니다.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredBadCompanies.map((company, idx) => (
                      <tr
                        key={company.id}
                        className={`${idx % 2 === 0 ? "bg-white" : "bg-muted/20"} cursor-pointer hover:bg-blue-50`}
                        onClick={() => setShowBadCompanyDetail(company)}
                      >
                        <td className="px-2 py-2 truncate max-w-[120px]">{company.name}</td>
                        <td className="px-2 py-2 text-muted-foreground">{company.phone}</td>
                        <td className="px-2 py-2 text-right text-xs text-muted-foreground">{company.registeredDate}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    )
  }
  
  // 수·발주 제한 관리 화면
  if (showOrderRestriction) {
  const filteredRestrictions = orderRestrictions.filter(r =>
  r.name.includes(orderRestrictionSearch) || r.phone.includes(orderRestrictionSearch)
    )

    const handleDeleteRestriction = (id: string) => {
      if (confirm("정말 삭제하시겠습니까?")) {
        setOrderRestrictions(orderRestrictions.filter(r => r.id !== id))
      }
    }

    const getRestrictionTypeLabel = (type: "receive" | "send" | "both") => {
      switch (type) {
        case "receive": return "수주"
        case "send": return "발주"
        case "both": return "수발주"
      }
    }

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowOrderRestriction(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">수·발주 제한</h1>
            </div>
            <button onClick={() => setShowOrderRestriction(false)} className="text-muted-foreground">
              <span className="text-xl">X</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 안내 문구 */}
            <p className="text-sm text-muted-foreground">
              등록시 수·발주가 제한 됩니다.
            </p>

            {/* 탭 및 검색 */}
            <div className="flex items-center gap-2">
              <Button
                variant={orderRestrictionTab === "register" ? "default" : "outline"}
                size="sm"
                className={`${orderRestrictionTab === "register" ? "bg-yellow-400 hover:bg-yellow-500 text-black" : "bg-transparent"}`}
                onClick={() => setOrderRestrictionTab("register")}
              >
                등록
              </Button>
              <div className="flex-1 flex items-center gap-2">
                <Input
                  placeholder="검색"
                  value={orderRestrictionSearch}
                  onChange={(e) => setOrderRestrictionSearch(e.target.value)}
                  className="h-8"
                />
              </div>
            </div>

            {/* 테이블 */}
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">등록명</th>
                    <th className="px-3 py-2 text-left font-medium">전화번호</th>
                    <th className="px-3 py-2 text-center font-medium">수수료</th>
                    <th className="px-3 py-2 text-center font-medium">관리</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRestrictions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">
                        <p>등록된 데이터가 없습니다.</p>
                        <p className="text-xs mt-1">[등록]버튼을 클릭하시면</p>
                        <p className="text-xs">신규등록하실 수 있습니다.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredRestrictions.map((restriction, idx) => (
                      <tr key={restriction.id} className={idx % 2 === 0 ? "bg-white" : "bg-muted/20"}>
                        <td className="px-3 py-2">{restriction.name}</td>
                        <td className="px-3 py-2 text-muted-foreground">{restriction.phone}</td>
                        <td className="px-3 py-2 text-center">
                          <Badge variant="outline" className="text-xs">
                            {getRestrictionTypeLabel(restriction.restrictionType)}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            className="text-red-500 text-xs"
                            onClick={() => handleDeleteRestriction(restriction.id)}
                          >
                            삭제
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* 등록 버튼 */}
            <Button
              className="w-full bg-yellow-400 hover:bg-yellow-500 text-black"
              onClick={() => setShowOrderRestrictionRegister(true)}
            >
              <Plus className="w-4 h-4 mr-2" />
              수·발주 제한 등록
            </Button>

            {/* 안내사항 */}
            <Card className="p-3 bg-muted/30">
              <p className="text-xs font-medium mb-2">수·발주 제한 등록 안내</p>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>- 수주/발주 이력이 있는 사용자만 등록 가능</li>
                <li>- 같은 모임방 가입 회원은 등록 가능</li>
                <li>- 다차주는 모든 차량에 제한 적용</li>
                <li>- 모임방 발주에는 미적용, 전체발주에만 적용</li>
              </ul>
            </Card>
          </div>
        </div>
      </div>
    )
  }
  
  // 지정차 관리 화면
  if (showDesignatedVehicle) {
    const filteredVehicles = designatedVehicles.filter(v =>
      v.name.includes(designatedVehicleSearch) || v.phone.includes(designatedVehicleSearch)
    )

    const handleDeleteDesignatedVehicle = (id: string) => {
      if (confirm("정말 삭제하시겠습니까?")) {
        setDesignatedVehicles(designatedVehicles.filter(v => v.id !== id))
      }
    }

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowDesignatedVehicle(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">지정차 관리</h1>
            </div>
            <button onClick={() => setShowDesignatedVehicle(false)} className="text-muted-foreground">
              <span className="text-xl">×</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 안내 문구 */}
            <p className="text-sm text-muted-foreground">
              지정차 발주시 활동점수는 적립되지 않습니다.
            </p>

            {/* 탭 및 검색 */}
            <div className="flex items-center gap-2">
              <Button
                variant={designatedVehicleTab === "register" ? "default" : "outline"}
                size="sm"
                className={`${designatedVehicleTab === "register" ? "bg-yellow-400 hover:bg-yellow-500 text-black" : "bg-transparent"}`}
                onClick={() => setDesignatedVehicleTab("register")}
              >
                등록
              </Button>
              <div className="flex-1 flex items-center gap-2">
                <Input
                  placeholder="검색"
                  value={designatedVehicleSearch}
                  onChange={(e) => setDesignatedVehicleSearch(e.target.value)}
                  className="h-8"
                />
              </div>
            </div>

            {/* 테이블 */}
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">등록명</th>
                    <th className="px-3 py-2 text-left font-medium">전화번호</th>
                    <th className="px-3 py-2 text-center font-medium">수수료</th>
                    <th className="px-3 py-2 text-center font-medium">관리</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVehicles.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">
                        <p>등록된 데이터가 없습니다.</p>
                        <p className="text-xs mt-1">[등록]버튼을 클릭하시면</p>
                        <p className="text-xs">신규등록하실 수 있습니다.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredVehicles.map((vehicle, idx) => (
                      <tr key={vehicle.id} className={idx % 2 === 0 ? "bg-white" : "bg-muted/20"}>
                        <td className="px-3 py-2">{vehicle.name}</td>
                        <td className="px-3 py-2 text-muted-foreground">{vehicle.phone}</td>
                        <td className="px-3 py-2 text-center">{vehicle.fee}%</td>
                        <td className="px-3 py-2 text-center">
                          <button 
                            className="text-red-500 text-xs"
                            onClick={() => handleDeleteDesignatedVehicle(vehicle.id)}
                          >
                            삭제
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* 등록 버튼 */}
            <Button 
              className="w-full bg-yellow-400 hover:bg-yellow-500 text-black"
              onClick={() => setShowDesignatedVehicleRegister(true)}
            >
              <Plus className="w-4 h-4 mr-2" />
              지정차 등록
            </Button>

            {/* 안내사항 */}
            <Card className="p-3 bg-muted/30">
              <p className="text-xs font-medium mb-2">지정차 등록 안내</p>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>- 수주/발주 이력이 있는 사용자만 등록 가능</li>
                <li>- 같은 모임방 가입 회원은 등록 가능</li>
                <li>- 다차주는 실제 작업 이력 차량만 등록 가능</li>
                <li>- 선택 시 최근 수·발주 작업 내역으로 이동</li>
                <li>- 모임방 발주에는 미적용, 전체발주에만 적용</li>
              </ul>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  // 활동점수 내역 화면
  if (showActivityScore) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowActivityScore(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">활동점수 내역</h1>
            </div>
            <button onClick={() => setShowActivityScore(false)} className="text-muted-foreground">
              <span className="text-xl">×</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 총 활동점수 */}
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="font-medium">활동 점수</span>
                <span className="text-2xl font-bold text-primary">{activityScoreData.totalScore.toLocaleString()}P</span>
              </div>
            </Card>

            {/* 수주 포인트 교환 버튼 */}
            <Button 
              className="w-full"
              onClick={() => setShowActivityExchange(true)}
            >
              수주 포인트 → 발주개수 교환
            </Button>

            {/* 활동점수 내역 테이블 */}
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-blue-500 text-white">
                  <tr>
                    <th className="px-2 py-2 text-left font-medium">일시</th>
                    <th className="px-2 py-2 text-left font-medium">내용</th>
                    <th className="px-2 py-2 text-center font-medium">점수</th>
                    <th className="px-2 py-2 text-left font-medium">세부</th>
                  </tr>
                </thead>
                <tbody>
                  {activityDetailHistory.map((item, idx) => (
                    <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-muted/20"}>
                      <td className="px-2 py-2 text-xs text-muted-foreground">{item.date}</td>
                      <td className="px-2 py-2">{item.content}</td>
                      <td className="px-2 py-2 text-center">{item.score}</td>
                      <td className="px-2 py-2 text-xs text-blue-500">{item.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 페이지네이션 */}
            <div className="flex items-center justify-center gap-1 mt-4">
              <Button variant="outline" size="sm" className="bg-transparent px-2">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              {[1, 2, 3, 4, 5].map(page => (
                <Button 
                  key={page}
                  variant={page === 1 ? "default" : "outline"} 
                  size="sm"
                  className={`px-3 ${page !== 1 ? "bg-transparent" : ""}`}
                >
                  {page}
                </Button>
              ))}
              <Button variant="outline" size="sm" className="bg-transparent px-2">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 캐시포인트 사용내역 화면
  if (showCashPointHistory) {
    const getChangeColor = (item: typeof usageHistory[0]) => {
      if (item.type === "charge") return "text-foreground"
      if (item.type === "deduct" || item.type === "withdraw") return "text-red-500"
      if (item.type === "earn") return "text-blue-500"
      return "text-foreground"
    }

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-md rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {/* 헤더 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowCashPointHistory(false)}>
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h1 className="font-semibold text-lg">사용내역</h1>
            </div>
            <button onClick={() => setShowCashPointHistory(false)} className="text-muted-foreground">
              <span className="text-xl">×</span>
            </button>
          </div>

          {/* 콘텐츠 */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 포인트 현황 */}
            <Card className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">사용가능 충전금</span>
                  <span className="font-bold text-lg text-primary">{cashPointData.availableCash.toLocaleString()} P</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">총충전금</span>
                  <span className="font-medium">{cashPointData.totalCash.toLocaleString()} P</span>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">수주홀드</span>
                  <span>{cashPointData.holdCash.toLocaleString()} P</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">발주홀드</span>
                  <span>{orderHoldAmount.toLocaleString()} P</span>
                </div>
              </div>
            </Card>

            {/* 조회설정 버튼 */}
            <div className="flex justify-end">
              <Button variant="outline" size="sm" className="bg-transparent">
                <Filter className="w-4 h-4 mr-1" />
                조회설정
              </Button>
            </div>

            {/* 사용내역 테이블 */}
            {usageHistory.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <p className="text-sm">거래 내역이 없습니다</p>
              </div>
            ) : (
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-blue-500 text-white">
                  <tr>
                    <th className="px-2 py-2 text-left font-medium">일시</th>
                    <th className="px-2 py-2 text-left font-medium">분류</th>
                    <th className="px-2 py-2 text-right font-medium">적립/사용</th>
                    <th className="px-2 py-2 text-right font-medium">총충전금</th>
                    <th className="px-2 py-2 text-left font-medium">상세내용</th>
                  </tr>
                </thead>
                <tbody>
                  {usageHistory.map((item, idx) => (
                    <tr 
                      key={item.id} 
                      className={`${idx % 2 === 0 ? "bg-white" : "bg-muted/20"} cursor-pointer hover:bg-muted/50`}
                      onClick={() => item.orderInfo && setSelectedUsageDetail(item)}
                    >
                      <td className="px-2 py-2 text-xs text-muted-foreground">{item.date}</td>
                      <td className="px-2 py-2">{item.category}</td>
                      <td className={`px-2 py-2 text-right ${getChangeColor(item)}`}>
                        {item.change !== 0 ? item.change.toLocaleString() : "0"}
                      </td>
                      <td className="px-2 py-2 text-right">{item.balance.toLocaleString()}</td>
                      <td className="px-2 py-2">
                        {item.orderInfo ? (
                          <span className="text-blue-500 underline text-xs">{item.detail}</span>
                        ) : (
                          <span className="text-blue-500 underline text-xs">{item.detail}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}

            {/* 페이지네이션 */}
            <div className="flex items-center justify-center gap-1 mt-4">
              <Button variant="outline" size="sm" className="bg-transparent px-2">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              {[1, 2, 3, 4, 5].map(page => (
                <Button 
                  key={page}
                  variant={page === 1 ? "default" : "outline"} 
                  size="sm"
                  className={`px-3 ${page !== 1 ? "bg-transparent" : ""}`}
                >
                  {page}
                </Button>
              ))}
              <span className="text-sm text-muted-foreground mx-1">...</span>
              <Button variant="outline" size="sm" className="bg-transparent px-3">
                19
              </Button>
              <Button variant="outline" size="sm" className="bg-transparent px-2">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 일정 추가 모달
  if (showAddSchedule) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex justify-between items-center p-4 border-b border-border shrink-0">
            <h2 className="text-lg font-bold">일정 등록</h2>
            <button onClick={() => setShowAddSchedule(false)} className="text-muted-foreground">
              <span className="text-xl">×</span>
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div>
              <Label className="text-sm text-muted-foreground mb-2 block">날짜</Label>
              <Input
                type="date"
                value={newSchedule.date}
                onChange={(e) => setNewSchedule({ ...newSchedule, date: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-sm text-muted-foreground mb-2 block">작업시간</Label>
              <Input
                type="time"
                value={newSchedule.time}
                onChange={(e) => setNewSchedule({ ...newSchedule, time: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-sm text-muted-foreground mb-2 block">작업 제목</Label>
              <Input
                placeholder="작업 제목을 입력하세요"
                value={newSchedule.title}
                onChange={(e) => setNewSchedule({ ...newSchedule, title: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-sm text-muted-foreground mb-2 block">현장위치</Label>
              <Input
                placeholder="현장 위치를 입력하세요"
                value={newSchedule.location}
                onChange={(e) => setNewSchedule({ ...newSchedule, location: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-sm text-muted-foreground mb-2 block">메모/특이사항</Label>
              <textarea
                className="w-full min-h-[60px] rounded-lg border border-input bg-background px-3 py-2 text-sm"
                placeholder="메모나 특이사항을 입력하세요"
                value={newSchedule.notes}
                onChange={(e) => setNewSchedule({ ...newSchedule, notes: e.target.value })}
              />
            </div>
          </div>
            
          <div className="flex gap-3 p-4 border-t border-border shrink-0">
            <Button 
              variant="outline" 
              className="flex-1 bg-transparent"
              onClick={() => setShowAddSchedule(false)}
            >
              취소
            </Button>
            <Button 
              className="flex-1"
              disabled={!newSchedule.title}
              onClick={() => {
                const newSch = {
                  id: `sch-${Date.now()}`,
                  date: newSchedule.date,
                  type: "custom" as const,
                  title: newSchedule.title,
                  time: newSchedule.time,
                  location: newSchedule.location,
                  notes: newSchedule.notes
                }
                setSchedules(prev => [...prev, newSch])
                setNewSchedule({
                  date: new Date().toISOString().split('T')[0],
                  title: "",
                  time: "09:00",
                  location: "",
                  notes: ""
                })
                setShowAddSchedule(false)
              }}
            >
              등록
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // 일정 상세 모달
  if (showScheduleDetail) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-card w-full max-w-sm rounded-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex justify-between items-center p-4 border-b border-border shrink-0">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold">일정 상세</h2>
              <Badge variant={
                showScheduleDetail.type === "receive" ? "default" :
                showScheduleDetail.type === "order" ? "secondary" : "outline"
              }>
                {showScheduleDetail.type === "receive" ? "수주" : 
                 showScheduleDetail.type === "order" ? "발주" : "직접등록"}
              </Badge>
            </div>
            <button onClick={() => setShowScheduleDetail(null)} className="text-muted-foreground">
              <span className="text-xl">×</span>
            </button>
          </div>
          
          <div className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">날짜</p>
              <p className="font-medium">{showScheduleDetail.date}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">시간</p>
              <p className="font-medium">{showScheduleDetail.time}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">제목</p>
              <p className="font-medium">{showScheduleDetail.title}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">위치</p>
              <p className="font-medium">{showScheduleDetail.location || "-"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">메모</p>
              <p className="font-medium">{showScheduleDetail.notes || "-"}</p>
            </div>
            
            <div className="flex gap-3 pt-4">
              {showScheduleDetail.type === "custom" && (
                <Button 
                  variant="outline" 
                  className="flex-1 bg-transparent text-destructive border-destructive"
                  onClick={() => {
                    setSchedules(prev => prev.filter(s => s.id !== showScheduleDetail.id))
                    setShowScheduleDetail(null)
                  }}
                >
                  삭제
                </Button>
              )}
              <Button 
                className="flex-1"
                onClick={() => setShowScheduleDetail(null)}
              >
                확인
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // 작업일정 관리 화면
  if (showScheduleManagement) {
    const year = selectedDate.getFullYear()
    const month = selectedDate.getMonth()
    
    // 달력 생성 함수
    const getDaysInMonth = (year: number, month: number) => {
      const firstDay = new Date(year, month, 1)
      const lastDay = new Date(year, month + 1, 0)
      const daysInMonth = lastDay.getDate()
      const startingDay = firstDay.getDay()
      
      const days: Array<{ date: Date | null; isCurrentMonth: boolean }> = []
      
      // 이전 달 날짜
      const prevMonthLastDay = new Date(year, month, 0).getDate()
      for (let i = startingDay - 1; i >= 0; i--) {
        days.push({ 
          date: new Date(year, month - 1, prevMonthLastDay - i), 
          isCurrentMonth: false 
        })
      }
      
      // 현재 달 날짜
      for (let i = 1; i <= daysInMonth; i++) {
        days.push({ date: new Date(year, month, i), isCurrentMonth: true })
      }
      
      // 다음 달 날짜 (6주 맞추기)
      const remainingDays = 42 - days.length
      for (let i = 1; i <= remainingDays; i++) {
        days.push({ date: new Date(year, month + 1, i), isCurrentMonth: false })
      }
      
      return days
    }
    
    // 주간 보기용 날짜
    const getWeekDays = (date: Date) => {
      const day = date.getDay()
      const diff = date.getDate() - day
      const days: Date[] = []
      for (let i = 0; i < 7; i++) {
        days.push(new Date(date.getFullYear(), date.getMonth(), diff + i))
      }
      return days
    }
    
    const days: Array<{ date: Date | null; isCurrentMonth: boolean }> = scheduleViewMode === "month" ? getDaysInMonth(year, month) : getWeekDays(selectedDate).map(d => ({ date: d, isCurrentMonth: true }))
    const weekDays = ["일", "월", "화", "수", "목", "금", "토"]
    
    const getSchedulesForDate = (date: Date) => {
      const dateStr = date.toISOString().split('T')[0]
      return schedules.filter(s => s.date === dateStr)
    }
    
    const isToday = (date: Date) => {
      const today = new Date()
      return date.toDateString() === today.toDateString()
    }

    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
          <div className="flex items-center gap-3">
            <button onClick={() => setShowScheduleManagement(false)}>
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button 
              className="flex items-center gap-1 font-semibold text-lg"
              onClick={() => {
                // 월 선택 (간단히 이전/다음 달 이동)
              }}
            >
              {year}. {String(month + 1).padStart(2, '0')}
              <ChevronRight className="w-4 h-4 rotate-90" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className={scheduleViewMode === "week" ? "bg-muted" : ""}
              onClick={() => setScheduleViewMode("week")}
            >
              주간
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={scheduleViewMode === "month" ? "bg-muted" : ""}
              onClick={() => setScheduleViewMode("month")}
            >
              월간
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto pb-24">
          {/* 요일 헤더 */}
          <div className="grid grid-cols-7 border-b border-border bg-card">
            {weekDays.map((day, idx) => (
              <div 
                key={day} 
                className={`py-2 text-center text-sm font-medium ${
                  idx === 0 ? "text-red-500" : idx === 6 ? "text-blue-500" : ""
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* 달력 그리드 */}
          <div className="grid grid-cols-7">
            {days.map((dayInfo, idx) => {
              const date = dayInfo.date
              if (!date) return <div key={idx} className="p-2 min-h-[80px]" />
              
              const daySchedules = getSchedulesForDate(date)
              const dayOfWeek = date.getDay()
              
              return (
                <div 
                  key={idx}
                  className={`p-1 min-h-[80px] border-b border-r border-border ${
                    !dayInfo.isCurrentMonth ? "bg-muted/30" : ""
                  }`}
                  onClick={() => {
                    setSelectedDate(date)
                    setNewSchedule(prev => ({ ...prev, date: date.toISOString().split('T')[0] }))
                  }}
                >
                  <div className={`text-sm mb-1 flex items-center justify-center w-7 h-7 rounded-full ${
                    isToday(date) ? "bg-foreground text-background" :
                    dayOfWeek === 0 ? "text-red-500" : 
                    dayOfWeek === 6 ? "text-blue-500" : ""
                  } ${!dayInfo.isCurrentMonth ? "text-muted-foreground" : ""}`}>
                    {date.getDate()}
                  </div>
                  
                  {/* 일정 표시 */}
                  <div className="space-y-0.5">
                    {daySchedules.slice(0, 2).map(schedule => (
                      <div 
                        key={schedule.id}
                        className={`text-[10px] px-1 py-0.5 rounded truncate cursor-pointer ${
                          schedule.type === "receive" ? "bg-blue-100 text-blue-700" :
                          schedule.type === "order" ? "bg-green-100 text-green-700" :
                          "bg-gray-100 text-gray-700"
                        }`}
                        onClick={(e) => {
                          e.stopPropagation()
                          setShowScheduleDetail(schedule)
                        }}
                      >
                        {schedule.title}
                      </div>
                    ))}
                    {daySchedules.length > 2 && (
                      <div className="text-[10px] text-muted-foreground text-center">
                        +{daySchedules.length - 2}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* 선택된 날짜의 일정 목록 */}
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">
                {selectedDate.getMonth() + 1}월 {selectedDate.getDate()}일 ({weekDays[selectedDate.getDay()]}) 일정
              </h3>
            </div>
            
            {getSchedulesForDate(selectedDate).length === 0 ? (
              <p className="text-center text-muted-foreground py-8">등록된 일정이 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {getSchedulesForDate(selectedDate).map(schedule => (
                  <Card 
                    key={schedule.id} 
                    className="p-3 cursor-pointer hover:bg-muted/50"
                    onClick={() => setShowScheduleDetail(schedule)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant={
                            schedule.type === "receive" ? "default" :
                            schedule.type === "order" ? "secondary" : "outline"
                          } className="text-xs">
                            {schedule.type === "receive" ? "수주" : 
                             schedule.type === "order" ? "발주" : "직접등록"}
                          </Badge>
                          <span className="text-sm text-muted-foreground">{schedule.time}</span>
                        </div>
                        <p className="font-medium">{schedule.title}</p>
                        {schedule.location && (
                          <p className="text-sm text-muted-foreground">{schedule.location}</p>
                        )}
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground" />
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* 범례 */}
          <div className="px-4 pb-4">
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded bg-blue-100" />
                <span>수주</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded bg-green-100" />
                <span>발주</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded bg-gray-100" />
                <span>직접등록</span>
              </div>
            </div>
          </div>
        </div>

        {/* FAB 버튼 */}
        <button
          className="fixed bottom-20 right-4 w-14 h-14 rounded-full bg-foreground text-background flex items-center justify-center shadow-lg z-10"
          onClick={() => setShowAddSchedule(true)}
        >
          <Plus className="w-6 h-6" />
        </button>
        
        {/* 이전/다음 달 이동 버튼 */}
        <div className="fixed bottom-20 left-4 flex gap-2 z-10">
          <button
            className="w-10 h-10 rounded-full bg-card border border-border flex items-center justify-center shadow"
            onClick={() => {
              if (scheduleViewMode === "month") {
                setSelectedDate(new Date(year, month - 1, 1))
              } else {
                const newDate = new Date(selectedDate)
                newDate.setDate(newDate.getDate() - 7)
                setSelectedDate(newDate)
              }
            }}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            className="w-10 h-10 rounded-full bg-card border border-border flex items-center justify-center shadow"
            onClick={() => {
              if (scheduleViewMode === "month") {
                setSelectedDate(new Date(year, month + 1, 1))
              } else {
                const newDate = new Date(selectedDate)
                newDate.setDate(newDate.getDate() + 7)
                setSelectedDate(newDate)
              }
            }}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    )
  }

  if (showVehicleManagement) {
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <button onClick={() => setShowVehicleManagement(false)}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">차량관리</h1>
        </header>

        <div className="flex-1 overflow-y-auto p-4 pb-24">
          <div className="space-y-4">
            {vehicles.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <Car className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="font-medium">등록된 차량이 없습니다.</p>
                <p className="text-sm mt-1">아래 차량 추가 버튼으로 등록하세요.</p>
              </div>
            )}
            {vehicles.map((vehicle) => (
              <Card key={vehicle.id} className="p-4">
                {/* 상단: 차량 정보 (클릭 시 상세) */}
                <div
                  className="cursor-pointer"
                  onClick={() => setShowVehicleDetail(vehicle)}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Badge variant={vehicle.equipmentType === "고소작업차" ? "default" : "secondary"} className="text-xs">
                        {vehicle.equipmentType}
                      </Badge>
                      <span className="text-lg font-bold">{vehicle.tonnage}</span>
                      <span className="text-lg font-bold">{vehicle.plateNumber}</span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground" />
                  </div>

                  <div className="flex items-center justify-center gap-2 text-muted-foreground text-sm mb-2 flex-wrap">
                    {vehicle.equipmentType === "고소작업차" && vehicle.maxBoomLength && (
                      <><span>{vehicle.skyType} {vehicle.maxBoomLength}</span><span className="text-border">|</span></>
                    )}
                    {vehicle.equipmentType === "사다리차" && vehicle.maxFloor && (
                      <><span>최대 {vehicle.maxFloor}</span><span className="text-border">|</span></>
                    )}
                    {vehicle.equipmentType === "사다리차" && vehicle.ladderWorkType && (
                      <><span>{vehicle.ladderWorkType}</span><span className="text-border">|</span></>
                    )}
                    {vehicle.manufacturer && <><span>{vehicle.manufacturer}</span><span className="text-border">|</span></>}
                    {vehicle.garage && <span>{vehicle.garage}</span>}
                  </div>
                  {vehicle.year ? <p className="text-center text-muted-foreground text-sm">{vehicle.year}년식</p> : null}
                  {vehicle.equipmentType === "고소작업차" && vehicle.options && vehicle.options.length > 0 && (
                    <div className="flex items-center justify-center gap-1 mt-1">
                      {vehicle.options.map(opt => (
                        <Badge key={opt} variant="outline" className="text-xs">{opt}</Badge>
                      ))}
                    </div>
                  )}
                </div>

                {/* 하단: 차량 사진 영역 */}
                <VehiclePhotoSection
                  vehicle={vehicle}
                  onPreview={(photo) => setVehiclePreviewPhoto(photo)}
                />
              </Card>
            ))}

            <Card
              className="p-4 flex items-center justify-center gap-2 cursor-pointer hover:bg-muted/50 transition-colors border-dashed"
              onClick={() => setShowAddVehicle(true)}
            >
              <span className="text-muted-foreground">차량 추가</span>
              <Plus className="w-5 h-5 text-primary" />
            </Card>
          </div>
        </div>
      </div>
    )
  }

  // 메뉴 섹션 정의
  const menuSections = [
{
  title: "내정보",
  items: [
  { icon: Building2, label: "사업자등록증 등록", action: () => setShowBusinessRegistration(true) },
  { icon: CreditCard, label: "계좌 등록", action: () => setShowAccountRegistration(true) },
  ]
    },
{
  title: "정회원 멤버십 관리",
  items: [
  { icon: Crown, label: "정회원 멤버십 관리", action: () => setShowMembershipManagement(true) },
  ]
  },
    {
      title: "차량 정보",
      items: [
        { icon: Car, label: "차량 관리", action: () => setShowVehicleManagement(true), badge: `${vehicles.length}대` },
      ]
    },
    {
      title: "업무지원",
      items: [
        { icon: FileCheck, label: "전자작업 확인서", action: () => {
          // 발주한 건이 있으면 발주자용 서명완료 목록 화면, 아니면 기존 수주자용 화면
          const hasOrderedJobs = myOrders.some(order => order.ordererId === user?.id)
          if (hasOrderedJobs) {
            setShowSignedConfirmationList(true)
          } else {
            setShowWorkConfirmation(true)
          }
        }},
        { icon: FileText, label: "거래명세서", action: () => setShowInvoiceList(true) },
        { icon: BookOpen, label: "매출 장부 관리" },
        { icon: Calendar, label: "작업일정 관리", action: () => setShowScheduleManagement(true) },
      ]
    },
    {
      title: "포인트",
      items: [
        { icon: Wallet, label: "충전", action: () => setShowCashPointCharge(true) },
        { icon: Coins, label: "출금", action: () => setShowCashPointWithdraw(true) },
        { icon: FileText, label: "사용내역", action: () => setShowCashPointHistory(true) },
      ]
    },
    {
      title: "활동점수",
      items: [
        { icon: Activity, label: "내역", action: () => setShowActivityScore(true) },
      ]
    },
    {
      title: "업체 관리",
      items: [
        { icon: Users, label: "지정차 관리", action: () => setShowDesignatedVehicle(true) },
        { icon: Ban, label: "수·발주 제한", action: () => setShowOrderRestriction(true) },
        { icon: AlertTriangle, label: "악덕업체 관리", action: () => setShowBadCompany(true) },
      ]
    },
    {
title: "환경설정",
  items: [
  { icon: Settings, label: "수주 반경", action: () => setShowOrderRadius(true) },
  { icon: Volume2, label: "소리 설정", action: () => setShowSoundSettings(true) },
  { icon: Bell, label: "알림 설정" },
  { icon: Trash2, label: "데이터 초기화 (테스트용)", action: () => setShowResetConfirm(true) },
  ]
  },
{
  title: "고객지원",
  items: [
  { icon: HelpCircle, label: "FAQ", action: () => setShowFAQ(true) },
  { icon: MessageSquare, label: "1:1문의하기", action: () => setShowInquiry(true) },
  { icon: Megaphone, label: "공지사항", action: () => setShowNotice(true) },
  { icon: Phone, label: "고객센터", action: () => setShowCustomerCenter(true) },
  { icon: FileText, label: "이용약관", action: () => setShowTerms(true) },
  ]
  },
  {
  title: "관리자 전용",
  adminOnly: true,
  items: [
  { icon: TableIcon, label: "단가표", action: () => setShowPriceTable(true) },
  { icon: Percent, label: "수수료 정책", action: () => setShowFeePolicy(true) },
  { icon: Wallet, label: "포인트 통합 관리", action: () => setShowAdminCashManagement(true) },
  { icon: Crown, label: "정회원 관리", action: () => setShowAdminMembershipManagement(true) },
  { icon: Users, label: "회원관리", action: () => setShowAdminMemberManagement(true) },
  { icon: Building2, label: "모임방 관리", action: () => setShowAdminGroupManagement(true) },
  ]
  },
  ]

// 데이터 초기화 실행
  const handleResetData = () => {
  resetStore()
  setShowResetConfirm(false)
  alert("데이터가 초기화되었습니다. 홈에서 매칭 승인을 통해 내작업에 추가해보세요.")
  }
  
  // 관리자: 모임방 관리 화면
  if (showAdminGroupManagement) {
    // TODO: Admin group management should use dedicated admin API endpoints
    const allGroups = myGroupsList
    const uniqueGroups = allGroups
    const filteredGroups = uniqueGroups.filter((g) =>
      adminGroupSearch === "" ||
      g.name.toLowerCase().includes(adminGroupSearch.toLowerCase()) ||
      g.leaderName.toLowerCase().includes(adminGroupSearch.toLowerCase())
    )
    const pendingRequests: Array<{ id: string; groupId: string; memberId: string; memberName: string; status: string }> = [] // TODO: Join requests API

    // 상세 보기 (가입 승인)
    if (adminGroupDetailId) {
      const selectedGroup = uniqueGroups.find((g) => g.id === adminGroupDetailId)
      if (!selectedGroup) {
        setAdminGroupDetailId(null)
        return null
      }
      type JoinRequestItem = { id: string; groupId: string; memberId: string; memberName: string; status: string; applicantName?: string; equipmentType?: string; tonnage?: string; message?: string; createdAt?: string; processedAt?: string }
      const groupPendingRequests = ([] as JoinRequestItem[]) /* TODO: join requests API */.filter(
        (r) => r.groupId === selectedGroup.id && r.status === "pending"
      )
      const groupApprovedRequests = ([] as JoinRequestItem[]) /* TODO: join requests API */.filter(
        (r) => r.groupId === selectedGroup.id && r.status === "approved"
      )
      const groupRejectedRequests = ([] as JoinRequestItem[]) /* TODO: join requests API */.filter(
        (r) => r.groupId === selectedGroup.id && r.status === "rejected"
      )

      return (
        <div className="flex flex-col h-full bg-background">
          <div className="flex items-center gap-3 p-4 border-b border-border">
            <Button variant="ghost" size="icon" onClick={() => setAdminGroupDetailId(null)}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-lg font-semibold truncate">{selectedGroup.name}</h1>
            <Badge variant="outline" className="ml-auto bg-red-100 text-red-700 border-red-300">관리자</Badge>
          </div>

          <div className="flex-1 overflow-y-auto pb-24">
            {/* 모임방 정보 */}
            <div className="p-4 border-b border-border">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                  {selectedGroup.name.substring(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{selectedGroup.name}</p>
                  <p className="text-sm text-muted-foreground">방장: {selectedGroup.leaderName}</p>
                </div>
                <Badge variant={selectedGroup.isRecruiting ? "default" : "secondary"}>
                  {selectedGroup.isRecruiting ? "모집중" : "모집완료"}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="flex justify-between p-2 bg-muted/50 rounded">
                  <span className="text-muted-foreground">장비</span>
                  <span className="font-medium">{selectedGroup.equipment}</span>
                </div>
                <div className="flex justify-between p-2 bg-muted/50 rounded">
                  <span className="text-muted-foreground">지역</span>
                  <span className="font-medium">{(selectedGroup as any).region}</span>
                </div>
                <div className="flex justify-between p-2 bg-muted/50 rounded">
                  <span className="text-muted-foreground">회원수</span>
                  <span className="font-medium">{selectedGroup.memberCount}명</span>
                </div>
                <div className="flex justify-between p-2 bg-muted/50 rounded">
                  <span className="text-muted-foreground">개설일</span>
                  <span className="font-medium">{new Date(selectedGroup.createdAt).toLocaleDateString("ko-KR")}</span>
                </div>
              </div>
            </div>

            {/* 가입 승인 대기 */}
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold text-base mb-3 flex items-center gap-2">
                승인 대기
                {groupPendingRequests.length > 0 && (
                  <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{groupPendingRequests.length}</span>
                )}
              </h2>
              {groupPendingRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">대기 중인 가입 신청이 없습니다.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {groupPendingRequests.map((req) => (
                    <div key={req.id} className="p-3 border border-border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="font-medium">{req.applicantName}</p>
                          <p className="text-xs text-muted-foreground">
                            {req.equipmentType} {req.tonnage && `| ${req.tonnage}`}
                          </p>
                          {req.message && <p className="text-sm text-muted-foreground mt-1">{req.message}</p>}
                        </div>
                        <p className="text-xs text-muted-foreground">{new Date(req.createdAt || "").toLocaleDateString("ko-KR")}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 text-destructive border-destructive hover:bg-destructive/10"
                          onClick={() => {
                            ;((_id: string) => { console.warn("TODO: rejectJoinRequest API", _id) })(req.id)
                            setAdminGroupDetailId(selectedGroup.id) // re-render
                          }}
                        >
                          거절
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => {
                            ;((_id: string) => { console.warn("TODO: approveJoinRequest API", _id) })(req.id)
                            alert(`${req.applicantName}님의 가입이 승인되었습니다.`)
                            setAdminGroupDetailId(selectedGroup.id)
                          }}
                        >
                          승인
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 처리 완료 내역 */}
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold text-base mb-3">처리 완료</h2>
              {[...groupApprovedRequests, ...groupRejectedRequests].length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">처리 내역이 없습니다.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {[...groupApprovedRequests, ...groupRejectedRequests]
                    .sort((a, b) => new Date(b.processedAt || b.createdAt || "").getTime() - new Date(a.processedAt || a.createdAt || "").getTime())
                    .slice(0, 10)
                    .map((req) => (
                    <div key={req.id} className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <div>
                        <p className="text-sm font-medium">{req.applicantName}</p>
                        <p className="text-xs text-muted-foreground">{new Date(req.processedAt || req.createdAt || "").toLocaleDateString("ko-KR")}</p>
                      </div>
                      <Badge variant={req.status === "approved" ? "default" : "destructive"}>
                        {req.status === "approved" ? "승인" : "거절"}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 모임방 삭제 */}
            <div className="p-4">
              <Button
                variant="outline"
                className="w-full h-12 text-destructive border-destructive hover:bg-destructive/10"
                onClick={() => {
                  if (confirm(`"${selectedGroup.name}" 모임방을 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)) {
                    ;((_id: string) => { console.warn("TODO: deleteGroup API", _id) })(selectedGroup.id)
                    setAdminGroupDetailId(null)
                    alert("모임방이 삭제되었습니다.")
                  }
                }}
              >
                이 모임방 삭제
              </Button>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={() => { setShowAdminGroupManagement(false); setAdminGroupSearch("") }}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold">모임방 관리</h1>
          <Badge variant="outline" className="ml-auto bg-red-100 text-red-700 border-red-300">관리자</Badge>
        </div>

        <div className="flex-1 overflow-y-auto pb-24">
          {/* 통계 */}
          <div className="p-4 border-b border-border bg-muted/30">
            <div className="grid grid-cols-3 gap-3">
              <div className="text-center p-3 bg-card rounded-lg border border-border">
                <p className="text-2xl font-bold">{uniqueGroups.length}</p>
                <p className="text-xs text-muted-foreground">전체 모임방</p>
              </div>
              <div className="text-center p-3 bg-card rounded-lg border border-border">
                <p className="text-2xl font-bold text-primary">{uniqueGroups.filter((g) => g.isRecruiting).length}</p>
                <p className="text-xs text-muted-foreground">모집중</p>
              </div>
              <div className="text-center p-3 bg-card rounded-lg border border-border">
                <p className="text-2xl font-bold text-red-600">{pendingRequests.length}</p>
                <p className="text-xs text-muted-foreground">승인 대기</p>
              </div>
            </div>
          </div>

          {/* 검색 */}
          <div className="p-4 border-b border-border">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="모임방명 또는 방장 검색"
                value={adminGroupSearch}
                onChange={(e) => setAdminGroupSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {/* 모임방 목록 */}
          <div className="p-4">
            {filteredGroups.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">모임방이 없습니다.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredGroups.map((group) => {
                  const groupPending = ([] as Array<{ id: string; groupId: string; memberId: string; memberName: string; status: string }>) /* TODO: join requests API */.filter(
                    (r) => r.groupId === group.id && r.status === "pending"
                  ).length
                  return (
                    <Card
                      key={`admin-${group.id}`}
                      className="p-3 cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => setAdminGroupDetailId(group.id)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-xs flex-shrink-0">
                          {group.name.substring(0, 2)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium truncate">{group.name}</p>
                            {group.isRecruiting && <Badge variant="outline" className="text-xs flex-shrink-0">모집중</Badge>}
                          </div>
                          <p className="text-xs text-muted-foreground">{group.leaderName} | {group.equipment} | 회원 {group.memberCount}명</p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {groupPending > 0 && (
                            <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{groupPending}</span>
                          )}
                          <ChevronRight className="w-4 h-4 text-muted-foreground" />
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // 관리자: 정회원 관리 화면
  if (showAdminMembershipManagement) {
    // TODO: Admin member management API not yet implemented
    const adminMembers: Array<{ id: string; name: string; phone: string; isPremium: boolean; isPremiumMember: boolean; premiumEndDate: string | null; premiumPlan?: string }> = []
    const members = adminMembers
    const pendingRequests: Array<{ id: string; memberId: string; memberName: string; amount: number; date: string; status: string; memberPhone?: string; plan?: string; paymentMethod?: string; requestedAt?: string }> = []
    const adminPaymentLogs: Array<{ id: string; memberId: string; memberName: string; type: string; amount: number; date: string; status: string; createdAt?: string; cancelReason?: string; cancelledByName?: string; remainingDays?: number }> = []
    const paymentLogs = adminPaymentLogs

    // 회원 검색 필터링
    const filteredMembers = adminMemberSearch
      ? adminMembers.filter(m => m.name.includes(adminMemberSearch) || m.phone.includes(adminMemberSearch))
      : adminMembers
    
    // 관리자가 정회원 기간 설정
    const handleAdminSetPremium = () => {
      if (!selectedMemberForAdmin) {
        alert("회원을 선택해주세요.")
        return
      }
      
      let endDate: string
      const startDate = new Date()
      
      if (adminPeriodType === "1month") {
        const end = new Date(startDate)
        end.setMonth(end.getMonth() + 1)
        endDate = end.toISOString().split('T')[0]
      } else if (adminPeriodType === "60days") {
        const end = new Date(startDate)
        end.setDate(end.getDate() + 60)
        endDate = end.toISOString().split('T')[0]
      } else if (adminPeriodType === "1year") {
        const end = new Date(startDate)
        end.setFullYear(end.getFullYear() + 1)
        endDate = end.toISOString().split('T')[0]
      } else {
        if (!adminCustomEndDate) {
          alert("종료일을 선택해주세요.")
          return
        }
        endDate = adminCustomEndDate
      }
      
      // member-store를 통해 정회원 설정
      const { setPremiumStatus: setPremium, addPaymentLog } = ({ /* TODO: Member store API not yet implemented */ } as Record<string, (...args: unknown[]) => void>)
      
      setPremium(selectedMemberForAdmin.id, {
        isPremium: true,
        startDate: startDate.toISOString().split('T')[0],
        endDate,
        plan: "admin",
      })
      
      // 관리자 부여 로그 추가
      addPaymentLog({
        memberId: selectedMemberForAdmin.id,
        memberName: selectedMemberForAdmin.name,
        type: "admin_grant",
        plan: "admin",
        amount: 0,
        paymentMethod: "admin",
        cancelledBy: user?.id,
        cancelledByName: user?.name || "관리자",
      })
      
      alert(`${selectedMemberForAdmin.name}님의 정회원 기간이 ${endDate}까지 설정되었습니다.`)
      setSelectedMemberForAdmin(null)
      setAdminMemberSearch("")
    }
    
    // 정회원 신청 승인
    const handleApproveRequest = (requestId: string) => {
      const request = pendingRequests.find(r => r.id === requestId)
      if (!request) return
      
      // member-store를 통해 승인 처리
      const { approvePaymentRequest: approveRequest } = ({ /* TODO: Member store API not yet implemented */ } as Record<string, (...args: unknown[]) => void>)
      approveRequest(requestId, user?.id || "admin")
      alert(`${request.memberName}님의 정회원 신청이 승인되었습니다.`)
    }
    
    // 정회원 신청 거절
    const handleRejectRequest = (requestId: string) => {
      const request = pendingRequests.find(r => r.id === requestId)
      if (!request) return
      
      if (confirm(`${request.memberName}님의 정회원 신청을 거절하시겠습니까?`)) {
        const { rejectPaymentRequest: rejectRequest } = ({ /* TODO: Member store API not yet implemented */ } as Record<string, (...args: unknown[]) => void>)
        rejectRequest(requestId, user?.id || "admin")
        alert("정회원 신청이 거절되었습니다.")
      }
    }
    
    return (
      <div className="flex flex-col h-full bg-background">
        {/* 헤더 */}
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={() => setShowAdminMembershipManagement(false)}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold">정회원 관리</h1>
          <Badge variant="outline" className="ml-auto bg-red-100 text-red-700 border-red-300">관리자</Badge>
        </div>

        <div className="flex-1 overflow-y-auto pb-24">
          {/* 관리자 수동 정회원 설정 */}
          <div className="p-4 border-b border-border bg-amber-50/50">
            <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-amber-600" />
              정회원 수동 설정
            </h2>
            <p className="text-sm text-muted-foreground mb-4">결제 없이 관리자가 직접 정회원 기간을 설정합니다.</p>
            
            {/* 회원 검색 */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="회원 이름 또는 전화번호 검색"
                value={adminMemberSearch}
                onChange={(e) => setAdminMemberSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            
            {/* 검색 결과 */}
            {adminMemberSearch && (
              <div className="mb-4 max-h-40 overflow-y-auto border border-border rounded-lg bg-background">
                {filteredMembers.length > 0 ? (
                  filteredMembers.slice(0, 10).map(member => (
                    <button
                      key={member.id}
                      onClick={() => {
                        setSelectedMemberForAdmin({
                          id: member.id,
                          name: member.name,
                          phone: member.phone,
                          isPremium: member.isPremiumMember,
                          premiumEndDate: member.premiumEndDate,
                        })
                        setAdminMemberSearch("")
                      }}
                      className={cn(
                        "w-full p-3 text-left hover:bg-muted/50 border-b border-border last:border-b-0 transition-colors",
                        selectedMemberForAdmin?.id === member.id && "bg-primary/10"
                      )}
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-medium">{member.name}</p>
                          <p className="text-sm text-muted-foreground">{member.phone}</p>
                        </div>
                        {member.isPremiumMember && (
                          <Badge className="bg-amber-100 text-amber-700 border-amber-300">
                            정회원 (~{member.premiumEndDate})
                          </Badge>
                        )}
                      </div>
                    </button>
                  ))
                ) : (
                  <p className="p-3 text-sm text-muted-foreground text-center">검색 결과가 없습니다.</p>
                )}
              </div>
            )}
            
            {/* 선택된 회원 */}
            {selectedMemberForAdmin && (
              <div className="mb-4 p-3 bg-primary/5 border border-primary/20 rounded-lg">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium text-primary">{selectedMemberForAdmin.name}</p>
                    <p className="text-sm text-muted-foreground">{selectedMemberForAdmin.phone}</p>
                    {selectedMemberForAdmin.isPremium && (
                      <p className="text-xs text-amber-600 mt-1">현재 정회원 (종료: {selectedMemberForAdmin.premiumEndDate})</p>
                    )}
                  </div>
                  <button onClick={() => setSelectedMemberForAdmin(null)} className="text-muted-foreground hover:text-foreground">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
            
            {/* 기간 선택 */}
            <div className="mb-4">
              <Label className="text-sm font-medium mb-2 block">정회원 기간</Label>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {[
                  { value: "1month", label: "1개월" },
                  { value: "60days", label: "60일" },
                  { value: "1year", label: "1년" },
                  { value: "custom", label: "직접 선택" },
                ].map(option => (
                  <button
                    key={option.value}
                    onClick={() => setAdminPeriodType(option.value as typeof adminPeriodType)}
                    className={cn(
                      "p-3 rounded-lg border text-sm font-medium transition-colors",
                      adminPeriodType === option.value 
                        ? "bg-primary text-white border-primary" 
                        : "bg-background border-border hover:bg-muted/50"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              
              {adminPeriodType === "custom" && (
                <Input
                  type="date"
                  value={adminCustomEndDate}
                  onChange={(e) => setAdminCustomEndDate(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  className="mt-2"
                />
              )}
            </div>
            
            <Button 
              className="w-full"
              onClick={handleAdminSetPremium}
              disabled={!selectedMemberForAdmin}
            >
              정회원 설정
            </Button>
          </div>
          
          {/* 정회원 신청 대기 목록 */}
          <div className="p-4">
            <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              정회원 신청 대기
              {pendingRequests.length > 0 && (
                <Badge className="bg-destructive text-white">{pendingRequests.length}</Badge>
              )}
            </h2>
            
            {pendingRequests.length > 0 ? (
              <div className="space-y-3">
                {pendingRequests.map(request => (
                  <div key={request.id} className="p-4 border border-border rounded-xl bg-card">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <p className="font-semibold">{request.memberName}</p>
                        <p className="text-sm text-muted-foreground">{request.memberPhone}</p>
                      </div>
                      <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-300">
                        {request.plan === "yearly" ? "1년" : "월간"}
                      </Badge>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                      <div className="flex justify-between py-1 border-b border-border">
                        <span className="text-muted-foreground">결제 금액</span>
                        <span className="font-medium">{request.amount.toLocaleString()}원</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border">
                        <span className="text-muted-foreground">결제 방식</span>
                        <span className="font-medium">{request.paymentMethod === "card" ? "카드결제" : "계좌이체"}</span>
                      </div>
                      <div className="flex justify-between py-1 col-span-2">
                        <span className="text-muted-foreground">신청일</span>
                        <span className="font-medium">{(request.requestedAt || request.date).split('T')[0]}</span>
                      </div>
                    </div>
                    
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        className="flex-1 bg-transparent"
                        onClick={() => handleRejectRequest(request.id)}
                      >
                        거절
                      </Button>
                      <Button 
                        className="flex-1"
                        onClick={() => handleApproveRequest(request.id)}
                      >
                        승인
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Crown className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>대기 중인 정회원 신청이 없습니다.</p>
              </div>
            )}
          </div>
          
          {/* 현재 정회원 목록 */}
          <div className="p-4 border-t border-border">
            {(() => {
              const premiumMembers = adminMembers.filter(m => m.isPremiumMember)
              return (
                <>
                  <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-500" />
                    현재 정회원 목록
                    <Badge variant="outline" className="ml-auto">
                      {premiumMembers.length}명 (표시: {Math.min(premiumMemberListLimit, premiumMembers.length)}명)
                    </Badge>
                  </h2>
                  
                  <div className="space-y-3">
                    {premiumMembers.slice(0, premiumMemberListLimit).map(member => {
                      const remainingDays = member.premiumEndDate
                        ? Math.max(0, Math.ceil((new Date(member.premiumEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
                        : 0
                      
                      return (
                        <div key={member.id} className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                          <div className="flex justify-between items-start mb-3">
                            <div>
                              <p className="font-semibold">{member.name}</p>
                              <p className="text-sm text-muted-foreground">{member.phone}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                플랜: {member.premiumPlan === "yearly" ? "1년" : member.premiumPlan === "monthly" ? "월간" : "관리자 부여"}
                              </p>
                            </div>
                            <div className="text-right">
                              <Badge className="bg-amber-500 text-white mb-1">{remainingDays}일 남음</Badge>
                              <p className="text-xs text-muted-foreground">~{member.premiumEndDate}</p>
                            </div>
                          </div>
                          
                          <Button 
                            variant="outline"
                            size="sm"
                            className="w-full border-red-300 text-red-600 hover:bg-red-50 bg-transparent"
                            onClick={() => {
                              const reason = prompt(`${member.name}님의 정회원 자격을 취소하시겠습니까?\n\n남은 기간: ${remainingDays}일\n\n취소 사유를 입력하세요:`)
                              if (reason && reason.trim()) {
                                const { cancelPremiumStatus } = ({ /* TODO: Member store API not yet implemented */ } as Record<string, (...args: unknown[]) => void>)
                                cancelPremiumStatus(member.id, user?.id || "admin", reason.trim())
                                alert(`${member.name}님의 정회원 자격이 취소되었습니다.\n취소 기록이 저장되었습니다.`)
                              }
                            }}
                          >
                            <X className="w-4 h-4 mr-1" />
                            정회원 취소
                          </Button>
                        </div>
                      )
                    })}
                    
                    {premiumMembers.length === 0 && (
                      <p className="text-center py-4 text-muted-foreground">등록된 정회원이 없습니다.</p>
                    )}
                    
                    {/* 더보기 버튼 */}
                    {premiumMembers.length > premiumMemberListLimit ? (
                      <Button
                        variant="outline"
                        className="w-full mt-4 mb-8 bg-transparent"
                        onClick={() => setPremiumMemberListLimit(prev => prev + 20)}
                      >
                        더보기 ({premiumMembers.length - premiumMemberListLimit}명 남음)
                      </Button>
                    ) : premiumMembers.length > 0 ? (
                      <p className="text-center text-sm text-muted-foreground py-4">모든 정회원을 표시했습니다.</p>
                    ) : null}
                  </div>
                </>
              )
            })()}
          </div>
          
          {/* 취소 기록 */}
          <div className="p-4 pb-24 border-t border-border">
            <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-muted-foreground" />
              취소/변경 기록
            </h2>
            
            <div className="space-y-2">
              {adminPaymentLogs.filter(log => log.type === "admin_cancel" || log.type === "admin_grant").map(log => (
                <div key={log.id} className={cn(
                  "p-3 rounded-lg border",
                  log.type === "admin_cancel" ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200"
                )}>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium">{log.memberName}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(log.createdAt || log.date).toLocaleDateString('ko-KR')} |
                        {log.type === "admin_cancel" ? " 정회원 취소" : " 정회원 부여"}
                      </p>
                      {log.cancelReason && (
                        <p className="text-sm mt-1 text-red-700">사유: {log.cancelReason}</p>
                      )}
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      <p>처리: {log.cancelledByName || "관리자"}</p>
                      {log.remainingDays !== undefined && log.remainingDays > 0 && (
                        <p className="text-red-600">잔여 {log.remainingDays}일</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
              {adminPaymentLogs.filter(log => log.type === "admin_cancel" || log.type === "admin_grant").length === 0 && (
                <p className="text-center py-4 text-muted-foreground text-sm">취소/변경 기록이 없습니다.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }
  
  // 관리자: 회원관리 화면 (서브관리자 지정)
  if (showAdminMemberManagement) {
    // TODO: Admin member management API not yet implemented
    type AdminMember = { id: string; name: string; phone: string; email: string; role: "user" | "subadmin" | "admin"; joinDate: string; isPremiumMember?: boolean; appointedByName?: string; appointedAt?: string }
    const allMembers: AdminMember[] = []
    const admins: AdminMember[] = []
    const roleChangeLogs: Array<{ id: string; memberId: string; memberName: string; oldRole: string; newRole: string; changedBy: string; reason?: string; date: string; targetMemberName?: string; targetMemberPhone?: string; previousRole?: string; changedByName?: string; createdAt?: string }> = []

    // 검색 필터링
    const filteredMembers = memberManagementSearch
      ? allMembers.filter((m: AdminMember) =>
          m.name.includes(memberManagementSearch) ||
          m.phone.includes(memberManagementSearch) ||
          m.email.includes(memberManagementSearch)
        )
      : allMembers

    const handleSetRole = (member: AdminMember, newRole: "user" | "subadmin" | "admin") => {
      const roleLabel = newRole === "admin" ? "관리자" : newRole === "subadmin" ? "서브관리자" : "일반회원"
      const reason = prompt(`${member.name}님을 ${roleLabel}(으)로 변경합니다.\n\n변경 사유를 입력하세요:`)
      if (reason !== null) {
        // TODO: setMemberRole API not yet implemented
        console.warn("setMemberRole API not implemented", { memberId: member.id, newRole, reason })
        alert(`${member.name}님이 ${roleLabel}(으)로 변경되었습니다.`)
      }
    }
    
    return (
      <div className="flex flex-col h-full bg-background">
        {/* 헤더 */}
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={() => setShowAdminMemberManagement(false)}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold">회원관리</h1>
          <Badge variant="outline" className="ml-auto bg-red-100 text-red-700 border-red-300">관리자</Badge>
        </div>
        
        <div className="flex-1 overflow-y-auto pb-24">
          {/* 탭 네비게이션 */}
          <div className="flex border-b border-border bg-muted/30">
            {[
              { id: "all", label: "전체 회원" },
              { id: "admins", label: "관리자 목록" },
              { id: "logs", label: "변경 이력" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setMemberManagementTab(tab.id as typeof memberManagementTab)}
                className={cn(
                  "flex-1 py-3 text-sm font-medium transition-colors",
                  memberManagementTab === tab.id
                    ? "text-primary border-b-2 border-primary"
                    : "text-muted-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          
          {/* 전체 회원 탭 */}
          {memberManagementTab === "all" && (
            <div className="p-4 space-y-4">
              {/* 검색 */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="회원 검색 (이름, 전화번호, 이메일)"
                  value={memberManagementSearch}
                  onChange={(e) => setMemberManagementSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              
              <p className="text-sm text-muted-foreground">
                총 {filteredMembers.length}명의 회원 (표시: {Math.min(memberListLimit, filteredMembers.length)}명)
              </p>
              
              {/* 회원 목록 */}
              <div className="space-y-2">
                {filteredMembers.slice(0, memberListLimit).map(member => (
                  <Card key={member.id} className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold",
                          member.role === "admin" ? "bg-red-500" :
                          member.role === "subadmin" ? "bg-amber-500" : "bg-gray-400"
                        )}>
                          {member.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">{member.name}</p>
                            {member.role === "admin" && (
                              <Badge className="bg-red-500 text-white text-xs">관리자</Badge>
                            )}
                            {member.role === "subadmin" && (
                              <Badge className="bg-amber-500 text-white text-xs">서브관리자</Badge>
                            )}
                            {member.isPremiumMember && (
                              <Crown className="w-4 h-4 text-amber-500" />
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{member.phone}</p>
                          <p className="text-xs text-muted-foreground">{member.email}</p>
                          {member.appointedByName && (
                            <p className="text-xs text-blue-600 mt-1">
                              지정: {member.appointedByName} ({new Date(member.appointedAt!).toLocaleDateString('ko-KR')})
                            </p>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex flex-col gap-1">
                        {member.role === "user" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs border-amber-500 text-amber-600 hover:bg-amber-50 bg-transparent"
                            onClick={() => handleSetRole(member, "subadmin")}
                          >
                            서브관리자 지정
                          </Button>
                        )}
                        {member.role === "subadmin" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs border-gray-400 text-gray-600 hover:bg-gray-50 bg-transparent"
                            onClick={() => handleSetRole(member, "user")}
                          >
                            권한 해제
                          </Button>
                        )}
                        {member.role === "admin" && (
                          <span className="text-xs text-red-500 font-medium">대표 관리자</span>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
              
              {/* 더보기 버튼 */}
              {filteredMembers.length > memberListLimit ? (
                <Button
                  variant="outline"
                  className="w-full mt-4 mb-8 bg-transparent"
                  onClick={() => setMemberListLimit(prev => prev + 20)}
                >
                  더보기 ({filteredMembers.length - memberListLimit}명 남음)
                </Button>
              ) : (
                <p className="text-center text-sm text-muted-foreground py-4">모든 회원을 표시했습니다.</p>
              )}
            </div>
          )}
          
          {/* 관리자 목록 탭 */}
          {memberManagementTab === "admins" && (
            <div className="p-4 space-y-4">
              <Card className="p-4 bg-red-50 border-red-200">
                <h3 className="font-semibold text-red-700 mb-2">대표 관리자</h3>
                <p className="text-sm text-muted-foreground mb-2">
                  아래 전화번호로 가입 시 자동으로 관리자 권한이 부여됩니다.
                </p>
                <div className="bg-white rounded-lg p-3 border space-y-1">
                  <p className="font-mono text-sm">010-8672-0344</p>
                  <p className="font-mono text-sm">010-2812-1228</p>
                  <p className="font-mono text-sm">010-9629-1025</p>
                </div>
              </Card>
              
              <div className="space-y-3">
                <h3 className="font-semibold flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  관리자 목록
                  <Badge variant="outline">{admins.length}명</Badge>
                </h3>
                
                {admins.map(admin => (
                  <Card key={admin.id} className={cn(
                    "p-4",
                    admin.role === "admin" ? "border-red-300 bg-red-50/50" : "border-amber-300 bg-amber-50/50"
                  )}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold",
                          admin.role === "admin" ? "bg-red-500" : "bg-amber-500"
                        )}>
                          {admin.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">{admin.name}</p>
                            <Badge className={cn(
                              "text-xs text-white",
                              admin.role === "admin" ? "bg-red-500" : "bg-amber-500"
                            )}>
                              {admin.role === "admin" ? "관리자" : "서브관리자"}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{admin.phone}</p>
                        </div>
                      </div>
                      
                      {admin.role === "subadmin" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs bg-transparent"
                          onClick={() => handleSetRole(admin, "user")}
                        >
                          권한 해제
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
                
                {admins.length === 0 && (
                  <p className="text-center py-8 text-muted-foreground">등록된 관리자가 없습니다.</p>
                )}
              </div>
            </div>
          )}
          
          {/* 변경 이력 탭 */}
          {memberManagementTab === "logs" && (
            <div className="p-4 space-y-3">
              <h3 className="font-semibold">권한 변경 이력</h3>
              
              {roleChangeLogs.length > 0 ? (
                roleChangeLogs.map(log => (
                  <Card key={log.id} className="p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium">{log.targetMemberName}</p>
                        <p className="text-sm text-muted-foreground">{log.targetMemberPhone}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {log.previousRole === "admin" ? "관리자" : log.previousRole === "subadmin" ? "서브관리자" : "일반회원"}
                          </Badge>
                          <span className="text-xs">→</span>
                          <Badge className={cn(
                            "text-xs text-white",
                            log.newRole === "admin" ? "bg-red-500" :
                            log.newRole === "subadmin" ? "bg-amber-500" : "bg-gray-400"
                          )}>
                            {log.newRole === "admin" ? "관리자" : log.newRole === "subadmin" ? "서브관리자" : "일반회원"}
                          </Badge>
                        </div>
                        {log.reason && (
                          <p className="text-xs text-muted-foreground mt-1">사유: {log.reason}</p>
                        )}
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        <p>{log.changedByName}</p>
                        <p>{new Date(log.createdAt || log.date).toLocaleDateString('ko-KR')}</p>
                      </div>
                    </div>
                  </Card>
                ))
              ) : (
                <p className="text-center py-8 text-muted-foreground">권한 변경 이력이 없습니다.</p>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }
  
  // 관리자: 캐시 포인트 통합 관리 화면
  if (showAdminCashManagement) {
    const allUsersCash = getAllUsersCash()
    const statistics = getCashStatistics()
    
    // 검색 필터링
    const filteredUsers = allUsersCash.filter(user => 
      adminUserSearch === "" || 
      user.userId.toLowerCase().includes(adminUserSearch.toLowerCase()) ||
      user.virtualAccount.accountHolder.toLowerCase().includes(adminUserSearch.toLowerCase())
    )
    
    return (
      <div className="flex flex-col h-full bg-background">
        {/* 헤더 */}
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={() => setShowAdminCashManagement(false)}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold">포인트 통합 관리</h1>
          <Badge variant="outline" className="ml-auto bg-red-100 text-red-700 border-red-300">관리자</Badge>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {/* 탭 네비게이션 */}
          <div className="flex border-b border-border bg-muted/30">
            {[
              { id: "overview", label: "통계 요약" },
              { id: "users", label: "사용자 목록" },
              { id: "transactions", label: "전체 거래내역" },
              { id: "holds", label: "홀드 관리" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setAdminCashTab(tab.id as typeof adminCashTab)}
                className={cn(
                  "flex-1 py-3 text-sm font-medium transition-colors",
                  adminCashTab === tab.id
                    ? "text-primary border-b-2 border-primary"
                    : "text-muted-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          
          <div className="p-4 space-y-4">
            {/* 통계 요약 탭 */}
            {adminCashTab === "overview" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Card className="p-4">
                    <p className="text-xs text-muted-foreground mb-1">총 사용자 수</p>
                    <p className="text-2xl font-bold">{statistics.totalUsers}명</p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-xs text-muted-foreground mb-1">전체 포인트 합계</p>
                    <p className="text-2xl font-bold text-primary">{statistics.totalCashSum.toLocaleString()}P</p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-xs text-muted-foreground mb-1">홀드 포인트 합계</p>
                    <p className="text-2xl font-bold text-amber-600">{statistics.totalHoldSum.toLocaleString()}P</p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-xs text-muted-foreground mb-1">사용가능 포인트 합계</p>
                    <p className="text-2xl font-bold text-green-600">{statistics.totalAvailableSum.toLocaleString()}P</p>
                  </Card>
                </div>
                
                <Card className="p-4">
                  <h3 className="font-semibold mb-3">최근 거래 현황</h3>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between py-2 border-b">
                      <span className="text-sm text-muted-foreground">오늘 충전 건수</span>
                      <span className="font-medium">{statistics.todayChargeCount}건</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b">
                      <span className="text-sm text-muted-foreground">오늘 충전 금액</span>
                      <span className="font-medium text-blue-600">+{(statistics.todayChargeAmount / 10000).toLocaleString()}만원</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b">
                      <span className="text-sm text-muted-foreground">오늘 사용 건수</span>
                      <span className="font-medium">{statistics.todayUsageCount}건</span>
                    </div>
                    <div className="flex items-center justify-between py-2">
                      <span className="text-sm text-muted-foreground">오늘 사용 금액</span>
                      <span className="font-medium text-red-600">-{statistics.todayUsageAmount.toLocaleString()}원</span>
                    </div>
                  </div>
                </Card>
                
                <Card className="p-4 border-amber-200 bg-amber-50/50">
                  <h3 className="font-semibold mb-2">홀드 현황</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    현재 {statistics.activeHoldsCount}건의 발주가 홀드 상태입니다.
                  </p>
                  <Button 
                    variant="outline" 
                    className="w-full bg-transparent"
                    onClick={() => setAdminCashTab("holds")}
                  >
                    홀드 관리로 이동
                  </Button>
                </Card>
              </div>
            )}
            
            {/* 사용자 목록 탭 */}
            {adminCashTab === "users" && (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="사용자 ID 또는 이름 검색"
                    value={adminUserSearch}
                    onChange={(e) => setAdminUserSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
                
                <div className="space-y-2">
                  {filteredUsers.map((user) => (
                    <Card key={user.userId} className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <User className="h-4 w-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium text-sm">{user.virtualAccount.accountHolder}</p>
                            <p className="text-xs text-muted-foreground">{user.userId}</p>
                          </div>
                        </div>
                        <Badge variant="outline" className={user.holdCash > 0 ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"}>
                          {user.holdCash > 0 ? "홀드 있음" : "정상"}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-2 text-center bg-muted/30 rounded-lg p-2">
                        <div>
                          <p className="text-xs text-muted-foreground">전체</p>
                          <p className="font-semibold text-sm">{user.totalCash.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">홀드</p>
                          <p className="font-semibold text-sm text-amber-600">{user.holdCash.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">가용</p>
                          <p className="font-semibold text-sm text-green-600">{user.availableCash.toLocaleString()}</p>
                        </div>
                      </div>
                      
<div className="flex gap-2 mt-3">
  <Button variant="outline" size="sm" className="flex-1 text-xs bg-transparent">
  상세보기
  </Button>
  <Button 
  variant="outline" 
  size="sm" 
  className="flex-1 text-xs bg-transparent"
  onClick={() => {
    setSelectedUserForCharge(user)
    setShowChargeManagement(true)
    setManualChargeAmount("")
    setManualChargeReason("")
    setManualChargeType("charge")
    setDepositApproveDate(new Date().toISOString().split("T")[0])
  }}
  >
  충전관리
  </Button>
  </div>
  {/* 입금 확인 요청 뱃지 */}
  {(user.depositRequests?.filter(r => r.status === "pending").length || 0) > 0 && (
  <div className="mt-2 p-2 bg-blue-50 rounded-lg border border-blue-200">
    <p className="text-xs text-blue-700 font-medium">
      입금 확인 요청 {user.depositRequests?.filter(r => r.status === "pending").length}건
    </p>
  </div>
  )}
  </Card>
  ))}
  
  {filteredUsers.length === 0 && (
  <div className="text-center py-8 text-muted-foreground">
  검색 결과가 없습니다
  </div>
  )}
                </div>
              </div>
            )}
            
            {/* 전체 거래내역 탭 */}
            {adminCashTab === "transactions" && (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="text-xs bg-transparent">전체</Button>
                  <Button variant="ghost" size="sm" className="text-xs">충전</Button>
                  <Button variant="ghost" size="sm" className="text-xs">사용</Button>
                  <Button variant="ghost" size="sm" className="text-xs">환불</Button>
                </div>
                
                <div className="border border-border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-2 py-2 text-left font-medium text-xs">일시</th>
                        <th className="px-2 py-2 text-left font-medium text-xs">사용자</th>
                        <th className="px-2 py-2 text-right font-medium text-xs">금액</th>
                        <th className="px-2 py-2 text-center font-medium text-xs">유형</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allUsersCash.flatMap(user =>
                        (user.transactions ?? []).map(tx => ({...tx, userName: user.virtualAccount.accountHolder}))
                      ).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 20).map((tx, idx) => (
                        <tr key={tx.id} className={idx % 2 === 0 ? "bg-white dark:bg-background" : "bg-muted/20"}>
                          <td className="px-2 py-2 text-muted-foreground text-xs">{formatTransactionDate(tx.date)}</td>
                          <td className="px-2 py-2 text-xs">{tx.userName}</td>
                          <td className={`px-2 py-2 text-right font-medium text-xs ${tx.amount > 0 ? "text-blue-600" : "text-red-500"}`}>
                            {tx.amount > 0 ? "+" : ""}{tx.amount.toLocaleString()}
                          </td>
                          <td className={`px-2 py-2 text-center text-xs ${getTransactionTypeColor(tx.type)}`}>
                            {getTransactionTypeLabel(tx.type)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            
            {/* 홀드 관리 탭 */}
            {adminCashTab === "holds" && (
              <div className="space-y-4">
                <Card className="p-3 bg-amber-50/50 border-amber-200">
                  <p className="text-sm text-amber-800">
                    홀드 캐시는 발주 수주 후 전체 작업 완료 시까지 잠긴 금액입니다.
                    부분 취소 시 완료된 일수만큼 정산되고 나머지는 환불됩니다.
                  </p>
                </Card>
                
                {allUsersCash.flatMap(user =>
                  (user.heldItems ?? []).filter(h => h.status === "held").map(h => ({
                    ...h, 
                    userName: user.virtualAccount.accountHolder,
                    oderId: user.oderId
                  }))
                ).map((hold) => (
                  <Card key={hold.id} className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-medium">발주 #{(hold.orderId || "").slice(-6)}</p>
                        <p className="text-xs text-muted-foreground">{hold.userName}</p>
                      </div>
                      <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-300">
                        {hold.completedDays}/{hold.totalDays}일 완료
                      </Badge>
                    </div>
                    
                    <div className="flex items-center justify-between py-2 bg-muted/30 rounded px-3 mb-3">
                      <span className="text-sm">홀드 금액</span>
                      <span className="font-bold text-amber-700">{hold.amount.toLocaleString()}원</span>
                    </div>
                    
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1 text-xs bg-transparent">
                        일차 완료 처리
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1 text-xs text-green-600 border-green-300 bg-transparent">
                        전체 정산
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1 text-xs text-red-600 border-red-300 bg-transparent">
                        부분 취소
                      </Button>
                    </div>
                  </Card>
                ))}
                
                {allUsersCash.flatMap(u => (u.heldItems ?? []).filter(h => h.status === "held")).length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    현재 홀드된 캐시가 없습니다
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        
{/* 하단 여백 */}
  <div className="h-24" />
  
  {/* 충전관리 모달 */}
  {showChargeManagement && selectedUserForCharge && (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pb-20 sm:pb-4">
      <div className="absolute inset-0 bg-black/50" onClick={() => setShowChargeManagement(false)} />
      <div className="relative z-10 bg-card w-full max-w-md rounded-2xl overflow-hidden max-h-[85vh] flex flex-col">
        {/* 모달 헤더 */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold">충전관리</h3>
            <Badge variant="outline">{selectedUserForCharge.virtualAccount.accountHolder}</Badge>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setShowChargeManagement(false)}>
            <X className="h-5 w-5" />
          </Button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 현재 캐시 현황 */}
          <Card className="p-3 bg-muted/30">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-muted-foreground">전체</p>
                <p className="font-bold">{selectedUserForCharge.totalCash.toLocaleString()}P</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">홀드</p>
                <p className="font-bold text-amber-600">{selectedUserForCharge.holdCash.toLocaleString()}P</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">가용</p>
                <p className="font-bold text-green-600">{selectedUserForCharge.availableCash.toLocaleString()}P</p>
              </div>
            </div>
          </Card>
          
          {/* 입금 확인 요청 목록 */}
          {(selectedUserForCharge.depositRequests?.filter(r => r.status === "pending").length || 0) > 0 && (
            <div>
              <h4 className="font-semibold mb-2 text-sm">입금 확인 요청</h4>
              <div className="space-y-2">
                {selectedUserForCharge.depositRequests?.filter(r => r.status === "pending").map(request => (
                  <Card key={request.id} className="p-3 border-blue-200 bg-blue-50/50">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-medium">{request.amount.toLocaleString()}원</p>
                        <p className="text-xs text-muted-foreground">
                          입금일: {request.depositDate} | 요청일: {formatTransactionDate(request.requestedAt || "")}
                        </p>
                        {request.note && (
                          <p className="text-xs text-blue-600 mt-1">{request.note}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 mt-2">
                      <Input
                        type="date"
                        value={depositApproveDate}
                        onChange={(e) => setDepositApproveDate(e.target.value)}
                        className="flex-1 text-xs h-8"
                      />
                      <Button 
                        size="sm" 
                        className="text-xs h-8"
                        onClick={() => {
                          approveDepositRequest(
                            request.id,
                            selectedUserForCharge.userId,
                            "admin-001",
                            "관리자",
                            depositApproveDate
                          )
                          alert(`${request.amount.toLocaleString()}원 충전 완료`)
                          setShowChargeManagement(false)
                        }}
                      >
                        승인
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="text-xs h-8 text-red-600 border-red-300 bg-transparent"
                        onClick={() => {
                          const reason = prompt("거절 사유를 입력하세요:")
                          if (reason) {
                            rejectDepositRequest(
                              request.id,
                              selectedUserForCharge.userId,
                              "admin-001",
                              "관리자",
                              reason
                            )
                            alert("요청이 거절되었습니다.")
                            setShowChargeManagement(false)
                          }
                        }}
                      >
                        거절
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
          
          {/* 수동 충전/차감 */}
          <div>
            <h4 className="font-semibold mb-2 text-sm">수동 캐시 관리</h4>
            <Card className="p-3">
              <div className="flex gap-2 mb-3">
                <Button 
                  variant={manualChargeType === "charge" ? "default" : "outline"}
                  size="sm"
                  className={cn("flex-1 text-xs", manualChargeType !== "charge" && "bg-transparent")}
                  onClick={() => setManualChargeType("charge")}
                >
                  충전
                </Button>
                <Button 
                  variant={manualChargeType === "deduct" ? "default" : "outline"}
                  size="sm"
                  className={cn("flex-1 text-xs", manualChargeType !== "deduct" && "bg-transparent")}
                  onClick={() => setManualChargeType("deduct")}
                >
                  차감
                </Button>
              </div>
              
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">금액 (원)</label>
                  <Input
                    type="number"
                    placeholder="금액 입력"
                    value={manualChargeAmount}
                    onChange={(e) => setManualChargeAmount(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">사유</label>
                  <Input
                    placeholder="사유 입력 (필수)"
                    value={manualChargeReason}
                    onChange={(e) => setManualChargeReason(e.target.value)}
                  />
                </div>
                <Button 
                  className="w-full"
                  disabled={!manualChargeAmount || !manualChargeReason}
                  onClick={() => {
                    const amount = parseInt(manualChargeAmount)
                    if (manualChargeType === "charge") {
                      const result = adminManualCharge(
                        selectedUserForCharge.userId,
                        amount,
                        "admin-001",
                        "관리자",
                        manualChargeReason
                      )
                      if (result) {
                        alert(`${amount.toLocaleString()}원 충전 완료`)
                        setShowChargeManagement(false)
                      }
                    } else {
                      const result = adminManualDeduct(
                        selectedUserForCharge.userId,
                        amount,
                        "admin-001",
                        "관리자",
                        manualChargeReason
                      )
                      if (result) {
                        alert(`${amount.toLocaleString()}원 차감 완료`)
                        setShowChargeManagement(false)
                      } else {
                        alert("가용 캐시가 부족합니다.")
                      }
                    }
                  }}
                >
                  {manualChargeType === "charge" ? "충전하기" : "차감하기"}
                </Button>
              </div>
            </Card>
          </div>
          
          {/* 충전 로그 */}
          <div>
            <h4 className="font-semibold mb-2 text-sm">충전 로그</h4>
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-2 py-2 text-left">일시</th>
                    <th className="px-2 py-2 text-left">유형</th>
                    <th className="px-2 py-2 text-right">금액</th>
                    <th className="px-2 py-2 text-left">관리자</th>
                  </tr>
                </thead>
                <tbody>
                  {getAdminChargeLogs(selectedUserForCharge.userId).slice(0, 10).map((log, idx) => (
                    <tr key={log.id} className={idx % 2 === 0 ? "bg-white dark:bg-background" : "bg-muted/20"}>
                      <td className="px-2 py-2 text-muted-foreground">{formatTransactionDate(log.createdAt || "")}</td>
                      <td className="px-2 py-2">
                        <Badge variant="outline" className={cn(
                          "text-[10px] py-0",
                          log.type === "deposit_approve" && "bg-blue-100 text-blue-700",
                          log.type === "manual_charge" && "bg-green-100 text-green-700",
                          log.type === "manual_deduct" && "bg-red-100 text-red-700",
                          log.type === "deposit_reject" && "bg-gray-100 text-gray-700"
                        )}>
                          {log.type === "deposit_approve" ? "입금승인" : 
                           log.type === "manual_charge" ? "수동충전" :
                           log.type === "manual_deduct" ? "수동차감" : "입금거절"}
                        </Badge>
                      </td>
                      <td className={cn(
                        "px-2 py-2 text-right font-medium",
                        log.amount > 0 ? "text-blue-600" : "text-red-500"
                      )}>
                        {log.amount > 0 ? "+" : ""}{log.amount.toLocaleString()}
                      </td>
                      <td className="px-2 py-2">{log.adminName}</td>
                    </tr>
                  ))}
                  {getAdminChargeLogs(selectedUserForCharge.userId).length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-2 py-4 text-center text-muted-foreground">
                        로그가 없습니다
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )}
  </div>
  )
  }
  
  // 단가표 화면
  if (showPriceTable) {
// 중앙 단가표 데이터 사용 (price-calculator.ts에서 import)
  // 스카이 단가표 데이터 변환
  const skyPriceData = skyPriceTable.map(row => ({
    ton: row.ton,
    lengths: row.lengths.join(", "),
    basic: row.basic,
    halfDay: row.halfDay,
    hour5: row.hour5,
    fullDay: row.fullDay,
    extraHour: row.extraHour,
    monthly: row.monthly
  }))
    
  // 사다리 단가표 데이터 변환
  const ladderPriceData = ladderPriceTable.map(row => ({
    floor: row.floor,
    height: `${row.height}M`,
    onsite: { hour1: row.onsite.hour1, hour4: row.onsite.hour4, hour8: row.onsite.hour8, hourExtra: row.onsite.extraHour },
    moving: row.moving
  }))
  
  // 사다리 이삿짐 단가표 (이동 편의를 위해 분리)
  const ladderMovingPriceData = ladderPriceData.map(item => ({
    floor: item.floor,
    prices: item.moving
  }))
  
  // 사다리 현장 단가표 (이동 편의를 위해 분리)
  const ladderOnsitePriceData = ladderPriceData.map(item => ({
    floor: item.floor,
    prices: item.onsite
  }))
    
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 border-b">
          <button onClick={() => setShowPriceTable(false)}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">단가표</h1>
        </header>
        
        <div className="flex-1 overflow-y-auto">
          {/* 탭 */}
          <div className="flex border-b bg-muted/30">
            <button
              onClick={() => setPriceTableTab("sky")}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                priceTableTab === "sky" ? "text-primary border-b-2 border-primary" : "text-muted-foreground"
              }`}
            >
              스카이
            </button>
            <button
              onClick={() => setPriceTableTab("ladder-moving")}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                priceTableTab === "ladder-moving" ? "text-primary border-b-2 border-primary" : "text-muted-foreground"
              }`}
            >
              사다리 이삿짐
            </button>
            <button
              onClick={() => setPriceTableTab("ladder-onsite")}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                priceTableTab === "ladder-onsite" ? "text-primary border-b-2 border-primary" : "text-muted-foreground"
              }`}
            >
              사다리 현장
            </button>
          </div>
          
          <div className="p-4">
{priceTableTab === "sky" && (
  <div>
  <p className="text-sm text-muted-foreground mb-4">
  스카이 장비 단가표 (단위: 만원)
  </p>
  <div className="overflow-x-auto">
  <table className="w-full text-xs border-collapse">
  <thead>
  <tr className="bg-muted/50">
  <th className="p-2 border text-left sticky left-0 bg-muted/50 min-w-[70px]">장비/차종</th>
  <th className="p-2 border text-center min-w-[80px]">길이(M)</th>
  <th className="p-2 border text-center min-w-[50px]">기본<br/><span className="text-[10px] text-muted-foreground">(1시간)</span></th>
  <th className="p-2 border text-center min-w-[50px]">반나절<br/><span className="text-[10px] text-muted-foreground">(1~4h)</span></th>
  <th className="p-2 border text-center min-w-[40px]">5시간</th>
  <th className="p-2 border text-center min-w-[50px]">하루<br/><span className="text-[10px] text-muted-foreground">(5~8h)</span></th>
  <th className="p-2 border text-center min-w-[40px]">추가<br/>1시간</th>
  <th className="p-2 border text-center min-w-[50px]">월대</th>
  </tr>
  </thead>
  <tbody>
  {skyPriceData.map((row, idx) => (
  <tr key={idx} className="hover:bg-muted/30">
  <td className="p-2 border font-medium sticky left-0 bg-background">{row.ton}</td>
  <td className="p-2 border text-center text-muted-foreground">{row.lengths}</td>
  <td className="p-2 border text-center">{row.basic}</td>
  <td className="p-2 border text-center">{row.halfDay}</td>
  <td className="p-2 border text-center">{row.hour5}</td>
  <td className="p-2 border text-center font-medium text-primary">{row.fullDay}</td>
  <td className="p-2 border text-center text-amber-600">+{row.extraHour}</td>
  <td className="p-2 border text-center text-muted-foreground">{row.monthly}</td>
  </tr>
  ))}
  </tbody>
  </table>
  </div>
<p className="text-xs text-muted-foreground mt-4">
  * 기본: 1시간 이하 / 반나절: 1시간 이상~4시간 이하 / 하루: 5시간 이상~8시간<br/>
  * 실제 가격은 작업 내용, 지역에 따라 달라질 수 있습니다.<br/>
  * 야간작업은 1.5배 적용(19시~익일6시) / 심야작업은 2배 적용(22시~익일06시)
  </p>
  
  {/* 구단가/중단가/신단가 기준표 */}
  <div className="mt-8">
  <h3 className="font-semibold mb-3 text-sm">가격 등급 기준표</h3>
  <p className="text-xs text-muted-foreground mb-3">
  발주 금액이 어떤 등급에 해당하는지 확인하세요.
  </p>
  <div className="flex gap-2 mb-4 text-xs">
  <span className="px-2 py-1 rounded bg-amber-100 text-amber-700">구단가</span>
  <span className="px-2 py-1 rounded bg-blue-100 text-blue-700">중단가</span>
  <span className="px-2 py-1 rounded bg-green-100 text-green-700">신단가</span>
  </div>
  
  {/* 카드 형태로 세로 배치 */}
  <div className="space-y-3">
  {[
  { ton: "1톤", lengths: "16~21M", old: { basic: "~25만", half: "~35만", full: "~55만" }, mid: { basic: "25~30만", half: "35~40만", full: "55~60만" }, new: { basic: "30만~", half: "40만~", full: "60만~" } },
  { ton: "2.5톤", lengths: "22~25M", old: { basic: "~25만", half: "~35만", full: "~55만" }, mid: { basic: "25~30만", half: "35~40만", full: "55~60만" }, new: { basic: "30만~", half: "40만~", full: "60만~" } },
  { ton: "3.5톤", lengths: "28~35M", old: { basic: "~25만", half: "~35만", full: "~55만" }, mid: { basic: "25~30만", half: "35~40만", full: "55~60만" }, new: { basic: "30만~", half: "40만~", full: "60만~" } },
  { ton: "5톤", lengths: "38~45M", old: { basic: "~35만", half: "~45만", full: "~65만" }, mid: { basic: "35~45만", half: "45~55만", full: "65~70만" }, new: { basic: "45만~", half: "55만~", full: "70만~" } },
  { ton: "5톤", lengths: "50~54M", old: { basic: "~45만", half: "~65만", full: "~90만" }, mid: { basic: "45~55만", half: "65~90만", full: "90~100만" }, new: { basic: "55만~", half: "90만~", full: "100만~" } },
  { ton: "18톤", lengths: "58~60M", old: { basic: "~85만", half: "~85만", full: "~110만" }, mid: { basic: "85~100만", half: "85~100만", full: "110~120만" }, new: { basic: "100만~", half: "100만~", full: "120만~" } },
  { ton: "18톤", lengths: "65~70M", old: { basic: "~100만", half: "~100만", full: "~130만" }, mid: { basic: "100~130만", half: "100~130만", full: "130~150만" }, new: { basic: "130만~", half: "130만~", full: "150만~" } },
  { ton: "19톤", lengths: "75M", old: { basic: "~110만", half: "~110만", full: "~160만" }, mid: { basic: "110~160만", half: "110~160만", full: "160~180만" }, new: { basic: "160만~", half: "160만~", full: "180만~" } },
  { ton: "굴절3.5톤", lengths: "28M", old: { basic: "~60만", half: "~60만", full: "~80만" }, mid: { basic: "60~80만", half: "60~80만", full: "80~90만" }, new: { basic: "80만~", half: "80만~", full: "90만~" } },
  { ton: "굴절5톤", lengths: "40~45M", old: { basic: "~85만", half: "~85만", full: "~110만" }, mid: { basic: "85~110만", half: "85~110만", full: "110~120만" }, new: { basic: "110만~", half: "110만~", full: "120만~" } },
  { ton: "굴절60M", lengths: "60M", old: { basic: "~230만", half: "~230만", full: "~230만" }, mid: { basic: "230~300만", half: "230~300만", full: "230~300만" }, new: { basic: "300만~", half: "300만~", full: "300만~" } },
  { ton: "굴절70M", lengths: "70M", old: { basic: "~330만", half: "~330만", full: "~330만" }, mid: { basic: "330~350만", half: "330~350만", full: "330~350만" }, new: { basic: "350만~", half: "350만~", full: "350만~" } },
  ].map((row, idx) => (
  <Card key={idx} className="p-3">
  <div className="flex items-center justify-between mb-2">
  <span className="font-semibold text-sm">{row.ton}</span>
  <span className="text-xs text-muted-foreground">{row.lengths}</span>
  </div>
  <div className="grid grid-cols-3 gap-2 text-[11px]">
  <div className="space-y-1">
  <div className="font-medium text-amber-700 text-center">구단가</div>
  <div className="bg-amber-50 rounded p-1.5 text-center space-y-0.5">
  <div>기본: {row.old.basic}</div>
  <div>반나절: {row.old.half}</div>
  <div>하루: {row.old.full}</div>
  </div>
  </div>
  <div className="space-y-1">
  <div className="font-medium text-blue-700 text-center">중단가</div>
  <div className="bg-blue-50 rounded p-1.5 text-center space-y-0.5">
  <div>기본: {row.mid.basic}</div>
  <div>반나절: {row.mid.half}</div>
  <div>하루: {row.mid.full}</div>
  </div>
  </div>
  <div className="space-y-1">
  <div className="font-medium text-green-700 text-center">신단가</div>
  <div className="bg-green-50 rounded p-1.5 text-center space-y-0.5">
  <div>기본: {row.new.basic}</div>
  <div>반나절: {row.new.half}</div>
  <div>하루: {row.new.full}</div>
  </div>
  </div>
  </div>
  </Card>
  ))}
  </div>
  
  <p className="text-xs text-muted-foreground mt-4">
  * 수수료: 구단가 +0원 / 중단가 +10,000원 / 신단가 +20,000원
  </p>
  
  {/* 야간/심야 등급 판정 기준 안내 */}
  <Card className="mt-6 p-4 border-blue-200 bg-blue-50/30">
  <h4 className="font-semibold text-sm mb-2">야간/심야 등급 판정 기준</h4>
  <p className="text-xs text-muted-foreground mb-3">
  야간/심야 시간대에는 등급 판정 기준 금액이 아래 배율만큼 상향 적용됩니다.
  </p>
  <div className="space-y-2">
  <div className="flex items-center justify-between text-sm py-1.5 px-2 rounded bg-background">
  <div className="flex items-center gap-2">
  <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
  <span>주간 (06시 ~ 19시)</span>
  </div>
  <span className="font-medium text-muted-foreground">기준 그대로</span>
  </div>
  <div className="flex items-center justify-between text-sm py-1.5 px-2 rounded bg-amber-100/50">
  <div className="flex items-center gap-2">
  <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
  <span>야간 (19시 ~ 22시)</span>
  </div>
  <span className="font-medium text-amber-700">기준 x 1.5</span>
  </div>
  <div className="flex items-center justify-between text-sm py-1.5 px-2 rounded bg-red-100/50">
  <div className="flex items-center gap-2">
  <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
  <span>심야 (22시 ~ 익일 06시)</span>
  </div>
  <span className="font-medium text-red-700">기준 x 2.0</span>
  </div>
  </div>
  <div className="mt-3 p-2 bg-muted/50 rounded text-xs">
  <p className="font-medium mb-1">예시) 5톤 38~45M, 하루 기준</p>
  <p className="text-muted-foreground">
  - 주간: 구단가 ~65만 / 중단가 65~70만 / 신단가 70만~<br/>
  - 야간: 구단가 ~97.5만 / 중단가 97.5~105만 / 신단가 105만~<br/>
  - 심야: 구단가 ~130만 / 중단가 130~140만 / 신단가 140만~
  </p>
  </div>
  </Card>
  </div>
  
  {/* 하단 여백 (GNB 가림 방지) */}
  <div className="h-24" />
  </div>
  )}
            
{priceTableTab === "ladder-moving" && (
  <div>
  <p className="text-sm text-muted-foreground mb-4">
  사다리 이삿짐 단가표 (층수별, 톤수별 / 단위: 만원)<br/>
  상·하차 선택 시 금액이 2배 적용됩니다.
  </p>
  <div className="overflow-x-auto">
  <table className="w-full text-xs border-collapse">
  <thead>
  <tr className="bg-blue-100">
  <th className="p-2 border text-center sticky left-0 bg-blue-100 min-w-[60px]">층수</th>
  <th className="p-2 border text-center min-w-[40px]">1톤</th>
  <th className="p-2 border text-center min-w-[40px]">5톤</th>
  <th className="p-2 border text-center min-w-[40px]">6톤</th>
  <th className="p-2 border text-center min-w-[40px]">7.5톤</th>
  <th className="p-2 border text-center min-w-[40px]">10톤</th>
  <th className="p-2 border text-center min-w-[45px]">12.5톤</th>
  <th className="p-2 border text-center min-w-[40px]">15톤</th>
  <th className="p-2 border text-center min-w-[45px]">17.5톤</th>
  <th className="p-2 border text-center min-w-[40px]">20톤</th>
  </tr>
  </thead>
  <tbody>
  {ladderPriceData.map((row) => (
  <tr key={row.floor} className="hover:bg-blue-50">
  <td className="p-2 border font-medium text-center sticky left-0 bg-green-100">{row.floor}</td>
  <td className="p-2 border text-center">{row.moving["1톤"]}</td>
  <td className="p-2 border text-center">{row.moving["5톤"]}</td>
  <td className="p-2 border text-center">{row.moving["6톤"]}</td>
  <td className="p-2 border text-center">{row.moving["7.5톤"]}</td>
  <td className="p-2 border text-center">{row.moving["10톤"]}</td>
  <td className="p-2 border text-center">{row.moving["12.5톤"]}</td>
  <td className="p-2 border text-center">{row.moving["15톤"]}</td>
  <td className="p-2 border text-center">{row.moving["17.5톤"]}</td>
  <td className="p-2 border text-center">{row.moving["20톤"]}</td>
  </tr>
  ))}
  </tbody>
  </table>
  </div>
  <p className="text-xs text-muted-foreground mt-4">
  * 짐 톤수에 따라 가격이 결정됩니다.<br/>
  * 상·하차 선택 시 표시 금액의 2배가 적용됩니다.
  </p>
  </div>
  )}
            
{priceTableTab === "ladder-onsite" && (
  <div>
  <p className="text-sm text-muted-foreground mb-4">
  사다리 현장 단가표 (층수별, 시간별 / 단위: 만원)
  </p>
  <div className="overflow-x-auto">
  <table className="w-full text-xs border-collapse">
  <thead>
  <tr className="bg-amber-100">
  <th className="p-2 border text-center sticky left-0 bg-amber-100 min-w-[60px]">층수</th>
  <th className="p-2 border text-center min-w-[50px]">높이(m)</th>
  <th className="p-2 border text-center min-w-[55px]">1시간<br/><span className="text-[10px] text-muted-foreground">(기본)</span></th>
  <th className="p-2 border text-center min-w-[55px]">4시간<br/><span className="text-[10px] text-muted-foreground">(반나절)</span></th>
  <th className="p-2 border text-center min-w-[55px]">8시간<br/><span className="text-[10px] text-muted-foreground">(하루)</span></th>
  <th className="p-2 border text-center min-w-[50px]">추가<br/>1시간</th>
  </tr>
  </thead>
  <tbody>
  {ladderPriceData.map((row) => (
  <tr key={row.floor} className="hover:bg-amber-50">
  <td className="p-2 border font-medium text-center sticky left-0 bg-amber-50">{row.floor}</td>
  <td className="p-2 border text-center text-muted-foreground">{row.height}</td>
  <td className="p-2 border text-center">{row.onsite.hour1}</td>
  <td className="p-2 border text-center">{row.onsite.hour4}</td>
  <td className="p-2 border text-center font-medium text-primary">{row.onsite.hour8}</td>
  <td className="p-2 border text-center text-amber-600">+{row.onsite.hourExtra}</td>
  </tr>
  ))}
  </tbody>
  </table>
  </div>
  <p className="text-xs text-muted-foreground mt-4">
  * 작업 시간에 따라 가격이 자동 계산됩니다.<br/>
  * 예: 6시간 = 반나절(4h) + 추가1시간 x 2
  </p>
  </div>
  )}
          </div>
        </div>
      </div>
    )
  }
  
  // 수수료 정책 화면
  if (showFeePolicy) {
    return (
      <div className="flex flex-col h-full bg-background">
        <header className="flex items-center gap-3 px-4 py-3 border-b">
          <button onClick={() => setShowFeePolicy(false)}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">수수료 정책</h1>
        </header>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* 수수료 개요 */}
          <Card className="p-4">
            <h2 className="font-semibold text-lg mb-3">수수료 정책 안내</h2>
            <p className="text-sm text-muted-foreground">
              장비콜 서비스 이용 시 발생하는 수수료 정책입니다.<br/>
              매칭 성공 시에만 수수료가 차감됩니다.
            </p>
          </Card>
          
          {/* 스카이 수수료 */}
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                <Car className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="font-semibold">스카이 수수료</h3>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-sm">기본 수수료</span>
                <span className="font-medium">작업금액의 {FeePolicy.BASE_RATE * 100}%</span>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">단가 등급별 추가 수수료:</p>
                <div className="flex justify-between items-center py-2 bg-muted/30 rounded-lg px-3">
                  <span className="text-sm">신단가 (높은 가격)</span>
                  <span className="font-medium text-primary">+{FeePolicy.SKY_TIER_FEE.new.toLocaleString()}원</span>
                </div>
                <div className="flex justify-between items-center py-2 bg-muted/30 rounded-lg px-3">
                  <span className="text-sm">중단가 (보통 가격)</span>
                  <span className="font-medium text-amber-600">+{FeePolicy.SKY_TIER_FEE.mid.toLocaleString()}원</span>
                </div>
                <div className="flex justify-between items-center py-2 bg-muted/30 rounded-lg px-3">
                  <span className="text-sm">구단가 (낮은 가격)</span>
                  <span className="font-medium text-green-600">+{FeePolicy.SKY_TIER_FEE.old.toLocaleString()}원</span>
                </div>
              </div>
            </div>
          </Card>
          
          {/* 사다리 수수료 */}
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center">
                <Activity className="w-4 h-4 text-amber-600" />
              </div>
              <h3 className="font-semibold">사다리 수수료</h3>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-sm">기본 수수료</span>
                <span className="font-medium">작업금액의 {FeePolicy.BASE_RATE * 100}%</span>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">작업 유형별 추가 수수료:</p>
                <div className="flex justify-between items-center py-2 bg-muted/30 rounded-lg px-3">
                  <span className="text-sm">이삿짐</span>
                  <span className="font-medium text-primary">+{FeePolicy.LADDER_TYPE_FEE.moving.toLocaleString()}원</span>
                </div>
                <div className="flex justify-between items-center py-2 bg-muted/30 rounded-lg px-3">
                  <span className="text-sm">현장</span>
                  <span className="font-medium text-amber-600">+{FeePolicy.LADDER_TYPE_FEE.onsite.toLocaleString()}원</span>
                </div>
              </div>
            </div>
          </Card>
          
          {/* 지정 발주 */}
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                <Users className="w-4 h-4 text-green-600" />
              </div>
              <h3 className="font-semibold">지정 발주</h3>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center py-2">
                <span className="text-sm">지정 발주 수수료</span>
                <span className="font-medium text-green-600">무료</span>
              </div>
              <p className="text-xs text-muted-foreground">
                * 지정차에게 직접 발주 시 수수료가 면제됩니다.<br/>
                * 단, 활동점수는 적립되지 않습니다.
              </p>
            </div>
          </Card>
          
          {/* 수수료 예시 */}
          <Card className="p-4 bg-primary/5 border-primary/20">
            <h3 className="font-semibold mb-3">수수료 계산 예시</h3>
            <div className="space-y-3 text-sm">
              <div className="p-3 bg-background rounded-lg">
                <p className="font-medium mb-1">스카이 5톤 45M, 하루, 70만원 (중단가)</p>
                <p className="text-muted-foreground">
                  기본 10%: 70,000원 + 중단가: 10,000원 = <span className="font-medium text-foreground">총 80,000원</span>
                </p>
              </div>
              <div className="p-3 bg-background rounded-lg">
                <p className="font-medium mb-1">사다리 이삿짐 12층 5톤짐, 25만원</p>
                <p className="text-muted-foreground">
                  기본 10%: 25,000원 + 이삿짐: 3,000원 = <span className="font-medium text-foreground">총 28,000원</span>
                </p>
              </div>
              <div className="p-3 bg-background rounded-lg">
                <p className="font-medium mb-1">사다리 현장 8층, 반나절, 40만원</p>
                <p className="text-muted-foreground">
                  기본 10%: 40,000원 + 현장: 5,000원 = <span className="font-medium text-foreground">총 45,000원</span>
                </p>
              </div>
            </div>
          </Card>
          
          <p className="text-xs text-muted-foreground text-center pb-4">
            수수료 정책은 변경될 수 있으며, 변경 시 사전 공지됩니다.
          </p>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* 데이터 초기화 확인 팝업 */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" />
          <Card className="relative z-10 w-full max-w-sm p-6">
            <h3 className="text-lg font-bold mb-2">데이터 초기화</h3>
            <p className="text-sm text-muted-foreground mb-4">
              모든 수주/발주 데이터, 알림, 사진이 초기화됩니다.
              <br /><br />
              홈 화면의 발주 목록에서 매칭 승인을 통해 내작업에 추가하는 정상적인 플로우를 테스트할 수 있습니다.
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 bg-transparent"
                onClick={() => setShowResetConfirm(false)}
              >
                취소
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleResetData}
              >
                초기화
              </Button>
            </div>
          </Card>
        </div>
      )}
      
      {/* 알림 목록 */}
<NotificationList
	isOpen={showNotifications}
	onClose={() => setShowNotifications(false)}
	onSignatureRequest={handleSignatureRequestFromNotification}
	markAllStoreNotificationsRead={markAllNotificationsRead}
	/>
      
      <div className="flex flex-col h-full">
        <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
          <h1 className="text-xl font-bold text-primary">더보기</h1>
          <NotificationBell 
            onClick={() => setShowNotifications(true)}
            unreadCount={unreadNotificationCount}
          />
        </header>

      <div className="flex-1 overflow-y-auto pb-24">
        {/* 비로그인 시 SNS 로그인 화면 표시 */}
        {!isLoggedIn ? (
          <LoginScreen
            onClose={() => {}}
            onLoginSuccess={() => {}}
            dismissable={false}
          />
        ) : (
          <>
            {/* Profile Card - 로그인된 경우만 표시 */}
            <div className="p-4">
              <Card className="p-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <User className="w-7 h-7 text-primary" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold">{mockProfile.name}</span>
                      <Badge variant="secondary" className="text-xs">
                        {user?.provider === "kakao" ? "카카오" : "네이버"}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{mockProfile.phone}</p>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => {
                      if (confirm("로그아웃 하시겠습니까?")) {
                        logout()
                      }
                    }}
                  >
                    로그아웃
                  </Button>
                </div>
              </Card>
            </div>

{/* Cash Card */}
            <div className="px-4 mb-4">
              <Card className="p-4 bg-gradient-to-r from-primary to-sky-500 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm opacity-90">보유 캐시 (사용가능)</p>
                    <p className="text-2xl font-bold mt-1">{cashPointData.availableCash.toLocaleString()}원</p>
                    {(cashPointData.holdCash > 0 || orderHoldAmount > 0) && (
                      <div className="mt-1.5 space-y-0.5">
                        {cashPointData.holdCash > 0 && (
                          <p className="text-xs opacity-75">수주홀드: {cashPointData.holdCash.toLocaleString()}원</p>
                        )}
                        {orderHoldAmount > 0 && (
                          <p className="text-xs opacity-75">발주홀드: {orderHoldAmount.toLocaleString()}원</p>
                        )}
                      </div>
                    )}
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="bg-white text-primary hover:bg-white/90"
                    onClick={() => setShowCashPointCharge(true)}
                  >
                    충전
                  </Button>
                </div>
              </Card>
            </div>

{/* Menu Sections */}
  {menuSections
    .filter((section) => {
      // adminOnly 섹션은 admin 또는 subadmin만 볼 수 있음
      if ((section as { adminOnly?: boolean }).adminOnly) {
        return user?.role === "admin" || user?.role === "subadmin"
      }
      return true
    })
    .map((section, sectionIdx) => (
  <div key={sectionIdx} className="px-4 mb-3">
  <div className="flex items-center gap-2 mb-2">
  <ChevronRight className={cn("w-4 h-4", (section as { adminOnly?: boolean }).adminOnly ? "text-red-500" : "text-primary")} />
  <span className={cn("text-sm font-semibold", (section as { adminOnly?: boolean }).adminOnly ? "text-red-500" : "text-primary")}>{section.title}</span>
  {(section as { adminOnly?: boolean }).adminOnly && (
  <Badge variant="outline" className="ml-1 text-[10px] py-0 px-1 bg-red-100 text-red-700 border-red-300">관리자</Badge>
  )}
  </div>
  <Card className={cn("divide-y divide-border", (section as { adminOnly?: boolean }).adminOnly && "border-red-200")}>
  {section.items.map((item, itemIdx) => (
  <button
  key={itemIdx}
  className="flex items-center justify-between p-4 w-full text-left hover:bg-muted/50 transition-colors"
  onClick={() => item.action?.()}
  >
  <div className="flex items-center gap-3">
  <item.icon className={cn("w-5 h-5", (section as { adminOnly?: boolean }).adminOnly ? "text-red-500" : "text-muted-foreground")} />
  <span className="font-medium">{item.label}</span>
  {(item as any).subLabel && (
  <span className="text-xs text-muted-foreground">{(item as any).subLabel}</span>
  )}
  </div>
                      <div className="flex items-center gap-2">
                        {(item as any).badge && (
                          <span className="text-primary font-medium text-sm">{(item as any).badge}</span>
                        )}
                        <ChevronRight className="w-5 h-5 text-muted-foreground" />
                      </div>
                    </button>
                  ))}
                </Card>
              </div>
            ))}

            {/* App Info */}
            <div className="px-4 py-4">
              <p className="text-center text-xs text-muted-foreground">
                장비GO v1.0.0 | © 2026 장비GO. All rights reserved.
              </p>
            </div>
          </>
        )}
      </div>
    </div>

    {/* 차량 사진 미리보기 라이트박스 */}
    {vehiclePreviewPhoto && (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90"
        onClick={() => setVehiclePreviewPhoto(null)}
      >
        <button
          className="absolute top-4 right-4 w-10 h-10 bg-white/20 rounded-full flex items-center justify-center z-10"
          onClick={() => setVehiclePreviewPhoto(null)}
        >
          <X className="w-6 h-6 text-white" />
        </button>
        <img
          src={vehiclePreviewPhoto}
          alt="차량 사진 미리보기"
          className="max-w-[90vw] max-h-[90vh] object-contain"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    )}
    </>
  )
}
