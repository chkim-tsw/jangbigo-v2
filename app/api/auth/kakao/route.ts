import { eq, or } from "drizzle-orm"
import { db } from "@/lib/db"
import { members, memberSnsAccounts } from "@/lib/db/schema"
import { createToken } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling, ValidationError } from "@/lib/api/errors"
import { oauthLoginSchema } from "@/lib/api/validation"

/**
 * POST /api/auth/kakao
 * 카카오 OAuth 로그인
 * Body: { code, redirectUri }
 * 1. code로 카카오 access_token 발급
 * 2. access_token으로 프로필 조회
 * 3. kakaoId로 회원 조회 → 없으면 신규 생성
 * 4. JWT 발급
 */
export const POST = withErrorHandling(async (req) => {
  const body = await req.json()
  const parsed = oauthLoginSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError("code와 redirectUri가 필요합니다")

  const { code, redirectUri } = parsed.data

  // 1. 카카오 access_token 발급
  const tokenRes = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: process.env.KAKAO_CLIENT_ID!,
      client_secret: process.env.KAKAO_CLIENT_SECRET || "",
      redirect_uri: redirectUri,
      code,
    }),
  })

  if (!tokenRes.ok) throw new ValidationError("카카오 인증에 실패했습니다")
  const tokenData = await tokenRes.json()
  const accessToken = tokenData.access_token

  // 2. 카카오 프로필 조회
  const profileRes = await fetch("https://kapi.kakao.com/v2/user/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (!profileRes.ok) throw new ValidationError("카카오 프로필 조회에 실패했습니다")
  const profile = await profileRes.json()

  const kakaoId = String(profile.id)
  const kakaoName = profile.kakao_account?.profile?.nickname || "사용자"
  const kakaoEmail = profile.kakao_account?.email || null
  const kakaoProfileImage = profile.kakao_account?.profile?.profile_image_url || null

  // 3. 기존 회원 조회 (kakaoId 또는 snsAccounts)
  let [existingUser] = await db.select().from(members).where(eq(members.kakaoId, kakaoId))

  if (!existingUser) {
    // SNS accounts 테이블에서 조회
    const [snsAccount] = await db
      .select()
      .from(memberSnsAccounts)
      .where(eq(memberSnsAccounts.snsId, kakaoId))

    if (snsAccount) {
      const [linked] = await db.select().from(members).where(eq(members.id, snsAccount.memberId))
      existingUser = linked
    }
  }

  if (existingUser) {
    // 기존 회원 로그인
    await db
      .update(members)
      .set({ lastLoginAt: new Date() })
      .where(eq(members.id, existingUser.id))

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

  // 4. 신규 회원 → 전화번호 인증 필요
  return successResponse({
    status: "need_phone_verify",
    pendingSnsAuth: {
      provider: "kakao",
      snsId: kakaoId,
      name: kakaoName,
      email: kakaoEmail,
      profileImage: kakaoProfileImage,
    },
  })
})
