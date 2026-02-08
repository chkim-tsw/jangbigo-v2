"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"

// 회원 타입 정의
export interface Member {
  id: string                 // 내부 시스템 ID (user-001 등)
  memberId: string           // 장비고 고유 회원 ID (랜덤알파벳2 + 가입년월일 + 시분초 + 랜덤숫자6)
  kakaoId: string            // 카카오 인증 고유 ID
  naverId?: string           // 네이버 인증 고유 ID
  snsAccounts: {             // 연결된 SNS 계정 목록
    provider: "kakao" | "naver"
    snsId: string
    connectedAt: string
    profileName?: string
    profileEmail?: string
  }[]
  name: string
  phone: string
  email: string
  provider: "kakao" | "naver" // 최초 가입 SNS
  profileImage?: string
  createdAt: string
  lastLoginAt: string
  
  // 정회원 관련
  isPremiumMember: boolean
  premiumStartDate: string | null
  premiumEndDate: string | null
  premiumPlan: "monthly" | "yearly" | "admin" | null // admin = 관리자 수동 설정
  
  // 사업자 정보
  businessRegistration?: {
    registrationNumber: string
    businessName: string
    representativeName: string
    address: string
    email: string
    businessType: string
    businessCategory: string
    verifiedAt: string
  }
  
  // 계좌 정보
  bankAccount?: {
    bankName: string
    accountNumber: string
    accountHolder: string
    verifiedAt: string
  }
  
  // 회원 상태
  status: "active" | "suspended" | "withdrawn"
  role: "user" | "subadmin" | "admin"  // subadmin = 서브관리자
  
  // 관리자 지정 정보
  appointedBy?: string        // 서브관리자로 지정한 관리자 ID
  appointedByName?: string    // 지정한 관리자 이름
  appointedAt?: string        // 지정 일시
}

// 회원 점수 기록 (차량 기준)
// scope: "global" = 장비고 전체 발주/수주 점수, "group-xxx" = 해당 모임방 내 점수
// 점수는 사람이 아닌 차량(vehicleId) 단위로 누적/순위 산정
export interface MemberScoreRecord {
  id: string
  memberId: string           // FK -> Member.id (차량 소유자)
  vehicleId: string          // FK -> GroupVehicle.id (점수/순위의 기준 단위)
  vehicleNumber: string      // 차량번호 (표시용)
  vehicleEquipmentType: "sky" | "ladder"  // 장비 종류
  vehicleTonnage: string     // 톤수
  nickname: string
  name: string               // 실명
  scope: string              // "global" 또는 groupId (예: "group-seed-test1")
  month: string              // "2026-01" 형태
  joinedAt: string           // 모임방 가입 일시 (동점 시 가입 선착순 결정용)
  joinScore: number          // 가입 점수 (최초 20점, 차량별)
  orderCount: number         // 해당 scope에서의 발주 건수
  receiveCount: number       // 해당 scope에서의 수주 건수
  orderScore: number         // 발주 점수 (발주 건수 기반 산출)
  receiveScore: number       // 수주 점수 (수주 건수 기반 산출)
  activityScore: number      // 활동 점수 (출석, 참여 등)
  adjustmentScore: number    // 관리자 조정 점수
  createdAt: string
}

// 정회원 결제 요청
export interface MembershipPaymentRequest {
  id: string
  memberId: string
  memberName: string
  memberPhone: string
  plan: "monthly" | "yearly"
  amount: number
  paymentMethod: "card" | "transfer"
  requestedAt: string
  status: "pending" | "approved" | "rejected"
  processedAt?: string
  processedBy?: string
}

// 정회원 결제 로그
export interface MembershipPaymentLog {
  id: string
  memberId: string
  memberName: string
  type: "payment" | "refund" | "cancel" | "admin_cancel" | "admin_grant"  // 관리자 취소/부여 추가
  plan: "monthly" | "yearly" | "admin"
  amount: number
  paymentMethod: "card" | "transfer" | "admin"
  createdAt: string
  // 관리자 취소 시 추가 정보
  cancelReason?: string
  cancelledBy?: string  // 취소한 관리자 ID
  cancelledByName?: string  // 취소한 관리자 이름
  remainingDays?: number  // 취소 시점 남은 기간
}

// ==================== 관리자 전화번호 관리 ====================
// 이 번호로 가입하면 자동으로 관리자(admin)로 설정됨
// 백엔드 연동 시 DB에서 관리
const ADMIN_PHONE_NUMBERS: string[] = [
  "010-8672-0344",  // 박기성 (대표 관리자)
  "010-2812-1228",  // 대표 관리자
  "010-9629-1025",  // 대표 관리자
]

// 관리자 전화번호인지 확인
export const isAdminPhoneNumber = (phone: string): boolean => {
  const normalizedPhone = phone.replace(/[^0-9]/g, "")
  return ADMIN_PHONE_NUMBERS.some(adminPhone => 
    adminPhone.replace(/[^0-9]/g, "") === normalizedPhone
  )
}

// 관리자 역할 변경 로그
export interface AdminRoleChangeLog {
  id: string
  targetMemberId: string
  targetMemberName: string
  targetMemberPhone: string
  previousRole: "user" | "subadmin" | "admin"
  newRole: "user" | "subadmin" | "admin"
  changedBy: string         // 변경한 관리자 ID
  changedByName: string     // 변경한 관리자 이름
  reason?: string           // 변경 사유
  createdAt: string
}

// 한국 성씨와 이름
const lastNames = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황", "안", "송", "류", "홍"]
const firstNamesMale = ["민준", "서준", "도윤", "예준", "시우", "하준", "주원", "지호", "준서", "준우", "건우", "현우", "도현", "지훈", "우진", "민재", "현준", "선우", "서진", "연우"]
const firstNamesFemale = ["서연", "서윤", "지우", "민서", "하은", "하윤", "윤서", "지민", "채원", "수아", "지아", "다은", "예은", "수빈", "지윤", "소율", "예린", "다인", "아린", "유나"]

