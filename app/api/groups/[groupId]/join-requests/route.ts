import { eq, and } from "drizzle-orm"
import { db } from "@/lib/db"
import { groupJoinRequests, groupMembers } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, ForbiddenError } from "@/lib/api/errors"
import { joinRequestSchema } from "@/lib/api/validation"
import { createJoinRequest } from "@/lib/services/group-service"

/**
 * GET /api/groups/[groupId]/join-requests
 * 가입 대기 목록 (방장/운영자)
 */
export const GET = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId } = await context.params

  const [membership] = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
  if (!membership || (membership.role !== "leader" && membership.role !== "manager")) {
    throw new ForbiddenError("방장 또는 운영자만 조회할 수 있습니다")
  }

  const requests = await db
    .select()
    .from(groupJoinRequests)
    .where(eq(groupJoinRequests.groupId, groupId))

  return successResponse({ joinRequests: requests })
})

/**
 * POST /api/groups/[groupId]/join-requests
 * 가입 신청
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId } = await context.params

  const body = await req.json()
  const parsed = joinRequestSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const request = await createJoinRequest({
    groupId,
    applicantId: user.id,
    ...parsed.data,
  })

  return successResponse({ joinRequest: request }, 201)
})
