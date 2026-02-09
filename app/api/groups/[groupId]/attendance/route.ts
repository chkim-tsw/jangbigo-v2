import { requireAuth } from "@/lib/api/auth"
import { successResponse, validationErrorResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"
import { attendanceSchema } from "@/lib/api/validation"
import { markAttendance } from "@/lib/services/group-service"

/**
 * POST /api/groups/[groupId]/attendance
 * 점호 등록/수정
 * Body: { status: "full_day" | "morning" | "afternoon" }
 */
export const POST = withErrorHandling(async (req, context) => {
  const user = await requireAuth(req)
  const { groupId } = await context.params

  const body = await req.json()
  const parsed = attendanceSchema.safeParse(body)
  if (!parsed.success) return validationErrorResponse(parsed.error)

  const result = await markAttendance(groupId, user.id, parsed.data.status)
  return successResponse({ attendance: result })
})
