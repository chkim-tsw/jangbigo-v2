import { eq, and, desc } from "drizzle-orm"
import { db } from "@/lib/db"
import {
  groups,
  groupMembers,
  groupVehicles,
  groupMatchingRules,
  groupAnnouncements,
  groupJoinRequests,
} from "@/lib/db/schema"
import { addNotification } from "./order-service"

// ==================== 헬퍼 ====================

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

// ==================== 모임방 CRUD ====================

export async function createGroup(input: {
  name: string
  logoType: string
  logoValue: string
  isPublic?: boolean
  equipment: "sky" | "ladder" | "both"
  isRecruiting?: boolean
  joinCondition?: string
  region?: string
  description?: string
  joinFee?: string
  monthlyFee?: string
  leaderId: string
  leaderName: string
}) {
  const groupId = generateId("group")

  const [group] = await db
    .insert(groups)
    .values({
      id: groupId,
      name: input.name,
      logoType: input.logoType,
      logoValue: input.logoValue,
      isPublic: input.isPublic ?? true,
      equipment: input.equipment,
      isRecruiting: input.isRecruiting ?? true,
      joinCondition: input.joinCondition,
      region: input.region,
      description: input.description,
      joinFee: input.joinFee,
      monthlyFee: input.monthlyFee,
      leaderId: input.leaderId,
      leaderName: input.leaderName,
      memberCount: 1,
    })
    .returning()

  // 방장을 첫 번째 멤버로 추가
  await db.insert(groupMembers).values({
    id: generateId("gm"),
    groupId,
    memberId: input.leaderId,
    nickname: input.leaderName,
    name: input.leaderName,
    role: "leader",
    equipment: input.equipment === "both" ? "스카이&사다리" : input.equipment === "sky" ? "스카이" : "사다리",
    tonnage: "",
  })

  // 기본 매칭 규칙 생성
  await db.insert(groupMatchingRules).values({
    groupId,
  })

  return group
}

export async function updateGroup(
  groupId: string,
  input: Partial<{
    name: string
    logoType: string
    logoValue: string
    isPublic: boolean
    equipment: string
    isRecruiting: boolean
    joinCondition: string
    region: string
    description: string
    joinFee: string
    monthlyFee: string
    rankingCriteria: string
    useAttendance: boolean
    useLocation: boolean
    attendanceTime: string
    bankInfo: Record<string, unknown>
  }>
) {
  const { bankInfo, ...rest } = input
  const setData: Record<string, unknown> = { ...rest, updatedAt: new Date() }
  if (bankInfo !== undefined) setData.bankInfo = bankInfo

  const [updated] = await db
    .update(groups)
    .set(setData)
    .where(eq(groups.id, groupId))
    .returning()
  return updated
}

export async function deleteGroup(groupId: string) {
  await db.delete(groups).where(eq(groups.id, groupId))
}

// ==================== 회원 관리 ====================

export async function addGroupMember(input: {
  groupId: string
  memberId: string
  nickname: string
  name: string
  role?: "leader" | "manager" | "member"
  equipment: string
  tonnage: string
  garage?: string
  phone?: string
}) {
  const [member] = await db
    .insert(groupMembers)
    .values({
      id: generateId("gm"),
      groupId: input.groupId,
      memberId: input.memberId,
      nickname: input.nickname,
      name: input.name,
      role: input.role ?? "member",
      equipment: input.equipment,
      tonnage: input.tonnage,
      garage: input.garage,
      phone: input.phone,
    })
    .returning()

  // memberCount 증가
  const [group] = await db.select().from(groups).where(eq(groups.id, input.groupId))
  if (group) {
    await db
      .update(groups)
      .set({ memberCount: group.memberCount + 1 })
      .where(eq(groups.id, input.groupId))
  }

  return member
}

export async function updateGroupMember(
  groupId: string,
  memberId: string,
  input: Partial<{
    role: string
    nickname: string
    attendanceStatus: string
    isLocationSharing: boolean
  }>
) {
  const [updated] = await db
    .update(groupMembers)
    .set(input)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, memberId)))
    .returning()
  return updated
}

