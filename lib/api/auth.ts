import { SignJWT, jwtVerify } from "jose"
import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { members } from "@/lib/db/schema"
import { AuthError, ForbiddenError } from "./errors"

// ==================== Types ====================

export interface JWTPayload {
  userId: string
  role: string
}

export interface AuthUser {
  id: string
  memberId: string
  name: string
  phone: string
  email: string | null
  provider: string
  role: string
  profileImage: string | null
  isPremiumMember: boolean
}

// ==================== JWT Helpers ====================

function getSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error("JWT_SECRET 환경변수가 설정되지 않았습니다")
  return new TextEncoder().encode(secret)
}

export async function createToken(userId: string, role: string): Promise<string> {
  return new SignJWT({ userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret())
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret())
    return payload as unknown as JWTPayload
  } catch {
    return null
  }
}

// ==================== Request Helpers ====================

function getTokenFromRequest(request: Request): string | null {
  const authorization = request.headers.get("Authorization")
  if (!authorization?.startsWith("Bearer ")) return null
  return authorization.slice(7)
}

export async function getCurrentUser(request: Request): Promise<AuthUser | null> {
  const token = getTokenFromRequest(request)
  if (!token) return null

  const payload = await verifyToken(token)
  if (!payload) return null

  const [user] = await db.select().from(members).where(eq(members.id, payload.userId))
  if (!user || user.status !== "active") return null

  return {
    id: user.id,
    memberId: user.memberId,
    name: user.name,
    phone: user.phone,
    email: user.email,
    provider: user.provider,
    role: user.role,
    profileImage: user.profileImage,
    isPremiumMember: user.isPremiumMember,
  }
}

export async function requireAuth(request: Request): Promise<AuthUser> {
  const user = await getCurrentUser(request)
  if (!user) throw new AuthError()
  return user
}

export async function requireRole(request: Request, allowedRoles: string[]): Promise<AuthUser> {
  const user = await requireAuth(request)
  if (!allowedRoles.includes(user.role)) throw new ForbiddenError()
  return user
}
