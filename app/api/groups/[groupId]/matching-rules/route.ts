import { eq, and } from "drizzle-orm"
import { db } from "@/lib/db"
import { groupMatchingRules, groupMembers } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { updateMatchingRulesSchema } from "@/lib/api/validation"
import { updateMatchingRules } from "@/lib/services/group-service"

/**
 * GET /api/groups/[groupId]/matching-rules
 * 매칭 규칙 조회
 */
export const GET = withErrorHandling(async (req, context) => {
  await requireAuth(req)
  const { groupId } = await context.params

  const [rules] = await db
    .select()
    .from(groupMatchingRules)
    .where(eq(groupMatchingRules.groupId, groupId))
  if (!rules) throw new NotFoundError("매칭 규칙")

  return successResponse({ matchingRules: rules })
})

/**
 * PUT /api/groups/[groupId]/matching-rules
 * 매칭 규칙 수정 (방장/운영자)
 */
export const PUT = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId } = await context.params

  const [membership] = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
  if (!membership || (membership.role !== "leader" && membership.role !== "manager")) {
    throw new ForbiddenError("방장 또는 운영자만 수정할 수 있습니다")
  }

  const body = await req.json()
  const parsed = updateMatchingRulesSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const updated = await updateMatchingRules(groupId, parsed.data)
  return successResponse({ matchingRules: updated })
})
