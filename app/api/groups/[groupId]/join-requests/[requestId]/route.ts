import { eq, and } from "drizzle-orm"
import { db } from "@/lib/db"
import { groupMembers } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, ForbiddenError } from "@/lib/api/errors"
import { processJoinRequestSchema } from "@/lib/api/validation"
import { processJoinRequest } from "@/lib/services/group-service"

/**
 * PUT /api/groups/[groupId]/join-requests/[requestId]
 * 가입 신청 승인/거절 (방장/운영자)
 * Body: { action: "approve" | "reject" }
 */
export const PUT = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId, requestId } = await context.params

  const [membership] = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
  if (!membership || (membership.role !== "leader" && membership.role !== "manager")) {
    throw new ForbiddenError("방장 또는 운영자만 처리할 수 있습니다")
  }

  const body = await req.json()
  const parsed = processJoinRequestSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  await processJoinRequest(requestId, parsed.data.action, user.id)
  return successResponse({ message: parsed.data.action === "approve" ? "승인되었습니다" : "거절되었습니다" })
})
