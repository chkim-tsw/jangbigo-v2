import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { members, memberSnsAccounts } from "@/lib/db/schema"
import { createToken } from "@/lib/api/auth"
import { successResponse } from "@/lib/api/responses"
import { withErrorHandling, ValidationError } from "@/lib/api/errors"
import { oauthLoginSchema } from "@/lib/api/validation"

/**
 * POST /api/auth/naver
 * 네이버 OAuth 로그인
 */
export const POST = withErrorHandling(async (req) => {
  const body = await req.json()
  const parsed = oauthLoginSchema.safeParse(body)
  if (!parsed.success) throw new ValidationError("code와 redirectUri가 필요합니다")

  const { code, redirectUri } = parsed.data

  // 1. 네이버 access_token 발급
  const tokenRes = await fetch("https://nid.naver.com/oauth2.0/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: process.env.NAVER_CLIENT_ID!,
      client_secret: process.env.NAVER_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      code,
    }),
  })

  if (!tokenRes.ok) throw new ValidationError("네이버 인증에 실패했습니다")
  const tokenData = await tokenRes.json()
  const accessToken = tokenData.access_token

  // 2. 네이버 프로필 조회
  const profileRes = await fetch("https://openapi.naver.com/v1/nid/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (!profileRes.ok) throw new ValidationError("네이버 프로필 조회에 실패했습니다")
  const profileData = await profileRes.json()
  const profile = profileData.response

  const naverId = String(profile.id)
  const naverName = profile.name || profile.nickname || "사용자"
  const naverEmail = profile.email || null
  const naverProfileImage = profile.profile_image || null
  const naverPhone = profile.mobile?.replace(/-/g, "") || null

  // 3. 기존 회원 조회
  let [existingUser] = await db.select().from(members).where(eq(members.naverId, naverId))

  if (!existingUser) {
    const [snsAccount] = await db
      .select()
      .from(memberSnsAccounts)
      .where(eq(memberSnsAccounts.snsId, naverId))

    if (snsAccount) {
      const [linked] = await db.select().from(members).where(eq(members.id, snsAccount.memberId))
      existingUser = linked
    }
  }

  if (existingUser) {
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
      provider: "naver",
      snsId: naverId,
      name: naverName,
      email: naverEmail,
      profileImage: naverProfileImage,
      phone: naverPhone,
    },
  })
})