// 랜덤 전화번호 생성
const generateRandomPhone = () => {
  const middle = String(Math.floor(Math.random() * 9000) + 1000)
  const last = String(Math.floor(Math.random() * 9000) + 1000)
  return `010-${middle}-${last}`
}

// 랜덤 날짜 생성 (과거 n일 이내)
const generateRandomDate = (daysAgo: number) => {
  const date = new Date()
  date.setDate(date.getDate() - Math.floor(Math.random() * daysAgo))
  return date.toISOString()
}

// 랜덤 카카오 ID 생성
const generateKakaoId = () => {
  return `kakao_${Math.random().toString(36).substring(2, 15)}${Date.now().toString(36)}`
}

/**
 * 장비고 고유 회원 ID 생성
 * 형식: 랜덤알파벳2 + 가입년월일 + 시분초 + 랜덤숫자6
 * 예: AB20260205143025123456
 */
const generateJangbigoMemberId = (createdAt?: Date): string => {
  const date = createdAt || new Date()
  
  // 랜덤 알파벳 2자리
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  const randomAlpha = chars[Math.floor(Math.random() * 26)] + chars[Math.floor(Math.random() * 26)]
  
  // 년월일 (YYYYMMDD)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  const dateStr = `${year}${month}${day}`
  
  // 시분초 (HHMMSS)
  const hours = String(date.getHours()).padStart(2, "0")
  const minutes = String(date.getMinutes()).padStart(2, "0")
  const seconds = String(date.getSeconds()).padStart(2, "0")
  const timeStr = `${hours}${minutes}${seconds}`
  
  // 랜덤 숫자 6자리
  const randomNum = String(Math.floor(Math.random() * 1000000)).padStart(6, "0")
  
  return `${randomAlpha}${dateStr}${timeStr}${randomNum}`
}

// 초기 20명 회원 데이터 생성 (모두 카카오톡 인증 가입)
const generateInitialMembers = (): Member[] => {
  const members: Member[] = []
  
  // 김철형 (현재 로그인 사용자) - 첫 번째 (관리자)
  // 2024년 6월 15�� 09:00:00에 가입
  const kimCreatedAt = new Date("2024-06-15T09:00:00.000Z")
  members.push({
    id: "user-001",
    memberId: generateJangbigoMemberId(kimCreatedAt), // 예: PK20240615090000000001
    kakaoId: "kakao_3847261590_kimch",  // 실제 카카오 인증 ID 형식
    naverId: undefined,
    snsAccounts: [{
      provider: "kakao",
      snsId: "kakao_3847261590_kimch",
      connectedAt: kimCreatedAt.toISOString(),
      profileName: "김철형",
      profileEmail: "kimch@kakao.com",
    }],
    name: "김철형",
    phone: "010-2812-1228",
    email: "kimch@kakao.com",
    provider: "kakao",
    profileImage: "https://k.kakaocdn.net/dn/dpk9l1/btqmGhA2lKL/profile.jpg",
    createdAt: kimCreatedAt.toISOString(),
    lastLoginAt: new Date().toISOString(),
    isPremiumMember: false,
    premiumStartDate: null,
    premiumEndDate: null,
    premiumPlan: null,
    status: "active",
    role: "admin", // 관리자 권한
  })
  
  // 나머지 19명 랜덤 생성 (모두 카카오 인증 가입)
  for (let i = 2; i <= 20; i++) {
    const isMale = Math.random() > 0.4 // 60% 남성
    const lastName = lastNames[Math.floor(Math.random() * lastNames.length)]
    const firstName = isMale 
      ? firstNamesMale[Math.floor(Math.random() * firstNamesMale.length)]
      : firstNamesFemale[Math.floor(Math.random() * firstNamesFemale.length)]
    const name = lastName + firstName
    const phone = generateRandomPhone()
    const createdAtStr = generateRandomDate(365) // 1년 이내 가입
    const createdAtDate = new Date(createdAtStr)
    
    // 카카오 인증 ID 생성 (실제 카카오 OAuth에서 받는 형식)
    const kakaoUserId = Math.floor(Math.random() * 9000000000) + 1000000000
    const kakaoId = `kakao_${kakaoUserId}_${name.toLowerCase().replace(/\s/g, '')}`
    
    // 장비고 고유 회원 ID 생성
    const memberId = generateJangbigoMemberId(createdAtDate)
    
    // 일부 회원을 정회원으로 설정 (약 30%)
    const isPremium = Math.random() < 0.3
    let premiumStartDate = null
    let premiumEndDate = null
    let premiumPlan: Member["premiumPlan"] = null
    
    if (isPremium) {
      premiumStartDate = generateRandomDate(180)
      const startDate = new Date(premiumStartDate)
      const plan = Math.random() < 0.6 ? "yearly" : "monthly"
      premiumPlan = plan
      
      if (plan === "yearly") {
        startDate.setFullYear(startDate.getFullYear() + 1)
      } else {
        startDate.setMonth(startDate.getMonth() + 1)
      }
      premiumEndDate = startDate.toISOString().split('T')[0]
    }
    
    members.push({
      id: `user-${String(i).padStart(3, '0')}`,
      memberId,
      kakaoId,
      naverId: undefined,
      snsAccounts: [{
        provider: "kakao",
        snsId: kakaoId,
        connectedAt: createdAtStr,
        profileName: name,
        profileEmail: `${name.toLowerCase().replace(/\s/g, '')}@kakao.com`,
      }],
      name,
      phone,
      email: `${name.toLowerCase().replace(/\s/g, '')}@kakao.com`,
      provider: "kakao",
      profileImage: `https://k.kakaocdn.net/dn/default/profile_${i}.jpg`,
      createdAt: createdAtStr,
      lastLoginAt: generateRandomDate(30),
      isPremiumMember: isPremium,
      premiumStartDate: isPremium ? premiumStartDate!.split('T')[0] : null,
      premiumEndDate,
      premiumPlan,
      status: "active",
      role: "user",
    })
  }
  
  return members
}

