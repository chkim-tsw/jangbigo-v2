import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { groups, groupMembers } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"

/**
 * GET /api/groups/my
 * 내가 가입한 모임방 목록
 */
export const GET = withErrorHandling(async (req) => {
  const user = await requireAuth(req)

  const memberships = await db
    .select()
    .from(groupMembers)
    .where(eq(groupMembers.memberId, user.id))

  const groupIds = memberships.map((m) => m.groupId)
  if (groupIds.length === 0) return successResponse({ groups: [] })

  const myGroups = []
  for (const gId of groupIds) {
    const [group] = await db.select().from(groups).where(eq(groups.id, gId))
    const membership = memberships.find((m) => m.groupId === gId)
    if (group) myGroups.push({ ...group, myRole: membership?.role })
  }

  return successResponse({ groups: myGroups })
})