export async function removeGroupMember(groupId: string, memberId: string) {
  await db
    .delete(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, memberId)))

  // memberCount 감소
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId))
  if (group && group.memberCount > 0) {
    await db
      .update(groups)
      .set({ memberCount: group.memberCount - 1 })
      .where(eq(groups.id, groupId))
  }
}

// ==================== 가입 신청 ====================

export async function createJoinRequest(input: {
  groupId: string
  applicantId: string
  applicantName: string
  applicantPhone: string
  equipment: string
  tonnage: string
  vehicles?: Record<string, unknown>[]
  message?: string
}) {
  const { vehicles, ...rest } = input
  const values: Record<string, unknown> = {
    id: generateId("jr"),
    ...rest,
  }
  if (vehicles !== undefined) values.vehicles = vehicles

  const [request] = await db
    .insert(groupJoinRequests)
    .values(values as typeof groupJoinRequests.$inferInsert)
    .returning()

  // 방장에게 알림
  const [group] = await db.select().from(groups).where(eq(groups.id, input.groupId))
  if (group) {
    await addNotification({
      recipientId: group.leaderId,
      type: "group_join_request",
      title: "가입 신청",
      message: `${input.applicantName}님이 ${group.name}에 가입을 신청했습니다.`,
    })
  }

  return request
}

export async function processJoinRequest(
  requestId: string,
  action: "approve" | "reject",
  processedBy: string
) {
  const [request] = await db
    .select()
    .from(groupJoinRequests)
    .where(eq(groupJoinRequests.id, requestId))
  if (!request) throw new Error("가입 신청을 찾을 수 없습니다")

  await db
    .update(groupJoinRequests)
    .set({
      status: action === "approve" ? "approved" : "rejected",
      processedBy,
      processedAt: new Date(),
    })
    .where(eq(groupJoinRequests.id, requestId))

  if (action === "approve") {
    // 회원 추가
    await addGroupMember({
      groupId: request.groupId,
      memberId: request.applicantId,
      nickname: request.applicantName,
      name: request.applicantName,
      equipment: request.equipment,
      tonnage: request.tonnage,
      phone: request.applicantPhone,
    })
  }

  // 신청자에게 알림
  await addNotification({
    recipientId: request.applicantId,
    type: action === "approve" ? "group_join_approved" : "group_join_rejected",
    title: action === "approve" ? "가입 승인" : "가입 거절",
    message: action === "approve"
      ? "모임방 가입이 승인되었습니다."
      : "모임방 가입이 거절되었습니다.",
  })
}

// ==================== 매칭 규칙 ====================

export async function updateMatchingRules(
  groupId: string,
  input: Partial<{
    matchingMethod: string
    matchingPeriod: string
    customPeriodDays: number
    priorityRecoveryDays: number
    matchingTimeNormal: number
    matchingTimeUrgent: number
    designatedDispatch: boolean
    middlePriceAllowed: boolean
    oldPriceAllowed: boolean
    multiVehicleLimit: number
    useCashPoint: boolean
    feeTable: unknown
  }>
) {
  const [updated] = await db
    .update(groupMatchingRules)
    .set(input)
    .where(eq(groupMatchingRules.groupId, groupId))
    .returning()
  return updated
}

// ==================== 공지사항 ====================

export async function createAnnouncement(input: {
  groupId: string
  authorId: string
  authorName: string
  title: string
  content?: string
  isPinned?: boolean
}) {
  const [announcement] = await db
    .insert(groupAnnouncements)
    .values({
      id: generateId("ann"),
      ...input,
    })
    .returning()
  return announcement
}

export async function updateAnnouncement(
  announcementId: string,
  input: Partial<{ title: string; content: string; isPinned: boolean }>
) {
  const [updated] = await db
    .update(groupAnnouncements)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(groupAnnouncements.id, announcementId))
    .returning()
  return updated
}

export async function deleteAnnouncement(announcementId: string) {
  await db.delete(groupAnnouncements).where(eq(groupAnnouncements.id, announcementId))
}

// ==================== 점호 ====================

export async function markAttendance(groupId: string, memberId: string, status: string) {
  const [updated] = await db
    .update(groupMembers)
    .set({ attendanceStatus: status })
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, memberId)))
    .returning()
  return updated
}
