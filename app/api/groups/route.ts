import { eq, and, desc } from "drizzle-orm"
import { db } from "@/lib/db"
import { groups } from "@/lib/db/schema"
import { requireAuth, getCurrentUser } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"
import { createGroupSchema } from "@/lib/api/validation"
import { createGroup } from "@/lib/services/group-service"

/**
 * GET /api/groups
 * 공개 모임방 목록 (recruiting 필터 지원)
 */
export const GET = withErrorHandling(async (req) => {
  const { searchParams } = new URL(req.url)
  const recruiting = searchParams.get("recruiting")

  const conditions = [eq(groups.isPublic, true)]
  if (recruiting === "true") conditions.push(eq(groups.isRecruiting, true))

  const results = await db
    .select()
    .from(groups)
    .where(and(...conditions))
    .orderBy(desc(groups.createdAt))

  return successResponse({ groups: results })
})

/**
 * POST /api/groups
 * 모임방 개설
 */
export const POST = withErrorHandling(async (req) => {
  const user = await requireAuth(req)
  const body = await req.json()

  const parsed = createGroupSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const group = await createGroup({
    ...parsed.data,
    leaderId: user.id,
    leaderName: user.name,
  })

  return successResponse({ group }, 201)
})
