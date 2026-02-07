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
  tonnage: string
  number: string
  isMain: boolean
}

export interface GroupMember {
  id: string
  groupId: string
  memberId: string       // FK -> Member.id
  nickname: string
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
}

export interface GroupRankingEntry {
  memberId: string
  groupId: string
  nickname: string
  equipment: string
  tonnage: string
  joinScore: number        // 가입 점수 (최초 20점)
  lastMonthOrders: number  // 지난달 발주 건수
  lastMonthReceived: number // 지난달 수주 건수
  activityScore: number    // 활동 점수
  adjustmentScore: number  // 조정 점수
  month: string            // "2026-01" 형태 (해당 월)
  isMe: boolean
}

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

export interface GroupJoinRequest {
  id: string
  groupId: string
  applicantId: string
  applicantName: string
  applicantPhone: string
  equipment: string
  tonnage: string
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
  return `${prefix}-${genericIdCounter}`
}

// ==================== 초기 데이터 ====================

const SEED_GROUP_ID = "group-seed-test1"

const seedGroupMembers: GroupMember[] = [
  { id: "member-seed-0", groupId: SEED_GROUP_ID, memberId: "user-s01", nickname: "하늘왕", role: "leader", joinedAt: "2025-01-01T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "full_day", equipment: "스카이", tonnage: "1톤", garage: "서울 강남", phone: "010-1234-0001", account: "국민 123-456-0001" },
  { id: "member-seed-1", groupId: SEED_GROUP_ID, memberId: "user-s02", nickname: "스카이킹", role: "manager", joinedAt: "2025-01-02T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "morning", equipment: "스카이", tonnage: "1톤", garage: "서울 송파", phone: "010-1234-0002", account: "신한 123-456-0002" },
  { id: "member-seed-2", groupId: SEED_GROUP_ID, memberId: "user-s03", nickname: "번개호", role: "member", joinedAt: "2025-01-03T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "full_day", equipment: "스카이", tonnage: "2.5톤", garage: "경기 성남", phone: "010-1234-0003", account: "우리 123-456-0003" },
  { id: "member-seed-3", groupId: SEED_GROUP_ID, memberId: "user-s04", nickname: "독수리", role: "member", joinedAt: "2025-01-04T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "afternoon", equipment: "스카이", tonnage: "2.5톤", garage: "경기 수원", phone: "010-1234-0004", account: "하나 123-456-0004" },
  { id: "member-seed-4", groupId: SEED_GROUP_ID, memberId: "user-s05", nickname: "철벽", role: "member", joinedAt: "2025-01-05T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: null, equipment: "스카이", tonnage: "3.5톤", garage: "서울 마포", phone: "010-1234-0005", account: "국민 123-456-0005" },
  { id: "member-seed-5", groupId: SEED_GROUP_ID, memberId: "user-s06", nickname: "맹호", role: "manager", joinedAt: "2025-01-06T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "full_day", equipment: "스카이", tonnage: "3.5톤", garage: "인천 남동", phone: "010-1234-0006", account: "신한 123-456-0006" },
  { id: "member-seed-6", groupId: SEED_GROUP_ID, memberId: "user-s07", nickname: "거인", role: "member", joinedAt: "2025-01-07T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "morning_standby", equipment: "스카이", tonnage: "3.5톤", garage: "경기 안양", phone: "010-1234-0007", account: "우리 123-456-0007" },
  { id: "member-seed-7", groupId: SEED_GROUP_ID, memberId: "user-s08", nickname: "천둥", role: "member", joinedAt: "2025-01-08T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "full_day", equipment: "스카이", tonnage: "5톤", garage: "서울 구로", phone: "010-1234-0008", account: "하나 123-456-0008" },
  { id: "member-seed-8", groupId: SEED_GROUP_ID, memberId: "user-s09", nickname: "불꽃", role: "member", joinedAt: "2025-01-09T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "day_standby", equipment: "스카이", tonnage: "5톤", garage: "경기 부천", phone: "010-1234-0009", account: "국민 123-456-0009" },
  { id: "member-seed-9", groupId: SEED_GROUP_ID, memberId: "user-s10", nickname: "태풍", role: "member", joinedAt: "2025-01-10T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "morning", equipment: "스카이", tonnage: "5톤", garage: "경기 광명", phone: "010-1234-0010", account: "신한 123-456-0010" },
  { id: "member-seed-10", groupId: SEED_GROUP_ID, memberId: "user-s11", nickname: "사자", role: "member", joinedAt: "2025-01-11T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "full_day", equipment: "스카이", tonnage: "18톤", garage: "서울 영등포", phone: "010-1234-0011", account: "우리 123-456-0011" },
  { id: "member-seed-11", groupId: SEED_GROUP_ID, memberId: "user-s12", nickname: "용기사", role: "member", joinedAt: "2025-01-12T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "off", equipment: "스카이", tonnage: "18톤", garage: "경기 화성", phone: "010-1234-0012", account: "하나 123-456-0012" },
  { id: "member-seed-12", groupId: SEED_GROUP_ID, memberId: "user-s13", nickname: "대포", role: "member", joinedAt: "2025-01-13T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "full_day", equipment: "스카이", tonnage: "19톤", garage: "경기 용인", phone: "010-1234-0013", account: "국민 123-456-0013" },
  { id: "member-seed-13", groupId: SEED_GROUP_ID, memberId: "user-s14", nickname: "바위", role: "member", joinedAt: "2025-01-14T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: null, equipment: "스카이", tonnage: "19톤", garage: "인천 서구", phone: "010-1234-0014", account: "신한 123-456-0014" },
  { id: "member-seed-14", groupId: SEED_GROUP_ID, memberId: "user-s15", nickname: "꺾이지않는마음", role: "member", joinedAt: "2025-01-15T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "full_day", equipment: "스카이", tonnage: "굴절", garage: "서울 성동", phone: "010-1234-0015", account: "우리 123-456-0015" },
  { id: "member-seed-15", groupId: SEED_GROUP_ID, memberId: "user-s16", nickname: "연습", role: "manager", joinedAt: "2025-01-16T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "afternoon_standby", equipment: "스카이", tonnage: "굴절", garage: "경기 고양", phone: "010-1234-0016", account: "하나 123-456-0016" },
  { id: "member-seed-16", groupId: SEED_GROUP_ID, memberId: "user-s17", nickname: "배차장관리자", role: "manager", joinedAt: "2025-01-17T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "full_day", equipment: "스카이", tonnage: "1톤", garage: "서울 강서", phone: "010-1234-0017", account: "국민 123-456-0017" },
  { id: "member-seed-17", groupId: SEED_GROUP_ID, memberId: "user-s18", nickname: "사다리왕", role: "member", joinedAt: "2025-01-18T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "monthly", equipment: "스카이", tonnage: "2.5톤", garage: "경기 파주", phone: "010-1234-0018", account: "신한 123-456-0018" },
  { id: "member-seed-18", groupId: SEED_GROUP_ID, memberId: "user-s19", nickname: "황소", role: "member", joinedAt: "2025-01-19T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "full_day", equipment: "스카이", tonnage: "5톤", garage: "서울 동작", phone: "010-1234-0019", account: "우리 123-456-0019" },
  { id: "member-seed-19", groupId: SEED_GROUP_ID, memberId: "user-s20", nickname: "폭풍", role: "member", joinedAt: "2025-01-20T00:00:00.000Z", isLocationSharing: true, vehicles: [], attendanceStatus: "morning", equipment: "스카이", tonnage: "3.5톤", garage: "경기 의정부", phone: "010-1234-0020", account: "하나 123-456-0020" },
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
  leaderId: "user-s01",
  leaderName: "하늘왕",
  memberCount: 20,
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
// 시드 순위 데이터 - 모든 회원에 가입점수 20점 + 랜덤 점수
function generateSeedRankings(): GroupRankingEntry[] {
  const members = [
    { id: "user-s01", nick: "하늘왕", eq: "스카이", ton: "1톤" },
    { id: "user-s02", nick: "스카이킹", eq: "스카이", ton: "1톤" },
    { id: "user-s03", nick: "번개호", eq: "스카이", ton: "2.5톤" },
    { id: "user-s04", nick: "독수리", eq: "스카이", ton: "2.5톤" },
    { id: "user-s05", nick: "철벽", eq: "스카이", ton: "3.5톤" },
    { id: "user-s06", nick: "맹호", eq: "스카이", ton: "3.5톤" },
    { id: "user-s07", nick: "거인", eq: "스카이", ton: "3.5톤" },
    { id: "user-s08", nick: "천둥", eq: "스카이", ton: "5톤" },
    { id: "user-s09", nick: "불꽃", eq: "스카이", ton: "5톤" },
    { id: "user-s10", nick: "태풍", eq: "스카이", ton: "5톤" },
    { id: "user-s11", nick: "사자", eq: "스카이", ton: "18톤" },
    { id: "user-s12", nick: "용기사", eq: "스카이", ton: "18톤" },
    { id: "user-s13", nick: "대포", eq: "스카이", ton: "19톤" },
    { id: "user-s14", nick: "바위", eq: "스카이", ton: "19톤" },
    { id: "user-s15", nick: "꺾이지않는마음", eq: "스카이", ton: "굴절" },
    { id: "user-s16", nick: "연습", eq: "스카이", ton: "굴절" },
    { id: "user-s17", nick: "배차장관리자", eq: "스카이", ton: "1톤" },
    { id: "user-s18", nick: "사다리왕", eq: "사다리", ton: "2.5톤" },
    { id: "user-s19", nick: "황소", eq: "스카이", ton: "5톤" },
    { id: "user-s20", nick: "폭풍", eq: "스카이", ton: "3.5톤" },
  ]
  // seeded pseudo-random (deterministic)
  const seed = [7,3,12,5,9,2,15,8,1,11,6,14,4,10,13,16,0,17,19,18]
  const months = ["2025-12", "2026-01"]
  const entries: GroupRankingEntry[] = []
  for (const month of months) {
    members.forEach((m, i) => {
      const s = seed[i]
      const orders = month === "2025-12" ? (s * 3 + 2) % 20 : (s * 2 + 5) % 18
      const received = month === "2025-12" ? (s * 2 + 1) % 15 : (s * 3 + 2) % 14
      const activity = month === "2025-12" ? (s * 4 + 3) % 25 : (s * 5 + 1) % 30
      const adj = i % 7 === 0 ? (month === "2025-12" ? 5 : -3) : 0
      entries.push({
        memberId: m.id,
        groupId: SEED_GROUP_ID,
        nickname: m.nick,
        equipment: m.eq,
        tonnage: m.ton,
        joinScore: 20,
        lastMonthOrders: orders,
        lastMonthReceived: received,
        activityScore: activity,
        adjustmentScore: adj,
        month,
        isMe: m.id === "user-s01",
      })
    })
  }
  return entries
}
const initialRankings: GroupRankingEntry[] = generateSeedRankings()
const initialSkyMembers: Omit<GroupMember, "id" | "groupId" | "joinedAt" | "isLocationSharing" | "vehicles">[] = [
  { memberId: "user-s01", nickname: "하늘왕", role: "leader", attendanceStatus: "full_day", equipment: "스카이", tonnage: "1톤", garage: "서울 강남", phone: "010-1234-0001", account: "국민 123-456-0001" },
  { memberId: "user-s02", nickname: "스카이킹", role: "manager", attendanceStatus: "morning", equipment: "스카이", tonnage: "1톤", garage: "서울 송파", phone: "010-1234-0002", account: "신한 123-456-0002" },
  { memberId: "user-s03", nickname: "번개호", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "2.5톤", garage: "경기 성남", phone: "010-1234-0003", account: "우리 123-456-0003" },
  { memberId: "user-s04", nickname: "독수리", role: "member", attendanceStatus: "afternoon", equipment: "스카이", tonnage: "2.5톤", garage: "경기 수원", phone: "010-1234-0004", account: "하나 123-456-0004" },
  { memberId: "user-s05", nickname: "철벽", role: "member", attendanceStatus: null, equipment: "스카이", tonnage: "3.5톤", garage: "서울 ��������포", phone: "010-1234-0005", account: "국민 123-456-0005" },
  { memberId: "user-s06", nickname: "맹호", role: "manager", attendanceStatus: "full_day", equipment: "스카이", tonnage: "3.5톤", garage: "인천 남동", phone: "010-1234-0006", account: "신한 123-456-0006" },
  { memberId: "user-s07", nickname: "거인", role: "member", attendanceStatus: "morning_standby", equipment: "스카이", tonnage: "3.5톤", garage: "경기 안양", phone: "010-1234-0007", account: "우리 123-456-0007" },
  { memberId: "user-s08", nickname: "천둥", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "5톤", garage: "서울 구로", phone: "010-1234-0008", account: "하나 123-456-0008" },
  { memberId: "user-s09", nickname: "불꽃", role: "member", attendanceStatus: "day_standby", equipment: "스카이", tonnage: "5톤", garage: "경기 부천", phone: "010-1234-0009", account: "국민 123-456-0009" },
  { memberId: "user-s10", nickname: "태풍", role: "member", attendanceStatus: "morning", equipment: "스카이", tonnage: "5톤", garage: "경기 광명", phone: "010-1234-0010", account: "신한 123-456-0010" },
  { memberId: "user-s11", nickname: "사자", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "18톤", garage: "서울 영등포", phone: "010-1234-0011", account: "우리 123-456-0011" },
  { memberId: "user-s12", nickname: "용기사", role: "member", attendanceStatus: "off", equipment: "스카이", tonnage: "18톤", garage: "경기 화성", phone: "010-1234-0012", account: "하나 123-456-0012" },
  { memberId: "user-s13", nickname: "대포", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "19톤", garage: "경기 용인", phone: "010-1234-0013", account: "국민 123-456-0013" },
  { memberId: "user-s14", nickname: "바위", role: "member", attendanceStatus: null, equipment: "스카이", tonnage: "19톤", garage: "인천 서구", phone: "010-1234-0014", account: "신한 123-456-0014" },
  { memberId: "user-s15", nickname: "꺾이지않는마음", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "굴절", garage: "서울 성동", phone: "010-1234-0015", account: "우리 123-456-0015" },
  { memberId: "user-s16", nickname: "연습", role: "manager", attendanceStatus: "afternoon_standby", equipment: "스카이", tonnage: "굴절", garage: "경기 고양", phone: "010-1234-0016", account: "하나 123-456-0016" },
  { memberId: "user-s17", nickname: "배차장관리자", role: "manager", attendanceStatus: "full_day", equipment: "스카이", tonnage: "1톤", garage: "서울 강서", phone: "010-1234-0017", account: "국민 123-456-0017" },
  { memberId: "user-s18", nickname: "사다리왕", role: "member", attendanceStatus: "monthly", equipment: "스카이", tonnage: "2.5톤", garage: "경기 파주", phone: "010-1234-0018", account: "신한 123-456-0018" },
  { memberId: "user-s19", nickname: "황소", role: "member", attendanceStatus: "full_day", equipment: "스카이", tonnage: "5톤", garage: "서울 동작", phone: "010-1234-0019", account: "우리 123-456-0019" },
  { memberId: "user-s20", nickname: "폭풍", role: "member", attendanceStatus: "morning", equipment: "스카이", tonnage: "3.5톤", garage: "경기 의정부", phone: "010-1234-0020", account: "하나 123-456-0020" },
]
const initialLadderMembers: Omit<GroupMember, "id" | "groupId" | "joinedAt" | "isLocationSharing" | "vehicles">[] = [
  { memberId: "user-l01", nickname: "사다리왕", role: "leader", attendanceStatus: "full_day", equipment: "사다리", tonnage: "1톤", garage: "서울 강남", phone: "010-5678-0001", account: "국민 456-789-0001" },
  { memberId: "user-l02", nickname: "높이높이", role: "manager", attendanceStatus: "morning", equipment: "사다리", tonnage: "1.4톤", garage: "서울 서초", phone: "010-5678-0002", account: "신한 456-789-0002" },
  { memberId: "user-l03", nickname: "이삿짐왕", role: "member", attendanceStatus: "full_day", equipment: "사다리", tonnage: "2.5톤", garage: "경기 분당", phone: "010-5678-0003", account: "우리 456-789-0003" },
  { memberId: "user-l04", nickname: "꼼꼼이", role: "member", attendanceStatus: null, equipment: "사다리", tonnage: "3.5톤", garage: "경기 일산", phone: "010-5678-0004", account: "하나 456-789-0004" },
  { memberId: "user-l05", nickname: "장인정신", role: "member", attendanceStatus: "full_day", equipment: "사다리", tonnage: "4.5톤", garage: "인천 부평", phone: "010-5678-0005", account: "국민 456-789-0005" },
  { memberId: "user-l06", nickname: "번개이사", role: "member", attendanceStatus: "afternoon", equipment: "사다리", tonnage: "5톤", garage: "서울 노원", phone: "010-5678-0006", account: "신한 456-789-0006" },
]
const initialScoreAdjustments: GroupScoreAdjustment[] = []
const initialJoinRequests: GroupJoinRequest[] = []
const initialLocations: GroupMemberLocation[] = [
  { id: "loc-s01", groupId: SEED_GROUP_ID, memberId: "user-s01", nickname: "하늘왕", avatar: "하", latitude: 37.4979, longitude: 127.0276, isSharing: true, lastUpdatedAt: new Date().toISOString() },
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
  rankings: GroupRankingEntry[]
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

  // 순위/점수
  addScoreAdjustment: (data: Omit<GroupScoreAdjustment, "id" | "createdAt">) => void
  getRankingsByGroup: (groupId: string, month: string) => GroupRankingEntry[]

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
  rankings: initialRankings,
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

  getRankingsByGroup: (groupId, month) => {
  const state = get()
  return state.rankings.filter((r) => r.groupId === groupId && r.month === month)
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
  version: 6,
  migrate: (persistedState: unknown, version: number) => {
    const state = persistedState as Record<string, unknown>
    if (version < 6) {
      const myGroups = Array.isArray(state.myGroups) ? (state.myGroups as Group[]).filter((g) => g.id !== SEED_GROUP_ID) : []
      const publicGroups = Array.isArray(state.publicGroups) ? (state.publicGroups as Group[]).filter((g) => g.id !== SEED_GROUP_ID) : []
      state.myGroups = [seedTestGroup, ...myGroups]
      state.publicGroups = [seedTestGroup, ...publicGroups]
      state.skyMembers = initialSkyMembers
      state.ladderMembers = initialLadderMembers
      state.locations = initialLocations
      state.rankings = initialRankings
      // 이전 skyRankings/ladderRankings 제거
      delete state.skyRankings
      delete state.ladderRankings
    }
    return state as GroupStore
  },
}))
