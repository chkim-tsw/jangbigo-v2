import { eq, and } from "drizzle-orm"
import { db } from "@/lib/db"
import { groupMembers, groupVehicles } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, ForbiddenError } from "@/lib/api/errors"
import { addGroupMemberSchema } from "@/lib/api/validation"
import { addGroupMember } from "@/lib/services/group-service"

/**
 * GET /api/groups/[groupId]/members
 * 모임방 회원 목록 (차량 포함)
 */
export const GET = withErrorHandling(async (req, context) => {
  await requireAuth(req)
  const { groupId } = await context.params

  const members = await db.select().from(groupMembers).where(eq(groupMembers.groupId, groupId))

  // 각 회원의 차량 정보 조회
  const membersWithVehicles = await Promise.all(
    members.map(async (m) => {
      const vehicles = await db.select().from(groupVehicles).where(eq(groupVehicles.groupMemberId, m.id))
      return { ...m, vehicles }
    })
  )

  return successResponse({ members: membersWithVehicles })
})

/**
 * POST /api/groups/[groupId]/members
 * 회원 직접 추가 (방장/운영자)
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId } = await context.params

  const [membership] = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
  if (!membership || (membership.role !== "leader" && membership.role !== "manager")) {
    throw new ForbiddenError("방장 또는 운영자만 회원을 추가할 수 있습니다")
  }

  const body = await req.json()
  const parsed = addGroupMemberSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const member = await addGroupMember({ groupId, ...parsed.data })
  return successResponse({ member }, 201)
})
