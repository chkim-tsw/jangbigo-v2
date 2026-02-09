import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { members, memberBusinessInfo, memberBankAccounts } from "@/lib/db/schema"
import { requireAuth } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"

/**
 * GET /api/auth/me
 * 현재 로그인 사용자 정보 (프로필 + 사업자 + 계좌)
 */
export const GET = withErrorHandling(async (req) => {
  const user = await requireAuth(req)

  // 사업자 정보, 계좌 정보 조회
  const [business] = await db
    .select()
    .from(memberBusinessInfo)
    .where(eq(memberBusinessInfo.memberId, user.id))

  const [bank] = await db
    .select()
    .from(memberBankAccounts)
    .where(eq(memberBankAccounts.memberId, user.id))

  return successResponse({
    user: {
      ...user,
      business: business ?? null,
      bankAccount: bank ?? null,
    },
  })
})
