"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"

// ==================== 타입 정의 ====================

export type AttendanceStatus =
  | "full_day"
  | "morning"
  | "afternoon"
  | "morning_standby"
  | "afternoon_standby"
  | "day_standby"
  | "monthly"
  | "off"

export const ATTENDANCE_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: "full_day", label: "하루작업" },
  { value: "morning", label: "오전작업" },
  { value: "afternoon", label: "오후작업" },
  { value: "morning_standby", label: "오전대기" },
  { value: "afternoon_standby", label: "오후대기" },
  { value: "day_standby", label: "하루대기" },
  { value: "monthly", label: "월대" },
  { value: "off", label: "휴무" },
]

export interface GroupBankInfo {
  bankName: string
  accountNumber: string
  accountHolder: string
  feeNotice?: string
  feeAlertDay?: number
}

export interface GroupVehicle {
  id: string                       // 차량 고유 ID (점수/순위의 기준 단위)
  equipmentType: "sky" | "ladder"  // 스카이 or 고소작업차
  tonnage: string
  number: string
  isMain: boolean
}

export interface GroupMember {
  id: string
  groupId: string
  memberId: string
  nickname: string
  name: string           // 실명
  role: "leader" | "manager" | "member"
  joinedAt: string
  isLocationSharing: boolean
  attendanceStatus: AttendanceStatus | null
  equipment: string      // "스카이" | "사다리" | "스카이&사다리"
  tonnage: string
  garage: string
  phone: string
  account: string
  vehicles: GroupVehicle[]
}

export interface Group {
  id: string
  name: string
  logoType: "default" | "text" | "upload"
  logoValue: string      // default:0~7, text:한글자, upload:URL
  isPublic: boolean
  equipment: "sky" | "ladder" | "both"
  isRecruiting: boolean
  joinCondition: string
  region: string
  description: string
  leaderId: string
  leaderName: string
  memberCount: number
  joinFee: string
  monthlyFee: string
  createdAt: string
  updatedAt: string
  rankingCriteria: "cumulative" | "recent90"
  useAttendance: boolean
  useLocation: boolean
  attendanceTime: string
  bankInfo?: GroupBankInfo
  members: GroupMember[]
  // 연합모임방 관계
  allianceGroupIds?: string[]     // 연합 모임방 ID 목록 (전파 우선순위 순서)
  parentAllianceId?: string       // 연합 그룹의 대표 ID (있으면 연합 소속)
}

export interface GroupAnnouncement {
  id: string
  groupId: string
  authorId: string
  authorName: string
  title: string
  content: string
  isPinned: boolean
  createdAt: string
  updatedAt?: string
}

export interface GroupMatchingRule {
  groupId: string
  matchingMethod: "score" | "random" | "designated"
  matchingPeriod: "1month" | "3month" | "custom"
  customPeriodDays?: number
  priorityRecoveryDays: number
  lastMonthPriority: string
  thisMonthPriority: string
  matchingTimeNormal: number
  matchingTimeUrgent: number
  designatedDispatch: boolean
  middlePriceAllowed: boolean
  oldPriceAllowed: boolean
  multiVehicleLimit: number
  multiVehicleScoring: "shared" | "separate"
  useCashPoint: boolean
  eventAlert: boolean
  extensionFee: boolean
  orderScoreTable: Record<string, Record<string, Record<string, number>>>
  acceptDeductionTable: Record<string, Record<string, Record<string, number>>>
  feeTable: Record<string, string>
  // 전체발주 전환 관련
  allowPublicFallback: boolean       // 모임방 매칭 실패 시 전체발주 전환 허용 여부
  publicFallbackTimeMinutes: number  // 전환 대기 시간 (분)
  }

// GroupRankingEntry는 member-store의 MemberScoreRecord로 대체됨
// 순위 조회: useMemberStore().getScoreRecordsByMonth(groupId, month)

export interface GroupScoreAdjustment {
  id: string
  groupId: string
  targetMemberId: string
  targetNickname: string
  adjustment: number
  reason: string
  adminId: string
  adminName: string
  createdAt: string
}

export interface JoinRequestVehicle {
  vehicleId?: string
  plateNumber: string
  equipmentType: "sky" | "ladder"
  equipmentLabel: string
  tonnage: string
}

export interface GroupJoinRequest {
  id: string
  groupId: string
  applicantId: string
  applicantName: string
  applicantPhone: string
  equipment: string
  tonnage: string
  vehicles: JoinRequestVehicle[]   // 가입 시 지정한 차량 목록
  message: string
  status: "pending" | "approved" | "rejected"
  processedBy?: string
  processedAt?: string
  createdAt: string
}

export interface GroupMemberLocation {
  id: string
  groupId: string
  memberId: string
  nickname: string
  avatar: string
  latitude: number
  longitude: number
  isSharing: boolean
  lastUpdatedAt: string
}

export interface GroupOrderHistory {
  id: string
  groupId: string
  type: "sent" | "received"
  memberId: string
  partnerName: string
  amount: number
  fee: number
  equipment: string
  tonnage: string
  vehicleNumber: string
  partnerAccount: string
  date: string
}

export interface GroupEventAlert {
  id: string
  groupId: string
  type: "arrival" | "matched" | "cancelled"
  title: string
  status: string
  statusDate: string
  ordererName: string
  accepterName: string
  workDate: string
  workDuration: string
  vehicle: string
  detail: string | null
  createdAt: string
}

// ==================== 도표 상수 ====================

export const SKY_TONNAGES = ["1톤~3톤", "5톤", "18톤(58)", "19톤(75)"]
export const LADDER_TONNAGES = ["1~1.4톤", "2.5톤", "3.5톤", "4.5톤", "5톤"]
export const SKY_WORK_TIMES = ["1시간(기본)", "4시간(반나절)", "8시간(하루)", "월대"]
export const SKY_PRICE_TYPES = ["신단가", "중단가", "구단가"]
export const LADDER_WORK_TIMES = ["기본~하루", "월대"]
export const LADDER_PRICE_TYPES = ["현장", "사다리"]

// 발주 장비기종 1차 카테고리와 매핑
export const SKY_MEMBER_TONNAGES = ["스카이전체", "1톤", "2.5톤", "3.5톤", "5톤", "18톤", "19톤", "굴절"]
export const LADDER_MEMBER_TONNAGES = ["사다리전체", "1톤", "1.4톤", "2.5톤", "3.5톤", "4.5톤", "5톤"]

// ==================== 기본 로고 ====================

export const DEFAULT_GROUP_LOGOS = [
  "/images/group-logos/logo-01.jpg",
  "/images/group-logos/logo-02.jpg",
  "/images/group-logos/logo-03.jpg",
  "/images/group-logos/logo-04.jpg",
  "/images/group-logos/logo-05.jpg",
  "/images/group-logos/logo-06.jpg",
  "/images/group-logos/logo-07.jpg",
]

// ==================== 헬퍼 함수 ====================

let groupIdCounter = 100
function generateGroupId(): string {
  groupIdCounter++
  return `grp-${String(groupIdCounter).padStart(3, "0")}`
}

  let genericIdCounter = 1000
  function generateId(prefix: string): string {
  genericIdCounter++
  return `${prefix}-${genericIdCounter}-${Date.now().toString(36)}`
  }

// ==================== 초기 데이터 ====================

const SEED_GROUP_ID = "group-seed-test1"

