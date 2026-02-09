import { eq, and } from "drizzle-orm"
import { db } from "@/lib/db"
import { groups, groupMembers, groupMatchingRules } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { updateGroupSchema } from "@/lib/api/validation"
import { updateGroup, deleteGroup } from "@/lib/services/group-service"

/**
 * GET /api/groups/[groupId]
 * 모임방 상세 정보
 */
export const GET = withErrorHandling(async (req, context) => {
  const { groupId } = await context.params

  const [group] = await db.select().from(groups).where(eq(groups.id, groupId))
  if (!group) throw new NotFoundError("모임방")

  const members = await db.select().from(groupMembers).where(eq(groupMembers.groupId, groupId))
  const [rules] = await db.select().from(groupMatchingRules).where(eq(groupMatchingRules.groupId, groupId))

  return successResponse({ group, members, matchingRules: rules ?? null })
})

/**
 * PUT /api/groups/[groupId]
 * 모임방 정보 수정 (방장/운영자)
 */
export const PUT = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId } = await context.params

  // 권한 확인
  const [membership] = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
  if (!membership || (membership.role !== "leader" && membership.role !== "manager")) {
    throw new ForbiddenError("방장 또는 운영자만 수정할 수 있습니다")
  }

  const body = await req.json()
  const parsed = updateGroupSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const updated = await updateGroup(groupId, parsed.data)
  return successResponse({ group: updated })
})

/**
 * DELETE /api/groups/[groupId]
 * 모임방 삭제 (방장만)
 */
export const DELETE = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId } = await context.params

  const [group] = await db.select().from(groups).where(eq(groups.id, groupId))
  if (!group) throw new NotFoundError("모임방")
  if (group.leaderId !== user.id) throw new ForbiddenError("방장만 삭제할 수 있습니다")

  await deleteGroup(groupId)
  return successResponse({ message: "모임방이 삭제되었습니다" })
})
