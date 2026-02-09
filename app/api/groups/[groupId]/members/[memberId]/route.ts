import { eq, and } from "drizzle-orm"
import { db } from "@/lib/db"
import { groupMembers } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, ForbiddenError } from "@/lib/api/errors"
import { updateGroupMemberSchema } from "@/lib/api/validation"
import { updateGroupMember, removeGroupMember } from "@/lib/services/group-service"

/**
 * PUT /api/groups/[groupId]/members/[memberId]
 * 회원 정보 수정 (방장/운영자 또는 본인)
 */
export const PUT = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId, memberId } = await context.params

  // 본인이 아니면 방장/운영자 권한 확인
  if (memberId !== user.id) {
    const [myMembership] = await db
      .select()
      .from(groupMembers)
      .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
    if (!myMembership || (myMembership.role !== "leader" && myMembership.role !== "manager")) {
      throw new ForbiddenError("방장/운영자만 다른 회원 정보를 수정할 수 있습니다")
    }
  }

  const body = await req.json()
  const parsed = updateGroupMemberSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const updated = await updateGroupMember(groupId, memberId, parsed.data)
  return successResponse({ member: updated })
})

/**
 * DELETE /api/groups/[groupId]/members/[memberId]
 * 회원 탈퇴/강퇴 (방장/운영자)
 */
export const DELETE = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId, memberId } = await context.params

  // 본인 탈퇴이거나 방장/운영자만 강퇴 가능
  if (memberId !== user.id) {
    const [myMembership] = await db
      .select()
      .from(groupMembers)
      .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
    if (!myMembership || (myMembership.role !== "leader" && myMembership.role !== "manager")) {
      throw new ForbiddenError("방장/운영자만 회원을 강퇴할 수 있습니다")
    }
  }

  await removeGroupMember(groupId, memberId)
  return successResponse({ message: "회원이 제거되었습니다" })
})