// 초기 결제 요청 데이터
const generateInitialPaymentRequests = (): MembershipPaymentRequest[] => [
  {
    id: "req-001",
    memberId: "user-005",
    memberName: "",
    memberPhone: "",
    plan: "yearly",
    amount: 120000,
    paymentMethod: "card",
    requestedAt: "2026-02-03T14:30:00.000Z",
    status: "pending",
  },
  {
    id: "req-002",
    memberId: "user-008",
    memberName: "",
    memberPhone: "",
    plan: "monthly",
    amount: 30000,
    paymentMethod: "card",
    requestedAt: "2026-02-02T10:15:00.000Z",
    status: "pending",
  },
  {
    id: "req-003",
    memberId: "user-012",
    memberName: "",
    memberPhone: "",
    plan: "yearly",
    amount: 120000,
    paymentMethod: "card",
    requestedAt: "2026-02-01T16:45:00.000Z",
    status: "pending",
  },
]

interface MemberState {
  members: Member[]
  scoreRecords: MemberScoreRecord[]
  paymentRequests: MembershipPaymentRequest[]
  paymentLogs: MembershipPaymentLog[]
  roleChangeLogs: AdminRoleChangeLog[]  // 관리자 역할 변경 로그
  
  // 점수 기록 조회/관리 (차량 기준)
  getScoreRecords: (memberId: string, scope: string) => MemberScoreRecord[]
  getScoreRecordsByVehicle: (vehicleId: string, scope: string) => MemberScoreRecord[]
  getScoreRecordsByMonth: (scope: string, month: string) => MemberScoreRecord[]
  getAvailableMonths: (scope: string) => string[]
  addScoreRecord: (record: Omit<MemberScoreRecord, "id" | "createdAt">) => void
  updateScoreAdjustment: (recordId: string, adjustment: number) => void

  // 회원 조회
  getMemberById: (id: string) => Member | undefined
  getMemberByMemberId: (memberId: string) => Member | undefined  // 장비고 고유 ID로 조회
  getMemberByKakaoId: (kakaoId: string) => Member | undefined
  getMemberByNaverId: (naverId: string) => Member | undefined
  getMemberBySnsId: (provider: "kakao" | "naver", snsId: string) => Member | undefined
  getMemberByPhone: (phone: string) => Member | undefined
  searchMembers: (query: string) => Member[]
  getPremiumMembers: () => Member[]
  getAdmins: () => Member[]  // 전체 관리자 목록 (admin + subadmin)
  
  // 회원 상태 종합 조회 (정회원 상태 + 결제 로그)
  getMemberStatus: (memberId: string) => {
    isPremium: boolean
    plan: string | null
    startDate: string | null
    endDate: string | null
    paymentLogs: MembershipPaymentLog[]
  } | null
  
  // 회원 관리
  updateMember: (id: string, data: Partial<Member>) => void
  // SNS 계정 연결 (기존 회원에 새 SNS 추가)
  addSnsAccount: (memberId: string, provider: "kakao" | "naver", snsId: string, profileName?: string, profileEmail?: string) => void
  // 새 회원 생성 (전화번호 인증 후 신규 가입)
  createMemberFromSns: (params: {
    provider: "kakao" | "naver"
    snsId: string
    name: string
    phone: string
    email?: string
    profileImage?: string
  }) => Member
  
  // 관리자 관리
  setMemberRole: (memberId: string, newRole: "user" | "subadmin" | "admin", adminId: string, adminName: string, reason?: string) => void
  isAdmin: (memberId: string) => boolean  // admin 또는 subadmin인지 확인
  getRoleChangeLogs: () => AdminRoleChangeLog[]
  
  // 정회원 관리
  setPremiumStatus: (memberId: string, options: {
    isPremium: boolean
    startDate?: string
    endDate?: string
    plan?: "monthly" | "yearly" | "admin"
  }) => void
  cancelPremiumStatus: (memberId: string, adminId: string, reason: string) => void  // 관리자 강제 취소
  
  // 결제 로그
  addPaymentLog: (log: Omit<MembershipPaymentLog, "id" | "createdAt">) => void
  
  // 결제 요청 관리
  addPaymentRequest: (request: Omit<MembershipPaymentRequest, "id" | "status" | "requestedAt">) => void
  approvePaymentRequest: (requestId: string, adminId: string) => void
  rejectPaymentRequest: (requestId: string, adminId: string) => void
  getPendingRequests: () => MembershipPaymentRequest[]
  
  // 결제 로그
  getPaymentLogsByMember: (memberId: string) => MembershipPaymentLog[]
}

