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
  feeTable: Record<string, { type: "percent" | "fixed"; value: number }>
}

export interface GroupRankingEntry {
  memberId: string
  nickname: string
  equipment: "sky" | "ladder"
  tonnage: string
  vehicleNumber: string
  lastMonthOrders: number
  lastMonthReceived: number
  activityScore: number
  adjustmentScore: number
  totalScore: number
  rank: number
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

const initialMyGroups: Group[] = []

const initialPublicGroups: Group[] = []

const initialAnnouncements: GroupAnnouncement[] = []

const initialMatchingRules: GroupMatchingRule[] = []
const initialSkyRankings: GroupRankingEntry[] = []
const initialLadderRankings: GroupRankingEntry[] = []
const initialSkyMembers: Omit<GroupMember, "id" | "groupId" | "joinedAt" | "isLocationSharing" | "vehicles">[] = []
const initialLadderMembers: Omit<GroupMember, "id" | "groupId" | "joinedAt" | "isLocationSharing" | "vehicles">[] = []
const initialScoreAdjustments: GroupScoreAdjustment[] = []
const initialJoinRequests: GroupJoinRequest[] = []
const initialLocations: GroupMemberLocation[] = []
const initialOrderHistory: GroupOrderHistory[] = []
const initialEventAlerts: GroupEventAlert[] = []

// ==================== 스토어 정의 ====================

interface GroupStore {
  // 데이터
  myGroups: Group[]
  publicGroups: Group[]
  announcements: GroupAnnouncement[]
  matchingRules: GroupMatchingRule[]
  skyRankings: GroupRankingEntry[]
  ladderRankings: GroupRankingEntry[]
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
  getRankingsByGroup: (groupId: string, equipment: "sky" | "ladder") => GroupRankingEntry[]

  // 매칭규칙
  updateMatchingRule: (groupId: string, data: Partial<GroupMatchingRule>) => void
  getMatchingRule: (groupId: string) => GroupMatchingRule | undefined

  // 수발주 현황
  getOrderHistoryByGroup: (groupId: string) => GroupOrderHistory[]

  // 점호
  updateAttendance: (groupId: string, memberId: string, status: AttendanceStatus) => void

  // 유틸
  getMyGroupIds: (memberId: string) => string[]
  getPendingRequestCount: (groupId: string) => number
}

export const useGroupStore = create<GroupStore>()(persist((set, get) => ({
  myGroups: initialMyGroups,
  publicGroups: initialPublicGroups,
  announcements: initialAnnouncements,
  matchingRules: initialMatchingRules,
  skyRankings: initialSkyRankings,
  ladderRankings: initialLadderRankings,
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
        name: data.leaderName,
        role: "leader" as const,
        joinedAt: new Date().toISOString(),
        isLocationSharing: false,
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

  getRankingsByGroup: (groupId, equipment) => {
    const state = get()
    return equipment === "sky" ? state.skyRankings : state.ladderRankings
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
  version: 2,
  migrate: (persistedState: unknown, version: number) => {
    const state = persistedState as Record<string, unknown>
    // version 1 -> 2: 기존 데이터 중복 제거
    if (version < 2) {
      if (Array.isArray(state.myGroups)) {
        const seen = new Set<string>()
        state.myGroups = state.myGroups.filter((g: Group) => {
          if (seen.has(g.id)) return false
          seen.add(g.id)
          return true
        })
      }
      if (Array.isArray(state.publicGroups)) {
        const seen = new Set<string>()
        state.publicGroups = state.publicGroups.filter((g: Group) => {
          if (seen.has(g.id)) return false
          seen.add(g.id)
          return true
        })
      }
    }
    return state as GroupStore
  },
}))