// 차량번호 생성 (지역 + 톤수기반)
const regions = ["서울", "경기", "인천", "경기", "서울"]
const skyTonnages = ["1톤", "2.5톤", "3.5톤", "5톤", "18톤", "19톤", "굴절"]
const ladderTonnages = ["1톤", "1.4톤", "2.5톤", "3.5톤", "4.5톤", "5톤"]
function generatePlateNumber(region: string, idx: number): string {
  const chars = "가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허"
  const c = chars[idx % chars.length]
  const num = String(1000 + ((idx * 137 + 42) % 9000))
  return `${region}${Math.floor(10 + (idx * 7) % 90)}${c}${num}`
}

// 시드용: 각 회원에 1~3대 랜덤 차량 생성 (스카이 + 고소작업차 mix)
function generateSeedVehicles(memberIdx: number, primaryEquipment: "sky" | "ladder", primaryTonnage: string): GroupVehicle[] {
  // 결정론적 랜덤 (시드 기반)
  const s = memberIdx * 17 + 3
  const vehicleCount = 1 + (s % 3) // 1~3대
  const vehicles: GroupVehicle[] = []
  const region = regions[memberIdx % regions.length]

  // 첫 번째 차량: 메인 장비
  vehicles.push({
    id: `gv-${memberIdx}-0`,
    equipmentType: primaryEquipment,
    tonnage: primaryTonnage,
    number: generatePlateNumber(region, memberIdx * 10),
    isMain: true,
  })

  // 추가 차량: 스카이/고소작업차 혼합
  for (let v = 1; v < vehicleCount; v++) {
    const isOtherType = (s + v) % 2 === 0
    const eqType: "sky" | "ladder" = isOtherType
      ? (primaryEquipment === "sky" ? "ladder" : "sky")
      : primaryEquipment
    const tonnageList = eqType === "sky" ? skyTonnages : ladderTonnages
    const ton = tonnageList[(memberIdx + v * 3) % tonnageList.length]
    vehicles.push({
      id: `gv-${memberIdx}-${v}`,
      equipmentType: eqType,
      tonnage: ton,
      number: generatePlateNumber(region, memberIdx * 10 + v),
      isMain: false,
    })
  }

  return vehicles
}

