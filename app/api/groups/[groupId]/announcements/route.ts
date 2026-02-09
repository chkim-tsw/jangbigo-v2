import { eq, and, desc } from "drizzle-orm"
import { db } from "@/lib/db"
import { groupAnnouncements, groupMembers } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, ForbiddenError } from "@/lib/api/errors"
import { createAnnouncementSchema } from "@/lib/api/validation"
import { createAnnouncement } from "@/lib/services/group-service"

/**
 * GET /api/groups/[groupId]/announcements
 * 공지사항 목록
 */
export const GET = withErrorHandling(async (req, context) => {
  await requireAuth(req)
  const { groupId } = await context.params

  const announcements = await db
    .select()
    .from(groupAnnouncements)
    .where(eq(groupAnnouncements.groupId, groupId))
    .orderBy(desc(groupAnnouncements.createdAt))

  return successResponse({ announcements })
})

/**
 * POST /api/groups/[groupId]/announcements
 * 공지 작성 (방장/운영자)
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId } = await context.params

  const [membership] = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
  if (!membership || (membership.role !== "leader" && membership.role !== "manager")) {
    throw new ForbiddenError("방장 또는 운영자만 공지를 작성할 수 있습니다")
  }

  const body = await req.json()
  const parsed = createAnnouncementSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const announcement = await createAnnouncement({
    groupId,
    authorId: user.id,
    authorName: user.name,
    ...parsed.data,
  })

  return successResponse({ announcement }, 201)
})
