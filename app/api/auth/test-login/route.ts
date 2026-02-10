import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { members } from "@/lib/db/schema"
import { createToken } from "@/lib/api/auth"
import { successResponse, errorResponse } from "@/lib/api/responses"

/**
 * POST /api/auth/test-login
 * 개발 환경 전용 즉시 로그인
 * Body: { provider: "kakao" | "naver" }
 *
 * - 테스트 계정이 DB에 없으면 자동 생성
 * - 카카오: test-kakao-user / 네이버: test-naver-user
 */

const TEST_ACCOUNTS = {
  kakao: {
    id: "test-kakao-user",
    memberId: "KAKAO_TEST_001",
    kakaoId: "test_kakao_000001",
    naverId: null,
    name: "카카오테스터",
    phone: "010-0000-0001",
    email: "kakao-test@test.dev",
    provider: "kakao" as const,
    profileImage: null,
    role: "user" as const,
  },
  naver: {
    id: "test-naver-user",
    memberId: "NAVER_TEST_001",
    kakaoId: null,
    naverId: "test_naver_000001",
    name: "네이버테스터",
    phone: "010-0000-0002",
    email: "naver-test@test.dev",
    provider: "naver" as const,
    profileImage: null,
    role: "user" as const,
  },
} as const

export async function POST(req: Request) {
  // 프로덕션 환경에서는 사용 불가
  if (process.env.NODE_ENV === "production") {
    return errorResponse("테스트 로그인은 개발 환경에서만 사용할 수 있습니다", 403)
  }

  const body = await req.json()
  const provider = body.provider as "kakao" | "naver"

  if (provider !== "kakao" && provider !== "naver") {
    return errorResponse("provider는 kakao 또는 naver여야 합니다", 400)
  }

  const testAccount = TEST_ACCOUNTS[provider]

  // 기존 테스트 계정 조회
  let [existingUser] = await db
    .select()
    .from(members)
    .where(eq(members.id, testAccount.id))

  if (!existingUser) {
    // 테스트 계정 생성
    const [created] = await db
      .insert(members)
      .values({
        id: testAccount.id,
        memberId: testAccount.memberId,
        kakaoId: testAccount.kakaoId,
        naverId: testAccount.naverId,
        name: testAccount.name,
        phone: testAccount.phone,
        email: testAccount.email,
        provider: testAccount.provider,
        profileImage: testAccount.profileImage,
        role: testAccount.role,
        status: "active",
        isPremiumMember: false,
      })
      .returning()

    existingUser = created
  } else {
    // 마지막 로그인 시간 업데이트
    await db
      .update(members)
      .set({ lastLoginAt: new Date() })
      .where(eq(members.id, testAccount.id))
  }

  const token = await createToken(existingUser.id, existingUser.role)

  return successResponse({
    status: "logged_in",
    token,
    user: {
      id: existingUser.id,
      name: existingUser.name,
      role: existingUser.role,
      profileImage: existingUser.profileImage,
    },
  })
}