// 회원 점수 시드 데이터 생성
// group-store의 generateSeedVehicles와 동일한 로직으로 차량 ID/정보 재현
const _skyTons = ["1톤", "2.5톤", "3.5톤", "5톤", "18톤", "19톤", "굴절"]
const _ladderTons = ["1톤", "1.4톤", "2.5톤", "3.5톤", "4.5톤", "5톤"]
function getVehiclesForMember(memberIdx: number, primaryEquipment: "sky" | "ladder", primaryTonnage: string) {
  // user-001(김철형): 5대 고정 (스카이 3 + 사다리 2) - vehicle-store & group-store와 일치
  if (memberIdx === 0) {
    return [
      { id: "gv-0-0", equipmentType: "sky" as const, tonnage: "1톤", number: "서울78라1234" },
      { id: "gv-0-1", equipmentType: "sky" as const, tonnage: "2톤", number: "서울90마5678" },
      { id: "gv-0-2", equipmentType: "sky" as const, tonnage: "3.5톤", number: "13나2345" },
      { id: "gv-0-3", equipmentType: "ladder" as const, tonnage: "1.4톤", number: "12나3452" },
      { id: "gv-0-4", equipmentType: "ladder" as const, tonnage: "1.4톤", number: "31아2434" },
    ]
  }
  const s = memberIdx * 17 + 3
  const vehicleCount = 1 + (s % 3)
  const vehicles: { id: string; equipmentType: "sky" | "ladder"; tonnage: string; number: string }[] = []
  vehicles.push({ id: `gv-${memberIdx}-0`, equipmentType: primaryEquipment, tonnage: primaryTonnage, number: "" })
  for (let v = 1; v < vehicleCount; v++) {
  const isOtherType = (s + v) % 2 === 0
  const eqType: "sky" | "ladder" = isOtherType ? (primaryEquipment === "sky" ? "ladder" : "sky") : primaryEquipment
  const tonList = eqType === "sky" ? _skyTons : _ladderTons
  const ton = tonList[(memberIdx + v * 3) % tonList.length]
  vehicles.push({ id: `gv-${memberIdx}-${v}`, equipmentType: eqType, tonnage: ton, number: "" })
  }
  return vehicles
  }

