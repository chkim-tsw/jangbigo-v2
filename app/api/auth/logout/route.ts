import { successResponse } from "@/lib/api/responses"
import { withErrorHandling } from "@/lib/api/errors"

/**
 * POST /api/auth/logout
 * 로그아웃 (서버 사이드는 stateless JWT이므로 200 반환)
 * 클라이언트에서 토큰 삭제 처리
 */
export const POST = withErrorHandling(async () => {
  return successResponse({ message: "로그아웃 되었습니다" })
})
