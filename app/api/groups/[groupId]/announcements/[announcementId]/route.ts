import { eq, and } from "drizzle-orm"
import { db } from "@/lib/db"
import { groupAnnouncements, groupMembers } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling, NotFoundError, ForbiddenError } from "@/lib/api/errors"
import { updateAnnouncementSchema } from "@/lib/api/validation"
import { updateAnnouncement, deleteAnnouncement } from "@/lib/services/group-service"

/**
 * PUT /api/groups/[groupId]/announcements/[announcementId]
 * 공지 수정 (작성자 또는 방장)
 */
export const PUT = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId, announcementId } = await context.params

  const [announcement] = await db
    .select()
    .from(groupAnnouncements)
    .where(eq(groupAnnouncements.id, announcementId))
  if (!announcement) throw new NotFoundError("공지사항")

  if (announcement.authorId !== user.id) {
    const [membership] = await db
      .select()
      .from(groupMembers)
      .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
    if (!membership || membership.role !== "leader") {
      throw new ForbiddenError("작성자 또는 방장만 수정할 수 있습니다")
    }
  }

  const body = await req.json()
  const parsed = updateAnnouncementSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const updated = await updateAnnouncement(announcementId, parsed.data)
  return successResponse({ announcement: updated })
})

/**
 * DELETE /api/groups/[groupId]/announcements/[announcementId]
 * 공지 삭제 (작성자 또는 방장)
 */
export const DELETE = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId, announcementId } = await context.params

  const [announcement] = await db
    .select()
    .from(groupAnnouncements)
    .where(eq(groupAnnouncements.id, announcementId))
  if (!announcement) throw new NotFoundError("공지사항")

  if (announcement.authorId !== user.id) {
    const [membership] = await db
      .select()
      .from(groupMembers)
      .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.memberId, user.id)))
    if (!membership || membership.role !== "leader") {
      throw new ForbiddenError("작성자 또는 방장만 삭제할 수 있습니다")
    }
  }

  await deleteAnnouncement(announcementId)
  return successResponse({ message: "공지사항이 삭제되었습니다" })
})