function generateInitialScoreRecords(): MemberScoreRecord[] {
  // 회원 + 차량 매핑 (memberIdx는 group-store의 generateSeedVehicles에 전달한 값과 동일)
  const members: { id: string; nick: string; name: string; joinedAt: string; memberIdx: number; primaryEq: "sky" | "ladder"; primaryTon: string }[] = [
    { id: "user-001", nick: "에이스", name: "김철형", joinedAt: "2025-01-01T00:00:00.000Z", memberIdx: 0, primaryEq: "sky", primaryTon: "1톤" },
    { id: "user-s02", nick: "스카이킹", name: "이준호", joinedAt: "2025-01-02T00:00:00.000Z", memberIdx: 1, primaryEq: "sky", primaryTon: "1톤" },
    { id: "user-s03", nick: "번개호", name: "최민수", joinedAt: "2025-01-03T00:00:00.000Z", memberIdx: 2, primaryEq: "sky", primaryTon: "2.5톤" },
    { id: "user-s04", nick: "독수리", name: "정대현", joinedAt: "2025-01-04T00:00:00.000Z", memberIdx: 3, primaryEq: "sky", primaryTon: "2.5톤" },
    { id: "user-s05", nick: "철벽", name: "강승우", joinedAt: "2025-01-05T00:00:00.000Z", memberIdx: 4, primaryEq: "sky", primaryTon: "3.5톤" },
    { id: "user-s06", nick: "맹호", name: "조영진", joinedAt: "2025-01-06T00:00:00.000Z", memberIdx: 5, primaryEq: "sky", primaryTon: "3.5톤" },
    { id: "user-s07", nick: "거인", name: "윤상혁", joinedAt: "2025-01-07T00:00:00.000Z", memberIdx: 6, primaryEq: "sky", primaryTon: "3.5톤" },
    { id: "user-s08", nick: "천둥", name: "장도윤", joinedAt: "2025-01-08T00:00:00.000Z", memberIdx: 7, primaryEq: "sky", primaryTon: "5톤" },
    { id: "user-s09", nick: "불꽃", name: "임재훈", joinedAt: "2025-01-09T00:00:00.000Z", memberIdx: 8, primaryEq: "sky", primaryTon: "5톤" },
    { id: "user-s10", nick: "태풍", name: "한기택", joinedAt: "2025-01-10T00:00:00.000Z", memberIdx: 9, primaryEq: "sky", primaryTon: "5톤" },
    { id: "user-s11", nick: "사자", name: "오세훈", joinedAt: "2025-01-11T00:00:00.000Z", memberIdx: 10, primaryEq: "sky", primaryTon: "18톤" },
    { id: "user-s12", nick: "용기사", name: "서진우", joinedAt: "2025-01-12T00:00:00.000Z", memberIdx: 11, primaryEq: "sky", primaryTon: "18톤" },
    { id: "user-s13", nick: "대포", name: "신동혁", joinedAt: "2025-01-13T00:00:00.000Z", memberIdx: 12, primaryEq: "sky", primaryTon: "19톤" },
    { id: "user-s14", nick: "바위", name: "권태호", joinedAt: "2025-01-14T00:00:00.000Z", memberIdx: 13, primaryEq: "sky", primaryTon: "19톤" },
    { id: "user-s15", nick: "꺾이지않는마음", name: "황준서", joinedAt: "2025-01-15T00:00:00.000Z", memberIdx: 14, primaryEq: "sky", primaryTon: "굴절" },
    { id: "user-s16", nick: "연습", name: "안성민", joinedAt: "2025-01-16T00:00:00.000Z", memberIdx: 15, primaryEq: "sky", primaryTon: "굴절" },
    { id: "user-s17", nick: "배차장관리자", name: "송현우", joinedAt: "2025-01-17T00:00:00.000Z", memberIdx: 16, primaryEq: "sky", primaryTon: "1톤" },
    { id: "user-s18", nick: "사다리왕", name: "류재혁", joinedAt: "2025-01-18T00:00:00.000Z", memberIdx: 17, primaryEq: "sky", primaryTon: "2.5톤" },
    { id: "user-s19", nick: "황소", name: "홍성필", joinedAt: "2025-01-19T00:00:00.000Z", memberIdx: 18, primaryEq: "sky", primaryTon: "5톤" },
    { id: "user-s20", nick: "폭풍", name: "김도현", joinedAt: "2025-01-20T00:00:00.000Z", memberIdx: 19, primaryEq: "sky", primaryTon: "3.5톤" },
    { id: "user-s21", nick: "박기성", name: "박기성", joinedAt: "2026-02-08T09:30:00.000Z", memberIdx: 20, primaryEq: "sky", primaryTon: "3.5톤" },
    // 사다리(고소작업차) 회원 20명
    { id: "user-ld01", nick: "사다리에이스", name: "구본혁", joinedAt: "2025-02-01T00:00:00.000Z", memberIdx: 21, primaryEq: "ladder", primaryTon: "1톤" },
    { id: "user-ld02", nick: "고소의달인", name: "문정환", joinedAt: "2025-02-02T00:00:00.000Z", memberIdx: 22, primaryEq: "ladder", primaryTon: "1.4톤" },
    { id: "user-ld03", nick: "높이의왕", name: "배성호", joinedAt: "2025-02-03T00:00:00.000Z", memberIdx: 23, primaryEq: "ladder", primaryTon: "2.5톤" },
    { id: "user-ld04", nick: "이삿짐특공대", name: "양현수", joinedAt: "2025-02-04T00:00:00.000Z", memberIdx: 24, primaryEq: "ladder", primaryTon: "3.5톤" },
    { id: "user-ld05", nick: "안전제일", name: "노진우", joinedAt: "2025-02-05T00:00:00.000Z", memberIdx: 25, primaryEq: "ladder", primaryTon: "4.5톤" },
    { id: "user-ld06", nick: "빠른손", name: "하동진", joinedAt: "2025-02-06T00:00:00.000Z", memberIdx: 26, primaryEq: "ladder", primaryTon: "5톤" },
    { id: "user-ld07", nick: "꼼꼼장인", name: "추성일", joinedAt: "2025-02-07T00:00:00.000Z", memberIdx: 27, primaryEq: "ladder", primaryTon: "1톤" },
    { id: "user-ld08", nick: "이사왕", name: "탁재민", joinedAt: "2025-02-08T00:00:00.000Z", memberIdx: 28, primaryEq: "ladder", primaryTon: "1.4톤" },
    { id: "user-ld09", nick: "고층전문", name: "엄기훈", joinedAt: "2025-02-09T00:00:00.000Z", memberIdx: 29, primaryEq: "ladder", primaryTon: "2.5톤" },
    { id: "user-ld10", nick: "번개사다리", name: "피승현", joinedAt: "2025-02-10T00:00:00.000Z", memberIdx: 30, primaryEq: "ladder", primaryTon: "3.5톤" },
    { id: "user-ld11", nick: "하늘다리", name: "길태웅", joinedAt: "2025-02-11T00:00:00.000Z", memberIdx: 31, primaryEq: "ladder", primaryTon: "4.5톤" },
    { id: "user-ld12", nick: "든든이", name: "봉세찬", joinedAt: "2025-02-12T00:00:00.000Z", memberIdx: 32, primaryEq: "ladder", primaryTon: "5톤" },
    { id: "user-ld13", nick: "작업의신", name: "도경민", joinedAt: "2025-02-13T00:00:00.000Z", memberIdx: 33, primaryEq: "ladder", primaryTon: "1톤" },
    { id: "user-ld14", nick: "정밀이사", name: "남궁호", joinedAt: "2025-02-14T00:00:00.000Z", memberIdx: 34, primaryEq: "ladder", primaryTon: "2.5톤" },
    { id: "user-ld15", nick: "올라올라", name: "사공준", joinedAt: "2025-02-15T00:00:00.000Z", memberIdx: 35, primaryEq: "ladder", primaryTon: "3.5톤" },
    { id: "user-ld16", nick: "무적사다리", name: "제갈현", joinedAt: "2025-02-16T00:00:00.000Z", memberIdx: 36, primaryEq: "ladder", primaryTon: "4.5톤" },
    { id: "user-ld17", nick: "탑클래스", name: "선우진", joinedAt: "2025-02-17T00:00:00.000Z", memberIdx: 37, primaryEq: "ladder", primaryTon: "5톤" },
    { id: "user-ld18", nick: "고공작업", name: "독고성", joinedAt: "2025-02-18T00:00:00.000Z", memberIdx: 38, primaryEq: "ladder", primaryTon: "1.4톤" },
    { id: "user-ld19", nick: "사다리마스터", name: "황보건", joinedAt: "2025-02-19T00:00:00.000Z", memberIdx: 39, primaryEq: "ladder", primaryTon: "2.5톤" },
    { id: "user-ld20", nick: "하이리프트", name: "어금호", joinedAt: "2025-02-20T00:00:00.000Z", memberIdx: 40, primaryEq: "ladder", primaryTon: "3.5톤" },
  ]
  const months = ["2025-11", "2025-12", "2026-01", "2026-02"]
  const scopes = ["global", "group-seed-test1"]
  const seed = [7,3,12,5,9,2,15,8,1,11,6,14,4,10,13,16,0,17,19,18,20]
  const records: MemberScoreRecord[] = []
  let counter = 0

  for (const month of months) {
    for (const scope of scopes) {
      members.forEach((m, i) => {
        const joinMonth = m.joinedAt.slice(0, 7)
        if (month < joinMonth) return
        const isCurrentMonthJoin = (month === joinMonth && month === "2026-02")

        // 이 회원의 차량 목록 생성
        const vehicles = getVehiclesForMember(m.memberIdx, m.primaryEq, m.primaryTon)

        vehicles.forEach((veh, vIdx) => {
          counter++
          const s = (seed[i] ?? i) + vIdx * 7
          const monthIdx = months.indexOf(month)
          const scopeMultiplier = scope === "global" ? 1.5 : 1.0
          // 메인 차량이 점수 높고, 부차량은 낮게
          const vehicleMultiplier = vIdx === 0 ? 1.0 : 0.4

          const orderCount = isCurrentMonthJoin ? 0 : Math.round(((s * 3 + 2 + monthIdx * 4) % 20) * scopeMultiplier * vehicleMultiplier)
          const receiveCount = isCurrentMonthJoin ? 0 : Math.round(((s * 2 + 1 + monthIdx * 3) % 15) * scopeMultiplier * vehicleMultiplier)
          const orderScore = orderCount * 2
          const receiveScore = receiveCount * 3
          const activityScore = isCurrentMonthJoin ? 0 : Math.round(((s * 4 + 3 + monthIdx * 5) % 25) * scopeMultiplier * vehicleMultiplier)
          const adj = isCurrentMonthJoin ? 0 : (i % 7 === 0 && vIdx === 0 ? (monthIdx === 0 ? 5 : monthIdx === 1 ? -3 : 2) : 0)

          records.push({
            id: `score-${counter}`,
            memberId: m.id,
            vehicleId: veh.id,
            vehicleNumber: veh.number || `차량-${veh.id}`,
            vehicleEquipmentType: veh.equipmentType,
            vehicleTonnage: veh.tonnage,
            nickname: m.nick,
            name: m.name,
            scope,
            month,
            joinedAt: m.joinedAt,
            joinScore: 20,
            orderCount,
            receiveCount,
            orderScore,
            receiveScore,
            activityScore,
            adjustmentScore: adj,
            createdAt: new Date().toISOString(),
          })
        })
      })
    }
  }
  return records
}