const seedGroupMembers: GroupMember[] = [
  // ===== 기존 스카이 회원 21명 (vehicles 추가) =====
  { id: "member-seed-0", groupId: SEED_GROUP_ID, memberId: "user-001", nickname: "에이스", name: "김철형", role: "leader", joinedAt: "2025-01-01T00:00:00.000Z", isLocationSharing: true, vehicles: [
    { id: "gv-0-0", equipmentType: "sky", tonnage: "1톤", number: "서울78라1234", isMain: true },
    { id: "gv-0-1", equipmentType: "sky", tonnage: "2톤", number: "서울90마5678", isMain: false },
    { id: "gv-0-2", equipmentType: "sky", tonnage: "3.5톤", number: "13나2345", isMain: false },
    { id: "gv-0-3", equipmentType: "ladder", tonnage: "1.4톤", number: "12나3452", isMain: false },
    { id: "gv-0-4", equipmentType: "ladder", tonnage: "1.4톤", number: "31아2434", isMain: false },
  ], attendanceStatus: "full_day", equipment: "스카이&사다리", tonnage: "1톤", garage: "서울 강남", phone: "010-2812-1228", account: "국민 123-456-0001" },
  { id: "member-seed-1", groupId: SEED_GROUP_ID, memberId: "user-s02", nickname: "스카이킹", name: "이준호", role: "manager", joinedAt: "2025-01-02T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(1, "sky", "1톤"), attendanceStatus: "morning", equipment: "스카이", tonnage: "1톤", garage: "서울 송파", phone: "010-1234-0002", account: "신한 123-456-0002" },
  { id: "member-seed-2", groupId: SEED_GROUP_ID, memberId: "user-s03", nickname: "번개호", name: "최민수", role: "member", joinedAt: "2025-01-03T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(2, "sky", "2.5톤"), attendanceStatus: "full_day", equipment: "스카이", tonnage: "2.5톤", garage: "경기 성남", phone: "010-1234-0003", account: "우리 123-456-0003" },
  { id: "member-seed-3", groupId: SEED_GROUP_ID, memberId: "user-s04", nickname: "독수리", name: "정대현", role: "member", joinedAt: "2025-01-04T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(3, "sky", "2.5톤"), attendanceStatus: "afternoon", equipment: "스카이", tonnage: "2.5톤", garage: "경기 수원", phone: "010-1234-0004", account: "하나 123-456-0004" },
  { id: "member-seed-4", groupId: SEED_GROUP_ID, memberId: "user-s05", nickname: "철벽", name: "강승우", role: "member", joinedAt: "2025-01-05T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(4, "sky", "3.5톤"), attendanceStatus: null, equipment: "스카이", tonnage: "3.5톤", garage: "서울 마포", phone: "010-1234-0005", account: "국민 123-456-0005" },
  { id: "member-seed-5", groupId: SEED_GROUP_ID, memberId: "user-s06", nickname: "맹호", name: "조영진", role: "manager", joinedAt: "2025-01-06T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(5, "sky", "3.5톤"), attendanceStatus: "full_day", equipment: "스카이", tonnage: "3.5톤", garage: "인천 남동", phone: "010-1234-0006", account: "신한 123-456-0006" },
  { id: "member-seed-6", groupId: SEED_GROUP_ID, memberId: "user-s07", nickname: "거인", name: "윤상혁", role: "member", joinedAt: "2025-01-07T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(6, "sky", "3.5톤"), attendanceStatus: "morning_standby", equipment: "스카이", tonnage: "3.5톤", garage: "경기 안양", phone: "010-1234-0007", account: "우리 123-456-0007" },
  { id: "member-seed-7", groupId: SEED_GROUP_ID, memberId: "user-s08", nickname: "천둥", name: "장도윤", role: "member", joinedAt: "2025-01-08T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(7, "sky", "5톤"), attendanceStatus: "full_day", equipment: "스카이", tonnage: "5톤", garage: "서울 구로", phone: "010-1234-0008", account: "하나 123-456-0008" },
  { id: "member-seed-8", groupId: SEED_GROUP_ID, memberId: "user-s09", nickname: "불꽃", name: "임재훈", role: "member", joinedAt: "2025-01-09T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(8, "sky", "5톤"), attendanceStatus: "day_standby", equipment: "스카이", tonnage: "5톤", garage: "경기 부천", phone: "010-1234-0009", account: "국민 123-456-0009" },
  { id: "member-seed-9", groupId: SEED_GROUP_ID, memberId: "user-s10", nickname: "태풍", name: "한기택", role: "member", joinedAt: "2025-01-10T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(9, "sky", "5톤"), attendanceStatus: "morning", equipment: "스카이", tonnage: "5톤", garage: "경기 광명", phone: "010-1234-0010", account: "신한 123-456-0010" },
  { id: "member-seed-10", groupId: SEED_GROUP_ID, memberId: "user-s11", nickname: "사자", name: "오세훈", role: "member", joinedAt: "2025-01-11T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(10, "sky", "18톤"), attendanceStatus: "full_day", equipment: "스카이", tonnage: "18톤", garage: "서울 영등포", phone: "010-1234-0011", account: "우리 123-456-0011" },
  { id: "member-seed-11", groupId: SEED_GROUP_ID, memberId: "user-s12", nickname: "용기사", name: "서진우", role: "member", joinedAt: "2025-01-12T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(11, "sky", "18톤"), attendanceStatus: "off", equipment: "스카이", tonnage: "18톤", garage: "경기 화성", phone: "010-1234-0012", account: "하나 123-456-0012" },
  { id: "member-seed-12", groupId: SEED_GROUP_ID, memberId: "user-s13", nickname: "대포", name: "신동혁", role: "member", joinedAt: "2025-01-13T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(12, "sky", "19톤"), attendanceStatus: "full_day", equipment: "스카이", tonnage: "19톤", garage: "경기 용인", phone: "010-1234-0013", account: "국민 123-456-0013" },
  { id: "member-seed-13", groupId: SEED_GROUP_ID, memberId: "user-s14", nickname: "바위", name: "권태호", role: "member", joinedAt: "2025-01-14T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(13, "sky", "19톤"), attendanceStatus: null, equipment: "스카이", tonnage: "19톤", garage: "인천 서구", phone: "010-1234-0014", account: "신한 123-456-0014" },
  { id: "member-seed-14", groupId: SEED_GROUP_ID, memberId: "user-s15", nickname: "꺾이지않는마음", name: "황준서", role: "member", joinedAt: "2025-01-15T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(14, "sky", "굴절"), attendanceStatus: "full_day", equipment: "스카이", tonnage: "굴절", garage: "서울 성동", phone: "010-1234-0015", account: "우리 123-456-0015" },
  { id: "member-seed-15", groupId: SEED_GROUP_ID, memberId: "user-s16", nickname: "연습", name: "안성민", role: "manager", joinedAt: "2025-01-16T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(15, "sky", "굴절"), attendanceStatus: "afternoon_standby", equipment: "스카이", tonnage: "굴절", garage: "경기 고양", phone: "010-1234-0016", account: "하나 123-456-0016" },
  { id: "member-seed-16", groupId: SEED_GROUP_ID, memberId: "user-s17", nickname: "배차장관리자", name: "송현우", role: "manager", joinedAt: "2025-01-17T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(16, "sky", "1톤"), attendanceStatus: "full_day", equipment: "스카이", tonnage: "1톤", garage: "서울 강서", phone: "010-1234-0017", account: "국민 123-456-0017" },
  { id: "member-seed-17", groupId: SEED_GROUP_ID, memberId: "user-s18", nickname: "사다리왕", name: "류재혁", role: "member", joinedAt: "2025-01-18T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(17, "sky", "2.5톤"), attendanceStatus: "monthly", equipment: "스카이", tonnage: "2.5톤", garage: "경기 파주", phone: "010-1234-0018", account: "신한 123-456-0018" },
  { id: "member-seed-18", groupId: SEED_GROUP_ID, memberId: "user-s19", nickname: "황소", name: "홍성필", role: "member", joinedAt: "2025-01-19T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(18, "sky", "5톤"), attendanceStatus: "full_day", equipment: "스카이", tonnage: "5톤", garage: "서울 동작", phone: "010-1234-0019", account: "우리 123-456-0019" },
  { id: "member-seed-19", groupId: SEED_GROUP_ID, memberId: "user-s20", nickname: "폭풍", name: "김도현", role: "member", joinedAt: "2025-01-20T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(19, "sky", "3.5톤"), attendanceStatus: "morning", equipment: "스카이", tonnage: "3.5톤", garage: "경기 의정부", phone: "010-1234-0020", account: "하나 123-456-0020" },
  { id: "member-seed-20", groupId: SEED_GROUP_ID, memberId: "user-s21", nickname: "박기성", name: "박기성", role: "member", joinedAt: "2026-02-08T09:30:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(20, "sky", "3.5톤"), attendanceStatus: null, equipment: "스카이", tonnage: "3.5톤", garage: "서울 강남", phone: "010-8672-0344", account: "국민 123-456-0344" },
  // ===== 사다리(고소작업차) 회원 20명 =====
  { id: "member-seed-l01", groupId: SEED_GROUP_ID, memberId: "user-ld01", nickname: "사다리에이스", name: "구본혁", role: "member", joinedAt: "2025-02-01T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(21, "ladder", "1톤"), attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "1톤", garage: "서울 강동", phone: "010-9001-0001", account: "국민 789-012-0001" },
  { id: "member-seed-l02", groupId: SEED_GROUP_ID, memberId: "user-ld02", nickname: "고소의달인", name: "문정환", role: "member", joinedAt: "2025-02-02T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(22, "ladder", "1.4톤"), attendanceStatus: "morning", equipment: "고소작업차", tonnage: "1.4톤", garage: "서울 중구", phone: "010-9001-0002", account: "신한 789-012-0002" },
  { id: "member-seed-l03", groupId: SEED_GROUP_ID, memberId: "user-ld03", nickname: "높이의왕", name: "배성호", role: "member", joinedAt: "2025-02-03T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(23, "ladder", "2.5톤"), attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "2.5톤", garage: "경기 하남", phone: "010-9001-0003", account: "우리 789-012-0003" },
  { id: "member-seed-l04", groupId: SEED_GROUP_ID, memberId: "user-ld04", nickname: "이삿짐특공대", name: "양현수", role: "member", joinedAt: "2025-02-04T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(24, "ladder", "3.5톤"), attendanceStatus: "afternoon", equipment: "고소작업차", tonnage: "3.5톤", garage: "경기 광주", phone: "010-9001-0004", account: "하나 789-012-0004" },
  { id: "member-seed-l05", groupId: SEED_GROUP_ID, memberId: "user-ld05", nickname: "안전제일", name: "노진우", role: "member", joinedAt: "2025-02-05T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(25, "ladder", "4.5톤"), attendanceStatus: null, equipment: "고소작업차", tonnage: "4.5톤", garage: "인천 계양", phone: "010-9001-0005", account: "국민 789-012-0005" },
  { id: "member-seed-l06", groupId: SEED_GROUP_ID, memberId: "user-ld06", nickname: "빠른손", name: "하동진", role: "manager", joinedAt: "2025-02-06T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(26, "ladder", "5톤"), attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "5톤", garage: "서울 용산", phone: "010-9001-0006", account: "신한 789-012-0006" },
  { id: "member-seed-l07", groupId: SEED_GROUP_ID, memberId: "user-ld07", nickname: "꼼꼼장인", name: "추성일", role: "member", joinedAt: "2025-02-07T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(27, "ladder", "1톤"), attendanceStatus: "morning_standby", equipment: "고소작업차", tonnage: "1톤", garage: "경기 김포", phone: "010-9001-0007", account: "우리 789-012-0007" },
  { id: "member-seed-l08", groupId: SEED_GROUP_ID, memberId: "user-ld08", nickname: "이사왕", name: "탁재민", role: "member", joinedAt: "2025-02-08T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(28, "ladder", "1.4톤"), attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "1.4톤", garage: "서울 종로", phone: "010-9001-0008", account: "하나 789-012-0008" },
  { id: "member-seed-l09", groupId: SEED_GROUP_ID, memberId: "user-ld09", nickname: "고층전문", name: "엄기훈", role: "member", joinedAt: "2025-02-09T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(29, "ladder", "2.5톤"), attendanceStatus: "day_standby", equipment: "고소작업차", tonnage: "2.5톤", garage: "경기 시흥", phone: "010-9001-0009", account: "국민 789-012-0009" },
  { id: "member-seed-l10", groupId: SEED_GROUP_ID, memberId: "user-ld10", nickname: "번개사다리", name: "피승현", role: "member", joinedAt: "2025-02-10T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(30, "ladder", "3.5톤"), attendanceStatus: "morning", equipment: "고소작업차", tonnage: "3.5톤", garage: "경기 안산", phone: "010-9001-0010", account: "신한 789-012-0010" },
  { id: "member-seed-l11", groupId: SEED_GROUP_ID, memberId: "user-ld11", nickname: "하늘다리", name: "길태웅", role: "member", joinedAt: "2025-02-11T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(31, "ladder", "4.5톤"), attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "4.5톤", garage: "서울 관악", phone: "010-9001-0011", account: "우리 789-012-0011" },
  { id: "member-seed-l12", groupId: SEED_GROUP_ID, memberId: "user-ld12", nickname: "든든이", name: "봉세찬", role: "member", joinedAt: "2025-02-12T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(32, "ladder", "5톤"), attendanceStatus: "off", equipment: "고소작업차", tonnage: "5톤", garage: "경기 남양주", phone: "010-9001-0012", account: "하나 789-012-0012" },
  { id: "member-seed-l13", groupId: SEED_GROUP_ID, memberId: "user-ld13", nickname: "작업의신", name: "도경민", role: "member", joinedAt: "2025-02-13T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(33, "ladder", "1톤"), attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "1톤", garage: "인천 연수", phone: "010-9001-0013", account: "국민 789-012-0013" },
  { id: "member-seed-l14", groupId: SEED_GROUP_ID, memberId: "user-ld14", nickname: "정밀이사", name: "남궁호", role: "member", joinedAt: "2025-02-14T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(34, "ladder", "2.5톤"), attendanceStatus: "afternoon_standby", equipment: "고소작업차", tonnage: "2.5톤", garage: "서울 은평", phone: "010-9001-0014", account: "신한 789-012-0014" },
  { id: "member-seed-l15", groupId: SEED_GROUP_ID, memberId: "user-ld15", nickname: "올라올라", name: "사공준", role: "member", joinedAt: "2025-02-15T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(35, "ladder", "3.5톤"), attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "3.5톤", garage: "경기 평택", phone: "010-9001-0015", account: "우리 789-012-0015" },
  { id: "member-seed-l16", groupId: SEED_GROUP_ID, memberId: "user-ld16", nickname: "무적사다리", name: "제갈현", role: "member", joinedAt: "2025-02-16T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(36, "ladder", "4.5톤"), attendanceStatus: "monthly", equipment: "고소작업차", tonnage: "4.5톤", garage: "서울 도봉", phone: "010-9001-0016", account: "하나 789-012-0016" },
  { id: "member-seed-l17", groupId: SEED_GROUP_ID, memberId: "user-ld17", nickname: "탑클래스", name: "선우진", role: "member", joinedAt: "2025-02-17T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(37, "ladder", "5톤"), attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "5톤", garage: "경기 오산", phone: "010-9001-0017", account: "국민 789-012-0017" },
  { id: "member-seed-l18", groupId: SEED_GROUP_ID, memberId: "user-ld18", nickname: "고공작업", name: "독고성", role: "member", joinedAt: "2025-02-18T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(38, "ladder", "1.4톤"), attendanceStatus: "morning", equipment: "고소작업차", tonnage: "1.4톤", garage: "서울 강북", phone: "010-9001-0018", account: "신한 789-012-0018" },
  { id: "member-seed-l19", groupId: SEED_GROUP_ID, memberId: "user-ld19", nickname: "사다리마스터", name: "황보건", role: "member", joinedAt: "2025-02-19T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(39, "ladder", "2.5톤"), attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "2.5톤", garage: "경기 양주", phone: "010-9001-0019", account: "우리 789-012-0019" },
  { id: "member-seed-l20", groupId: SEED_GROUP_ID, memberId: "user-ld20", nickname: "하이리프트", name: "어금호", role: "member", joinedAt: "2025-02-20T00:00:00.000Z", isLocationSharing: true, vehicles: generateSeedVehicles(40, "ladder", "3.5톤"), attendanceStatus: null, equipment: "고소작업차", tonnage: "3.5톤", garage: "인천 미추홀", phone: "010-9001-0020", account: "하나 789-012-0020" },
]

const seedTestGroup: Group = {
  id: SEED_GROUP_ID,
  name: "테스트모임방1",
  logoType: "default",
  logoValue: "0",
  isPublic: true,
  equipment: "both",
  isRecruiting: true,
  joinCondition: "경력3년이상",
  region: "서울경기",
  description: "테스트모임방입니다",
  leaderId: "user-001",
  leaderName: "김철형",
  memberCount: 41,
  joinFee: "",
  monthlyFee: "",
  createdAt: "2025-01-01T00:00:00.000Z",
  updatedAt: "2025-01-20T00:00:00.000Z",
  rankingCriteria: "cumulative",
  useAttendance: true,
  useLocation: true,
  attendanceTime: "08:00",
  members: seedGroupMembers,
}

const initialMyGroups: Group[] = [seedTestGroup]

const initialPublicGroups: Group[] = [seedTestGroup]

const initialAnnouncements: GroupAnnouncement[] = []

const initialMatchingRules: GroupMatchingRule[] = []
// 순위 데이터는 member-store의 MemberScoreRecord에서 관리
const initialSkyMembers: Omit<GroupMember, "id" | "groupId" | "joinedAt" | "isLocationSharing" | "vehicles">[] = [
  { memberId: "user-001", nickname: "에이스", name: "김철형", role: "leader", attendanceStatus: "full_day", equipment: "스카이", tonnage: "1톤", garage: "서울 강남", phone: "010-2812-1228", account: "국민 123-456-0001" },
  { memberId: "user-s02", nickname: "스카이킹", name: "이준호", role: "manager", attendanceStatus: "morning", equipment: "스카이", tonnage: "1톤", garage: "서울 송파", phone: "010-1234-0002", account: "신한 123-456-0002" },
  { memberId: "user-s03", nickname: "번개호", name: "최민수", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "2.5톤", garage: "경기 성남", phone: "010-1234-0003", account: "우리 123-456-0003" },
  { memberId: "user-s04", nickname: "독수리", name: "정대현", role: "member", attendanceStatus: "afternoon", equipment: "스카이", tonnage: "2.5톤", garage: "경기 수원", phone: "010-1234-0004", account: "하나 123-456-0004" },
  { memberId: "user-s05", nickname: "철벽", name: "강승우", role: "member", attendanceStatus: null, equipment: "스카이", tonnage: "3.5톤", garage: "서울 마포", phone: "010-1234-0005", account: "국민 123-456-0005" },
  { memberId: "user-s06", nickname: "맹호", name: "조영진", role: "manager", attendanceStatus: "full_day", equipment: "스카이", tonnage: "3.5톤", garage: "인천 남동", phone: "010-1234-0006", account: "신한 123-456-0006" },
  { memberId: "user-s07", nickname: "거인", name: "윤상혁", role: "member", attendanceStatus: "morning_standby", equipment: "스카이", tonnage: "3.5톤", garage: "경기 안양", phone: "010-1234-0007", account: "우리 123-456-0007" },
  { memberId: "user-s08", nickname: "천둥", name: "장도윤", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "5톤", garage: "서울 구로", phone: "010-1234-0008", account: "하나 123-456-0008" },
  { memberId: "user-s09", nickname: "불꽃", name: "임재훈", role: "member", attendanceStatus: "day_standby", equipment: "스카이", tonnage: "5톤", garage: "경기 부천", phone: "010-1234-0009", account: "국민 123-456-0009" },
  { memberId: "user-s10", nickname: "태풍", name: "한기택", role: "member", attendanceStatus: "morning", equipment: "스카이", tonnage: "5톤", garage: "경기 광명", phone: "010-1234-0010", account: "신한 123-456-0010" },
  { memberId: "user-s11", nickname: "사자", name: "오세훈", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "18톤", garage: "서울 영등포", phone: "010-1234-0011", account: "우리 123-456-0011" },
  { memberId: "user-s12", nickname: "용기사", name: "서진우", role: "member", attendanceStatus: "off", equipment: "스카이", tonnage: "18톤", garage: "경기 화성", phone: "010-1234-0012", account: "하나 123-456-0012" },
  { memberId: "user-s13", nickname: "대포", name: "신동혁", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "19톤", garage: "경기 용인", phone: "010-1234-0013", account: "국민 123-456-0013" },
  { memberId: "user-s14", nickname: "바위", name: "권태호", role: "member", attendanceStatus: null, equipment: "스카이", tonnage: "19톤", garage: "인천 서구", phone: "010-1234-0014", account: "신한 123-456-0014" },
  { memberId: "user-s15", nickname: "꺾이지않는마음", name: "황준서", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "굴절", garage: "서울 성동", phone: "010-1234-0015", account: "우리 123-456-0015" },
  { memberId: "user-s16", nickname: "연습", name: "안성민", role: "manager", attendanceStatus: "afternoon_standby", equipment: "스카이", tonnage: "굴절", garage: "경기 고양", phone: "010-1234-0016", account: "하나 123-456-0016" },
  { memberId: "user-s17", nickname: "배차장관리자", name: "송현우", role: "manager", attendanceStatus: "full_day", equipment: "스카이", tonnage: "1톤", garage: "서울 강서", phone: "010-1234-0017", account: "국민 123-456-0017" },
  { memberId: "user-s18", nickname: "사다리왕", name: "류재혁", role: "member", attendanceStatus: "monthly", equipment: "스카이", tonnage: "2.5톤", garage: "경기 파주", phone: "010-1234-0018", account: "신한 123-456-0018" },
  { memberId: "user-s19", nickname: "황소", name: "홍성필", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "5톤", garage: "서울 동작", phone: "010-1234-0019", account: "우리 123-456-0019" },
  { memberId: "user-s20", nickname: "폭풍", name: "김도현", role: "member", attendanceStatus: "morning", equipment: "스카이", tonnage: "3.5톤", garage: "경기 의정부", phone: "010-1234-0020", account: "하나 123-456-0020" },
  { memberId: "user-s21", nickname: "박기성", name: "박기성", role: "member", attendanceStatus: null, equipment: "스카이", tonnage: "3.5톤", garage: "서울 강남", phone: "010-8672-0344", account: "국민 123-456-0344" },
]
const initialLadderMembers: Omit<GroupMember, "id" | "groupId" | "joinedAt" | "isLocationSharing" | "vehicles">[] = [
  { memberId: "user-l01", nickname: "사다리왕", name: "류재혁", role: "leader", attendanceStatus: "full_day", equipment: "사다리", tonnage: "1톤", garage: "서울 강남", phone: "010-5678-0001", account: "국민 456-789-0001" },
  { memberId: "user-l02", nickname: "높이높이", name: "박승훈", role: "manager", attendanceStatus: "morning", equipment: "사다리", tonnage: "1.4톤", garage: "서울 서초", phone: "010-5678-0002", account: "신한 456-789-0002" },
  { memberId: "user-l03", nickname: "이삿짐왕", name: "김태준", role: "member", attendanceStatus: "full_day", equipment: "사다리", tonnage: "2.5톤", garage: "경기 분당", phone: "010-5678-0003", account: "우리 456-789-0003" },
  { memberId: "user-l04", nickname: "꼼꼼이", name: "이상원", role: "member", attendanceStatus: null, equipment: "사다리", tonnage: "3.5톤", garage: "경기 일산", phone: "010-5678-0004", account: "하나 456-789-0004" },
  { memberId: "user-l05", nickname: "장인정신", name: "최병호", role: "member", attendanceStatus: "full_day", equipment: "사다리", tonnage: "4.5톤", garage: "인천 부평", phone: "010-5678-0005", account: "국민 456-789-0005" },
  { memberId: "user-l06", nickname: "번개이사", name: "정우성", role: "member", attendanceStatus: "afternoon", equipment: "사다리", tonnage: "5톤", garage: "서울 노원", phone: "010-5678-0006", account: "신한 456-789-0006" },
  // 새 사다리(고소작업차) 회원 20명
  { memberId: "user-ld01", nickname: "사다리에이스", name: "구본혁", role: "member", attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "1톤", garage: "서울 강동", phone: "010-9001-0001", account: "국민 789-012-0001" },
  { memberId: "user-ld02", nickname: "고소의달인", name: "문정환", role: "member", attendanceStatus: "morning", equipment: "고소작업차", tonnage: "1.4톤", garage: "서울 중구", phone: "010-9001-0002", account: "신한 789-012-0002" },
  { memberId: "user-ld03", nickname: "높이의왕", name: "배성호", role: "member", attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "2.5톤", garage: "경기 하남", phone: "010-9001-0003", account: "우리 789-012-0003" },
  { memberId: "user-ld04", nickname: "이삿짐특공대", name: "양현수", role: "member", attendanceStatus: "afternoon", equipment: "고소작업차", tonnage: "3.5톤", garage: "경기 광주", phone: "010-9001-0004", account: "하나 789-012-0004" },
  { memberId: "user-ld05", nickname: "안전제일", name: "노진우", role: "member", attendanceStatus: null, equipment: "고소작업차", tonnage: "4.5톤", garage: "인천 계양", phone: "010-9001-0005", account: "국민 789-012-0005" },
  { memberId: "user-ld06", nickname: "빠른손", name: "하동진", role: "manager", attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "5톤", garage: "서울 용산", phone: "010-9001-0006", account: "신한 789-012-0006" },
  { memberId: "user-ld07", nickname: "꼼꼼장인", name: "추성일", role: "member", attendanceStatus: "morning_standby", equipment: "고소작업차", tonnage: "1톤", garage: "경기 김포", phone: "010-9001-0007", account: "우리 789-012-0007" },
  { memberId: "user-ld08", nickname: "이사왕", name: "탁재민", role: "member", attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "1.4톤", garage: "서울 종로", phone: "010-9001-0008", account: "하나 789-012-0008" },
  { memberId: "user-ld09", nickname: "고층전문", name: "엄기훈", role: "member", attendanceStatus: "day_standby", equipment: "고소작업차", tonnage: "2.5톤", garage: "경기 시흥", phone: "010-9001-0009", account: "국민 789-012-0009" },
  { memberId: "user-ld10", nickname: "번개사다리", name: "피승현", role: "member", attendanceStatus: "morning", equipment: "고소작업차", tonnage: "3.5톤", garage: "경기 안산", phone: "010-9001-0010", account: "신한 789-012-0010" },
  { memberId: "user-ld11", nickname: "하늘다리", name: "길태웅", role: "member", attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "4.5톤", garage: "서울 관악", phone: "010-9001-0011", account: "우리 789-012-0011" },
  { memberId: "user-ld12", nickname: "든든이", name: "봉세찬", role: "member", attendanceStatus: "off", equipment: "고소작업차", tonnage: "5톤", garage: "경기 남양주", phone: "010-9001-0012", account: "하나 789-012-0012" },
  { memberId: "user-ld13", nickname: "작업의신", name: "도경민", role: "member", attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "1톤", garage: "인천 연수", phone: "010-9001-0013", account: "국민 789-012-0013" },
  { memberId: "user-ld14", nickname: "정밀이사", name: "남궁호", role: "member", attendanceStatus: "afternoon_standby", equipment: "고소작업차", tonnage: "2.5톤", garage: "서울 은평", phone: "010-9001-0014", account: "신한 789-012-0014" },
  { memberId: "user-ld15", nickname: "올라올라", name: "사공준", role: "member", attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "3.5톤", garage: "경기 평택", phone: "010-9001-0015", account: "우리 789-012-0015" },
  { memberId: "user-ld16", nickname: "무적사다리", name: "제갈현", role: "member", attendanceStatus: "monthly", equipment: "고소작업차", tonnage: "4.5톤", garage: "서울 도봉", phone: "010-9001-0016", account: "하나 789-012-0016" },
  { memberId: "user-ld17", nickname: "탑클래스", name: "선우진", role: "member", attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "5톤", garage: "경기 오산", phone: "010-9001-0017", account: "국민 789-012-0017" },
  { memberId: "user-ld18", nickname: "고공작��", name: "독고성", role: "member", attendanceStatus: "morning", equipment: "고소작업차", tonnage: "1.4톤", garage: "서울 강북", phone: "010-9001-0018", account: "신한 789-012-0018" },
  { memberId: "user-ld19", nickname: "사다리마스터", name: "황보건", role: "member", attendanceStatus: "full_day", equipment: "고소작업차", tonnage: "2.5톤", garage: "경기 양주", phone: "010-9001-0019", account: "우리 789-012-0019" },
  { memberId: "user-ld20", nickname: "하이리프트", name: "어금호", role: "member", attendanceStatus: null, equipment: "고소작업차", tonnage: "3.5톤", garage: "인천 미추홀", phone: "010-9001-0020", account: "하나 789-012-0020" },
]
const initialScoreAdjustments: GroupScoreAdjustment[] = []
const initialJoinRequests: GroupJoinRequest[] = []
const initialLocations: GroupMemberLocation[] = [
  { id: "loc-s01", groupId: SEED_GROUP_ID, memberId: "user-001", nickname: "에이스", avatar: "김", latitude: 37.4979, longitude: 127.0276, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s02", groupId: SEED_GROUP_ID, memberId: "user-s02", nickname: "스카이킹", avatar: "스", latitude: 37.5145, longitude: 127.1050, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s03", groupId: SEED_GROUP_ID, memberId: "user-s03", nickname: "번개호", avatar: "번", latitude: 37.4020, longitude: 127.1086, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s04", groupId: SEED_GROUP_ID, memberId: "user-s04", nickname: "독수리", avatar: "독", latitude: 37.2636, longitude: 127.0286, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s05", groupId: SEED_GROUP_ID, memberId: "user-s05", nickname: "철벽", avatar: "철", latitude: 37.5538, longitude: 126.9107, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s06", groupId: SEED_GROUP_ID, memberId: "user-s06", nickname: "맹호", avatar: "맹", latitude: 37.4488, longitude: 126.7010, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s07", groupId: SEED_GROUP_ID, memberId: "user-s07", nickname: "거인", avatar: "거", latitude: 37.3943, longitude: 126.9568, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s08", groupId: SEED_GROUP_ID, memberId: "user-s08", nickname: "천둥", avatar: "천", latitude: 37.4954, longitude: 126.8876, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s09", groupId: SEED_GROUP_ID, memberId: "user-s09", nickname: "불꽃", avatar: "불", latitude: 37.5036, longitude: 126.7660, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s10", groupId: SEED_GROUP_ID, memberId: "user-s10", nickname: "태풍", avatar: "태", latitude: 37.4784, longitude: 126.8642, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s11", groupId: SEED_GROUP_ID, memberId: "user-s11", nickname: "사자", avatar: "사", latitude: 37.5264, longitude: 126.8963, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s12", groupId: SEED_GROUP_ID, memberId: "user-s12", nickname: "용기사", avatar: "���", latitude: 37.1994, longitude: 127.0748, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s13", groupId: SEED_GROUP_ID, memberId: "user-s13", nickname: "대포", avatar: "대", latitude: 37.3411, longitude: 127.0776, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s14", groupId: SEED_GROUP_ID, memberId: "user-s14", nickname: "바위", avatar: "바", latitude: 37.4563, longitude: 126.7052, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s15", groupId: SEED_GROUP_ID, memberId: "user-s15", nickname: "꺾이지않는마음", avatar: "꺾", latitude: 37.5614, longitude: 127.0368, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s16", groupId: SEED_GROUP_ID, memberId: "user-s16", nickname: "연습", avatar: "연", latitude: 37.6584, longitude: 126.8320, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s17", groupId: SEED_GROUP_ID, memberId: "user-s17", nickname: "배차장관리자", avatar: "배", latitude: 37.5509, longitude: 126.8497, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s18", groupId: SEED_GROUP_ID, memberId: "user-s18", nickname: "사다리왕", avatar: "사", latitude: 37.6593, longitude: 126.8353, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s19", groupId: SEED_GROUP_ID, memberId: "user-s19", nickname: "황소", avatar: "황", latitude: 37.5124, longitude: 126.9395, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-s20", groupId: SEED_GROUP_ID, memberId: "user-s20", nickname: "폭풍", avatar: "폭", latitude: 37.7381, longitude: 127.0337, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  // 사다리(고소작업차) 회원 위치
  { id: "loc-ld01", groupId: SEED_GROUP_ID, memberId: "user-ld01", nickname: "사다리에이스", avatar: "구", latitude: 37.5301, longitude: 127.1238, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld02", groupId: SEED_GROUP_ID, memberId: "user-ld02", nickname: "고소의달인", avatar: "문", latitude: 37.5636, longitude: 126.9970, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld03", groupId: SEED_GROUP_ID, memberId: "user-ld03", nickname: "높이의왕", avatar: "배", latitude: 37.5396, longitude: 127.2147, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld04", groupId: SEED_GROUP_ID, memberId: "user-ld04", nickname: "이삿짐특공대", avatar: "양", latitude: 37.4095, longitude: 127.2571, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld05", groupId: SEED_GROUP_ID, memberId: "user-ld05", nickname: "안전제일", avatar: "노", latitude: 37.5371, longitude: 126.7387, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld06", groupId: SEED_GROUP_ID, memberId: "user-ld06", nickname: "빠른손", avatar: "하", latitude: 37.5324, longitude: 126.9906, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld07", groupId: SEED_GROUP_ID, memberId: "user-ld07", nickname: "꼼꼼장인", avatar: "추", latitude: 37.5923, longitude: 126.7155, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld08", groupId: SEED_GROUP_ID, memberId: "user-ld08", nickname: "이사왕", avatar: "탁", latitude: 37.5730, longitude: 126.9794, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld09", groupId: SEED_GROUP_ID, memberId: "user-ld09", nickname: "고층전문", avatar: "엄", latitude: 37.3800, longitude: 126.8029, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld10", groupId: SEED_GROUP_ID, memberId: "user-ld10", nickname: "번개사다리", avatar: "피", latitude: 37.3219, longitude: 126.8311, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld11", groupId: SEED_GROUP_ID, memberId: "user-ld11", nickname: "하늘다리", avatar: "길", latitude: 37.4784, longitude: 126.9514, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld12", groupId: SEED_GROUP_ID, memberId: "user-ld12", nickname: "든든이", avatar: "봉", latitude: 37.6369, longitude: 127.2147, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld13", groupId: SEED_GROUP_ID, memberId: "user-ld13", nickname: "작업의신", avatar: "도", latitude: 37.3862, longitude: 126.6499, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld14", groupId: SEED_GROUP_ID, memberId: "user-ld14", nickname: "정밀이사", avatar: "남", latitude: 37.6176, longitude: 126.9227, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld15", groupId: SEED_GROUP_ID, memberId: "user-ld15", nickname: "올라올라", avatar: "사", latitude: 36.9921, longitude: 127.1127, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld16", groupId: SEED_GROUP_ID, memberId: "user-ld16", nickname: "무적사다리", avatar: "제", latitude: 37.6688, longitude: 127.0471, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld17", groupId: SEED_GROUP_ID, memberId: "user-ld17", nickname: "탑클래스", avatar: "선", latitude: 37.1497, longitude: 127.0772, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld18", groupId: SEED_GROUP_ID, memberId: "user-ld18", nickname: "고공작업", avatar: "독", latitude: 37.6396, longitude: 127.0256, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld19", groupId: SEED_GROUP_ID, memberId: "user-ld19", nickname: "사다리마스터", avatar: "황", latitude: 37.8285, longitude: 127.0457, isSharing: true, lastUpdatedAt: new Date().toISOString() },
  { id: "loc-ld20", groupId: SEED_GROUP_ID, memberId: "user-ld20", nickname: "하이리프트", avatar: "어", latitude: 37.4449, longitude: 126.7025, isSharing: true, lastUpdatedAt: new Date().toISOString() },
]
const initialOrderHistory: GroupOrderHistory[] = []
const initialEventAlerts: GroupEventAlert[] = []

// ==================== 스토어 정의 ====================

interface GroupStore {
  // 데이터
  myGroups: Group[]
  publicGroups: Group[]
  announcements: GroupAnnouncement[]
  matchingRules: GroupMatchingRule[]
  skyMembers: Omit<GroupMember, "id" | "groupId" | "joinedAt" | "isLocationSharing" | "vehicles">[]
  ladderMembers: Omit<GroupMember, "id" | "groupId" | "joinedAt" | "isLocationSharing" | "vehicles">[]
  scoreAdjustments: GroupScoreAdjustment[]
  joinRequests: GroupJoinRequest[]
  locations: GroupMemberLocation[]
  orderHistory: GroupOrderHistory[]
  eventAlerts: GroupEventAlert[]

  // 모임방 CRUD
  createGroup: (data: {
    name: string
    logoType: "default" | "text" | "upload"
    logoValue: string
    isPublic: boolean
    equipment: "sky" | "ladder" | "both"
    isRecruiting: boolean
    joinCondition: string
    region: string
    description: string
    leaderId: string
    leaderName: string
  }) => Group
  updateGroup: (groupId: string, data: Partial<Group>) => void
  deleteGroup: (groupId: string) => void
  getGroupById: (groupId: string) => Group | undefined

  // 회원 관리
  approveJoinRequest: (requestId: string) => void
  rejectJoinRequest: (requestId: string) => void
  submitJoinRequest: (data: Omit<GroupJoinRequest, "id" | "status" | "createdAt">) => void
  removeMember: (groupId: string, memberId: string) => void
  updateMemberRole: (groupId: string, memberId: string, role: "leader" | "manager" | "member") => void

  // 공지사항
  addAnnouncement: (data: Omit<GroupAnnouncement, "id" | "createdAt">) => void
  deleteAnnouncement: (announcementId: string) => void
  togglePinAnnouncement: (announcementId: string) => void
  getAnnouncementsByGroup: (groupId: string) => GroupAnnouncement[]

  // 점수 조정 (모임방 관리자용)
  addScoreAdjustment: (data: Omit<GroupScoreAdjustment, "id" | "createdAt">) => void

  // 매칭규칙
  updateMatchingRule: (groupId: string, data: Partial<GroupMatchingRule>) => void
  getMatchingRule: (groupId: string) => GroupMatchingRule | undefined

  // 수발주 현황
  getOrderHistoryByGroup: (groupId: string) => GroupOrderHistory[]

  // 점호
  updateAttendance: (groupId: string, memberId: string, status: AttendanceStatus) => void

  // 위치
  updateMemberLocation: (groupId: string, memberId: string, nickname: string, avatar: string, lat: number, lng: number) => void
  setMemberLocationSharing: (groupId: string, memberId: string, isSharing: boolean) => void

  // 유틸
  getMyGroupIds: (memberId: string) => string[]
  getPendingRequestCount: (groupId: string) => number
}

export const useGroupStore = create<GroupStore>()(persist((set, get) => ({
  myGroups: initialMyGroups,
  publicGroups: initialPublicGroups,
  announcements: initialAnnouncements,
  matchingRules: initialMatchingRules,
  skyMembers: initialSkyMembers,
  ladderMembers: initialLadderMembers,
  scoreAdjustments: initialScoreAdjustments,
  joinRequests: initialJoinRequests,
  locations: initialLocations,
  orderHistory: initialOrderHistory,
  eventAlerts: initialEventAlerts,

  // 모임방 개설
  createGroup: (data) => {
    const newGroup: Group = {
      id: generateGroupId(),
      ...data,
      memberCount: 1,
      joinFee: "",
      monthlyFee: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      rankingCriteria: "cumulative",
      useAttendance: true,
      useLocation: true,
      attendanceTime: "08:00",
      members: [{
        id: `member-${Date.now()}`,
        groupId: "",
        memberId: data.leaderId,
  nickname: data.leaderName,
  name: data.leaderName,
  role: "leader" as const,
        joinedAt: new Date().toISOString(),
        isLocationSharing: true,
        attendanceStatus: null,
        equipment: "",
        tonnage: "",
        garage: "",
        phone: "",
        account: "",
        vehicles: [],
      }],
    }
    newGroup.members![0].groupId = newGroup.id
    set((state) => {
      // 중복 방지: 같은 ID가 이미 있으면 제거 후 추가
      const dedupMyGroups = state.myGroups.filter((g) => g.id !== newGroup.id)
      const dedupPublicGroups = state.publicGroups.filter((g) => g.id !== newGroup.id)
      return {
        myGroups: [newGroup, ...dedupMyGroups],
        publicGroups: [newGroup, ...dedupPublicGroups],
      }
    })
    return newGroup
  },

  updateGroup: (groupId, data) => {
    set((state) => ({
      myGroups: state.myGroups.map((g) =>
        g.id === groupId ? { ...g, ...data, updatedAt: new Date().toISOString() } : g
      ),
      publicGroups: state.publicGroups.map((g) =>
        g.id === groupId ? { ...g, ...data, updatedAt: new Date().toISOString() } : g
      ),
    }))
  },

  deleteGroup: (groupId) => {
    set((state) => ({
      myGroups: state.myGroups.filter((g) => g.id !== groupId),
      publicGroups: state.publicGroups.filter((g) => g.id !== groupId),
    }))
  },

  getGroupById: (groupId) => {
    const state = get()
    return state.myGroups.find((g) => g.id === groupId) || state.publicGroups.find((g) => g.id === groupId)
  },

  // 가입 신청 승인
  approveJoinRequest: (requestId) => {
    set((state) => {
      const request = state.joinRequests.find((r) => r.id === requestId)
      if (!request) return state

      const updatedRequests = state.joinRequests.map((r) =>
        r.id === requestId ? { ...r, status: "approved" as const, processedAt: new Date().toISOString() } : r
      )

      const group = state.myGroups.find((g) => g.id === request.groupId)
      const updatedGroups = state.myGroups.map((g) =>
        g.id === request.groupId ? { ...g, memberCount: g.memberCount + 1 } : g
      )

      return {
        joinRequests: updatedRequests,
        myGroups: updatedGroups,
      }
    })
  },

  rejectJoinRequest: (requestId) => {
    set((state) => ({
      joinRequests: state.joinRequests.map((r) =>
        r.id === requestId ? { ...r, status: "rejected" as const, processedAt: new Date().toISOString() } : r
      ),
    }))
  },

  submitJoinRequest: (data) => {
    const newRequest: GroupJoinRequest = {
      ...data,
      id: generateId("jr"),
      status: "pending",
      createdAt: new Date().toISOString(),
    }
    set((state) => ({
      joinRequests: [...state.joinRequests, newRequest],
    }))
  },

  removeMember: (groupId, memberId) => {
    set((state) => ({
      myGroups: state.myGroups.map((g) =>
        g.id === groupId ? { ...g, memberCount: Math.max(0, g.memberCount - 1) } : g
      ),
      skyMembers: state.skyMembers.filter((m) => m.memberId !== memberId),
      ladderMembers: state.ladderMembers.filter((m) => m.memberId !== memberId),
    }))
  },

  updateMemberRole: (groupId, memberId, role) => {
    set((state) => ({
      // myGroups/publicGroups 내의 group.members 업데이트
      myGroups: state.myGroups.map((g) =>
        g.id === groupId
          ? { ...g, members: (g.members || []).map((m) => m.memberId === memberId ? { ...m, role } : m) }
          : g
      ),
      publicGroups: state.publicGroups.map((g) =>
        g.id === groupId
          ? { ...g, members: (g.members || []).map((m) => m.memberId === memberId ? { ...m, role } : m) }
          : g
      ),
      // 글로벌 배열도 동기화
      skyMembers: state.skyMembers.map((m) =>
        m.memberId === memberId ? { ...m, role } : m
      ),
      ladderMembers: state.ladderMembers.map((m) =>
        m.memberId === memberId ? { ...m, role } : m
      ),
    }))
  },

  // 공지사항
  addAnnouncement: (data) => {
    const newAnnouncement: GroupAnnouncement = {
      ...data,
      id: generateId("ann"),
      createdAt: new Date().toISOString(),
    }
    set((state) => ({
      announcements: [newAnnouncement, ...state.announcements],
    }))
  },

  deleteAnnouncement: (announcementId) => {
    set((state) => ({
      announcements: state.announcements.filter((a) => a.id !== announcementId),
    }))
  },

  togglePinAnnouncement: (announcementId) => {
    set((state) => ({
      announcements: state.announcements.map((a) =>
        a.id === announcementId ? { ...a, isPinned: !a.isPinned } : a
      ),
    }))
  },

  getAnnouncementsByGroup: (groupId) => {
    return get().announcements.filter((a) => a.groupId === groupId)
  },

  // 점수 조정
  addScoreAdjustment: (data) => {
    const newAdj: GroupScoreAdjustment = {
      ...data,
      id: generateId("adj"),
      createdAt: new Date().toISOString(),
    }
    set((state) => ({
      scoreAdjustments: [newAdj, ...state.scoreAdjustments],
    }))
  },

  updateMatchingRule: (groupId, data) => {
    set((state) => {
      const exists = state.matchingRules.some((r) => r.groupId === groupId)
      if (exists) {
        return {
          matchingRules: state.matchingRules.map((r) =>
            r.groupId === groupId ? { ...r, ...data } : r
          ),
        }
      }
      // 존재하지 않으면 기본값으로 새로 생성
      const newRule: GroupMatchingRule = {
        groupId,
        matchingMethod: "score",
        matchingPeriod: "1month",
        priorityRecoveryDays: 3,
        lastMonthPriority: "5일",
        thisMonthPriority: "5일",
        matchingTimeNormal: 3,
        matchingTimeUrgent: 1,
        designatedDispatch: true,
        middlePriceAllowed: true,
        oldPriceAllowed: false,
        multiVehicleLimit: 3,
        multiVehicleScoring: "shared",
        useCashPoint: true,
        eventAlert: true,
        extensionFee: true,
  orderScoreTable: {},
  acceptDeductionTable: {},
  feeTable: {},
  allowPublicFallback: true,
  publicFallbackTimeMinutes: 30,
  ...data,
  }
      return { matchingRules: [...state.matchingRules, newRule] }
    })
  },

  getMatchingRule: (groupId) => {
    return get().matchingRules.find((r) => r.groupId === groupId)
  },

  getOrderHistoryByGroup: (groupId) => {
    return get().orderHistory.filter((o) => o.groupId === groupId)
  },

  updateAttendance: (groupId, memberId, status) => {
  set((state) => ({
  skyMembers: state.skyMembers.map((m) =>
  m.memberId === memberId ? { ...m, attendanceStatus: status } : m
  ),
  ladderMembers: state.ladderMembers.map((m) =>
  m.memberId === memberId ? { ...m, attendanceStatus: status } : m
  ),
  }))
  },

  updateMemberLocation: (groupId, memberId, nickname, avatar, lat, lng) => {
    // 한국 영역 체크 (대략 33~39N, 124~132E)
    if (lat < 33 || lat > 39 || lng < 124 || lng > 132) return
    set((state) => {
      const exists = state.locations.some((l) => l.groupId === groupId && l.memberId === memberId)
      if (exists) {
        return {
          locations: state.locations.map((l) =>
            l.groupId === groupId && l.memberId === memberId
              ? { ...l, latitude: lat, longitude: lng, lastUpdatedAt: new Date().toISOString() }
              : l
          ),
        }
      }
      return {
        locations: [...state.locations, {
          id: `loc-${Date.now()}`,
          groupId,
          memberId,
          nickname,
          avatar,
          latitude: lat,
          longitude: lng,
          isSharing: true,
          lastUpdatedAt: new Date().toISOString(),
        }],
      }
    })
  },

  setMemberLocationSharing: (groupId, memberId, isSharing) => {
    set((state) => ({
      locations: state.locations.map((l) =>
        l.groupId === groupId && l.memberId === memberId ? { ...l, isSharing } : l
      ),
    }))
  },
  
  getMyGroupIds: (memberId) => {
    return get().myGroups
      .filter((g) => g.leaderId === memberId || g.members?.some((m) => m.memberId === memberId))
      .map((g) => g.id)
  },

  getPendingRequestCount: (groupId) => {
    return get().joinRequests.filter((r) => r.groupId === groupId && r.status === "pending").length
  },
}), {
  name: "group-store",
  version: 14,
  migrate: (persistedState: unknown, version: number) => {
  const state = persistedState as Record<string, unknown>
  if (version < 14) {
      const myGroups = Array.isArray(state.myGroups) ? (state.myGroups as Group[]).filter((g) => g.id !== SEED_GROUP_ID) : []
      const publicGroups = Array.isArray(state.publicGroups) ? (state.publicGroups as Group[]).filter((g) => g.id !== SEED_GROUP_ID) : []
      state.myGroups = [seedTestGroup, ...myGroups]
      state.publicGroups = [seedTestGroup, ...publicGroups]
      state.skyMembers = initialSkyMembers
      state.ladderMembers = initialLadderMembers
      state.locations = initialLocations
      delete state.rankings
      delete state.skyRankings
      delete state.ladderRankings
    }
    return state as GroupStore
  },
}))