// 초기 데이터 생성
const initialScoreRecords = generateInitialScoreRecords()
const initialMembers = generateInitialMembers()
const initialRequests = generateInitialPaymentRequests().map(req => {
  const member = initialMembers.find(m => m.id === req.memberId)
  return {
    ...req,
    memberName: member?.name || "",
    memberPhone: member?.phone || "",
  }
})

export const useMemberStore = create<MemberState>()(
  persist(
    (set, get) => ({
  members: initialMembers,
  scoreRecords: initialScoreRecords,
  paymentRequests: initialRequests,
  paymentLogs: [],
  roleChangeLogs: [],  // 관리자 역할 변경 로그

  // 점수 기록 조회/관리 (차량 기준)
  getScoreRecords: (memberId, scope) => {
    return get().scoreRecords.filter((r) => r.memberId === memberId && r.scope === scope)
  },
  getScoreRecordsByVehicle: (vehicleId, scope) => {
    return get().scoreRecords.filter((r) => r.vehicleId === vehicleId && r.scope === scope)
  },
  getScoreRecordsByMonth: (scope, month) => {
    return get().scoreRecords.filter((r) => r.scope === scope && r.month === month)
  },
  getAvailableMonths: (scope) => {
    const months = new Set(get().scoreRecords.filter((r) => r.scope === scope).map((r) => r.month))
    return Array.from(months).sort().reverse()
  },
  addScoreRecord: (record) => {
    const newRecord: MemberScoreRecord = {
      ...record,
      id: `score-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    }
    set((state) => ({ scoreRecords: [...state.scoreRecords, newRecord] }))
  },
  updateScoreAdjustment: (recordId, adjustment) => {
    set((state) => ({
      scoreRecords: state.scoreRecords.map((r) =>
        r.id === recordId ? { ...r, adjustmentScore: adjustment } : r
      ),
    }))
  },
  
  // 회원 조회
      getMemberById: (id: string) => {
        return get().members.find(m => m.id === id)
      },
      
      getMemberByMemberId: (memberId: string) => {
        return get().members.find(m => m.memberId === memberId)
      },
      
      getMemberByKakaoId: (kakaoId: string) => {
        return get().members.find(m => m.kakaoId === kakaoId)
      },
      
      getMemberByNaverId: (naverId: string) => {
        return get().members.find(m => m.naverId === naverId)
      },
      
      getMemberBySnsId: (provider: "kakao" | "naver", snsId: string) => {
        return get().members.find(m => 
          m.snsAccounts?.some(acc => acc.provider === provider && acc.snsId === snsId)
        )
      },
      
      getMemberByPhone: (phone: string) => {
        const normalizedInput = phone.replace(/[^0-9]/g, "")
        return get().members.find(m => m.phone.replace(/[^0-9]/g, "") === normalizedInput)
      },
      
      searchMembers: (query: string) => {
        const lowerQuery = query.toLowerCase()
        return get().members.filter(m => 
          m.name.toLowerCase().includes(lowerQuery) ||
          m.phone.includes(query) ||
          m.email.toLowerCase().includes(lowerQuery)
        )
      },
      
      getPremiumMembers: () => {
        return get().members.filter((m) => m.isPremiumMember)
      },
      
      getAdmins: () => {
        return get().members.filter((m) => m.role === "admin" || m.role === "subadmin")
      },
      
      // 회원 상태 종합 조회
      getMemberStatus: (memberId: string) => {
        const member = get().members.find(m => m.id === memberId)
        if (!member) return null
        
        const logs = get().paymentLogs.filter(log => log.memberId === memberId)
        
        return {
          isPremium: member.isPremiumMember,
          plan: member.premiumPlan,
          startDate: member.premiumStartDate,
          endDate: member.premiumEndDate,
          paymentLogs: logs,
        }
      },

      // 회원 정보 업데이트
      updateMember: (id: string, data: Partial<Member>) => {
        set(state => ({
          members: state.members.map(m =>
            m.id === id ? { ...m, ...data } : m
          )
        }))
      },
      
      // SNS 계정 연결
      addSnsAccount: (memberId, provider, snsId, profileName, profileEmail) => {
        set(state => ({
          members: state.members.map(m => {
            if (m.id !== memberId) return m
            const existing = m.snsAccounts || []
            // 이미 연결된 SNS면 업데이트
            const alreadyLinked = existing.find(a => a.provider === provider)
            const newAccounts = alreadyLinked
              ? existing.map(a => a.provider === provider ? { ...a, snsId, profileName, profileEmail } : a)
              : [...existing, { provider, snsId, connectedAt: new Date().toISOString(), profileName, profileEmail }]
            
            return {
              ...m,
              snsAccounts: newAccounts,
              ...(provider === "kakao" ? { kakaoId: snsId } : { naverId: snsId }),
            }
          })
        }))
      },
      
      // 새 회원 생성
      createMemberFromSns: (params) => {
        const now = new Date()
        const memberId = generateJangbigoMemberId(now)
        const id = `user-${String(get().members.length + 1).padStart(3, '0')}`
        
        const newMember: Member = {
          id,
          memberId,
          kakaoId: params.provider === "kakao" ? params.snsId : "",
          naverId: params.provider === "naver" ? params.snsId : undefined,
          snsAccounts: [{
            provider: params.provider,
            snsId: params.snsId,
            connectedAt: now.toISOString(),
            profileName: params.name,
            profileEmail: params.email,
          }],
          name: params.name,
          phone: params.phone,
          email: params.email || "",
          provider: params.provider,
          profileImage: params.profileImage,
          createdAt: now.toISOString(),
          lastLoginAt: now.toISOString(),
          isPremiumMember: false,
          premiumStartDate: null,
          premiumEndDate: null,
          premiumPlan: null,
          status: "active",
          role: isAdminPhoneNumber(params.phone) ? "admin" : "user",
        }
        
        set(state => ({
          members: [...state.members, newMember]
        }))
        
        return newMember
      },
      
      // 관리자 역할 변경
      setMemberRole: (memberId: string, newRole: "user" | "subadmin" | "admin", adminId: string, adminName: string, reason?: string) => {
        const member = get().getMemberById(memberId)
        if (!member) return
        
        const previousRole = member.role
        
        // 역할 변경
        set(state => ({
          members: state.members.map(m =>
            m.id === memberId
              ? {
                  ...m,
                  role: newRole,
                  appointedBy: newRole !== "user" ? adminId : undefined,
                  appointedByName: newRole !== "user" ? adminName : undefined,
                  appointedAt: newRole !== "user" ? new Date().toISOString() : undefined,
                }
              : m
          ),
          // 변경 로그 추가
          roleChangeLogs: [
            {
              id: `role-log-${Date.now()}`,
              targetMemberId: memberId,
              targetMemberName: member.name,
              targetMemberPhone: member.phone,
              previousRole,
              newRole,
              changedBy: adminId,
              changedByName: adminName,
              reason,
              createdAt: new Date().toISOString(),
            },
            ...state.roleChangeLogs,
          ],
        }))
      },
      
      // 관리자 여부 확인
      isAdmin: (memberId: string) => {
        const member = get().getMemberById(memberId)
        return member?.role === "admin" || member?.role === "subadmin"
      },
      
      // 역할 변경 로그 조회
      getRoleChangeLogs: () => {
        return get().roleChangeLogs
      },
      
      // 정회원 상태 설정
      setPremiumStatus: (memberId: string, options) => {
        set(state => ({
          members: state.members.map(m => {
            if (m.id !== memberId) return m
            
            if (!options.isPremium) {
              return {
                ...m,
                isPremiumMember: false,
                premiumStartDate: null,
                premiumEndDate: null,
                premiumPlan: null,
              }
            }
            
            return {
              ...m,
              isPremiumMember: true,
              premiumStartDate: options.startDate || new Date().toISOString().split('T')[0],
              premiumEndDate: options.endDate || null,
              premiumPlan: options.plan || "admin",
            }
          })
        }))
      },
      
      // 정회원 강제 취소 (관리자)
      cancelPremiumStatus: (memberId: string, adminId: string, reason: string) => {
        const member = get().getMemberById(memberId)
        const admin = get().getMemberById(adminId)
        if (!member) return
        
        // 남은 기간 계산
        let remainingDays = 0
        if (member.premiumEndDate) {
          remainingDays = Math.max(0, Math.ceil(
            (new Date(member.premiumEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
          ))
        }
        
        // 정회원 상태 해제
        set(state => ({
          members: state.members.map(m =>
            m.id === memberId
              ? {
                  ...m,
                  isPremiumMember: false,
                  premiumStartDate: null,
                  premiumEndDate: null,
                  premiumPlan: null,
                }
              : m
          ),
          // 취소 로그 추가
          paymentLogs: [
            {
              id: `log-cancel-${Date.now()}`,
              memberId,
              memberName: member.name,
              type: "admin_cancel" as const,
              plan: member.premiumPlan || "admin",
              amount: 0,
              paymentMethod: "admin" as const,
              createdAt: new Date().toISOString(),
              cancelReason: reason,
              cancelledBy: adminId,
              cancelledByName: admin?.name || "관리자",
              remainingDays,
            },
            ...state.paymentLogs,
          ],
        }))
      },
      
      // 결제 로그 추가
      addPaymentLog: (log) => {
        set(state => ({
          paymentLogs: [
            {
              ...log,
              id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
              createdAt: new Date().toISOString(),
            },
            ...state.paymentLogs,
          ],
        }))
      },
      
      // 결제 요청 추가
      addPaymentRequest: (request) => {
        const member = get().getMemberById(request.memberId)
        const newRequest: MembershipPaymentRequest = {
          ...request,
          id: `req-${Date.now()}`,
          memberName: member?.name || "",
          memberPhone: member?.phone || "",
          requestedAt: new Date().toISOString(),
          status: "pending",
        }
        
        set(state => ({
          paymentRequests: [newRequest, ...state.paymentRequests]
        }))
      },
      
      // 결제 요청 승인
      approvePaymentRequest: (requestId: string, adminId: string) => {
        const request = get().paymentRequests.find(r => r.id === requestId)
        if (!request) return
        
        const startDate = new Date()
        const endDate = new Date(startDate)
        
        if (request.plan === "yearly") {
          endDate.setFullYear(endDate.getFullYear() + 1)
        } else {
          endDate.setMonth(endDate.getMonth() + 1)
        }
        
        // 회원 정회원 상태 업데이트
        get().setPremiumStatus(request.memberId, {
          isPremium: true,
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
          plan: request.plan,
        })
        
        // 결제 로그 추가
        const newLog: MembershipPaymentLog = {
          id: `log-${Date.now()}`,
          memberId: request.memberId,
          memberName: request.memberName,
          plan: request.plan,
          amount: request.amount,
          paymentMethod: request.paymentMethod,
          paidAt: new Date().toISOString(),
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
          status: "completed",
        }
        
        // 요청 상태 업데이트 및 로그 추가
        set(state => ({
          paymentRequests: state.paymentRequests.map(r => 
            r.id === requestId 
              ? { ...r, status: "approved" as const, processedAt: new Date().toISOString(), processedBy: adminId }
              : r
          ),
          paymentLogs: [newLog, ...state.paymentLogs],
        }))
      },
      
      // 결제 요청 거절
      rejectPaymentRequest: (requestId: string, adminId: string) => {
        set(state => ({
          paymentRequests: state.paymentRequests.map(r => 
            r.id === requestId 
              ? { ...r, status: "rejected" as const, processedAt: new Date().toISOString(), processedBy: adminId }
              : r
          ),
        }))
      },
      
      // 대기 중인 요청 조회
      getPendingRequests: () => {
        return get().paymentRequests.filter(r => r.status === "pending")
      },
      
      // 회원별 결제 로그 조회
      getPaymentLogsByMember: (memberId: string) => {
        return get().paymentLogs.filter(l => l.memberId === memberId)
      },
    }),
    {
  name: "member-store",
  version: 8,
  migrate: (persistedState: unknown, version: number) => {
  const state = persistedState as Record<string, unknown>
  if (version < 8) {
  // v8: user-001 차량 5대로 확장 (스카이 3 + 사다리 2)
  state.scoreRecords = initialScoreRecords
  state.members = initialMembers
  }
  return state as MemberState
  },
  }
  )
)

// API 연동용 타입 export
export type MemberCreateDTO = Omit<Member, "id" | "createdAt" | "lastLoginAt" | "status">
export type MemberUpdateDTO = Partial<Omit<Member, "id" | "kakaoId" | "createdAt">>
export type PaymentRequestCreateDTO = Omit<MembershipPaymentRequest, "id" | "status" | "requestedAt" | "memberName" | "memberPhone">

// API 엔드포인트 매핑 (백���드 연동 시 사용)
export const MEMBER_API_ENDPOINTS = {
  // 회원
  GET_MEMBERS: "/api/members",
  GET_MEMBER: "/api/members/:id",                    // 내부 ID로 조회
  GET_MEMBER_BY_MEMBER_ID: "/api/members/mid/:memberId",  // 장비고 고유 ID로 조회
  CHECK_ADMIN_PHONE: "/api/members/check-admin-phone",  // 관리자 전화번호 확인
  CREATE_MEMBER: "/api/members",
  UPDATE_MEMBER: "/api/members/:id",
  SEARCH_MEMBERS: "/api/members/search",
  
  // 인증
  AUTH_KAKAO: "/api/auth/kakao",
  AUTH_NAVER: "/api/auth/naver",
  AUTH_LOGOUT: "/api/auth/logout",
  
  // 정회원
  GET_PREMIUM_MEMBERS: "/api/members/premium",
  SET_PREMIUM_STATUS: "/api/members/:id/premium",
  
// 결제 요청
  CREATE_PAYMENT_REQUEST: "/api/members/:id/payment-request",
  APPROVE_PAYMENT_REQUEST: "/api/members/payment-request/:id/approve",
  REJECT_PAYMENT_REQUEST: "/api/members/payment-request/:id/reject",
  GET_PENDING_REQUESTS: "/api/members/payment-requests/pending",
  
  // 관리자 역할 관리
  SET_MEMBER_ROLE: "/api/members/:id/role",
  GET_ADMINS: "/api/members/admins",
  GET_ROLE_CHANGE_LOGS: "/api/members/role-logs",
}

/**
 * API 연동 헬퍼 함수들
 * 
 * 백엔드 연동 시 아래 함수들의 내부 구현을 fetch API 호출로 대체하세요.
 * 
 * 예시:
 * ```typescript
 * // Before (로컬 스토어)
 * const member = useMemberStore.getState().getMemberById(id)
 * 
 * // After (API 연동)
 * const response = await fetch(`/api/members/${id}`)
 * const member = await response.json()
 * ```
 */
export const MemberAPI = {
  // 회원 조회
  async getMember(id: string): Promise<Member | null> {
    // TODO: fetch(`/api/members/${id}`)
    return useMemberStore.getState().getMemberById(id) || null
  },
  
  // 카카오 로그인
  async loginWithKakao(kakaoAuthCode: string): Promise<{ member: Member; token: string } | null> {
    // TODO: fetch('/api/auth/kakao', { method: 'POST', body: JSON.stringify({ code: kakaoAuthCode }) })
    // 현재는 목업 - 김철형으로 로그인
    const member = useMemberStore.getState().getMemberById("user-001")
    if (member) {
      useMemberStore.getState().updateMember(member.id, { lastLoginAt: new Date().toISOString() })
      return { member, token: "mock_jwt_token" }
    }
    return null
  },
  
  // 정회원 신청
  async requestMembership(memberId: string, plan: "monthly" | "yearly"): Promise<boolean> {
    // TODO: fetch('/api/membership/requests', { method: 'POST', body: JSON.stringify({ memberId, plan }) })
    useMemberStore.getState().addPaymentRequest({
      memberId,
      plan,
      amount: plan === "yearly" ? 120000 : 30000,
      paymentMethod: "card",
    })
    return true
  },
  
  // 정회원 승인 (관리자)
  async approveMembership(requestId: string, adminId: string): Promise<boolean> {
    // TODO: fetch(`/api/membership/requests/${requestId}/approve`, { method: 'POST' })
    useMemberStore.getState().approvePaymentRequest(requestId, adminId)
    return true
  },
}
