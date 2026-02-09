"use client"

import { create } from "zustand"
import { apiPost, apiGet, setToken, clearToken, getToken } from "@/lib/api/client"

// ==================== Types ====================

export interface User {
  id: string
  memberId: string
  name: string
  phone: string
  email: string | null
  provider: string
  profileImage: string | null
  role: "user" | "subadmin" | "admin"
  isPremiumMember: boolean
}

export interface PendingSnsAuth {
  provider: "kakao" | "naver"
  snsId: string
  name: string
  email: string | null
  profileImage: string | null
}

// ==================== API Response Types ====================

interface AuthLoginResponse {
  status: "logged_in" | "need_phone_verify"
  token?: string
  user?: { id: string; name: string; role: string; profileImage: string | null }
  pendingSnsAuth?: PendingSnsAuth
}

interface AuthMeResponse {
  user: User & {
    business: unknown
    bankAccount: unknown
  }
}

// ==================== Store ====================

interface AuthState {
  user: User | null
  isLoggedIn: boolean
  isLoading: boolean
  pendingSnsAuth: PendingSnsAuth | null
  needsPhoneVerification: boolean

  loginWithSns: (provider: "kakao" | "naver", code: string, redirectUri: string) => Promise<"logged_in" | "need_phone_verify">
  completePhoneVerification: (phone: string, name?: string) => Promise<"linked" | "created">
  cancelPhoneVerification: () => void
  logout: () => Promise<void>
  setUser: (user: User | null) => void
  initializeFromToken: () => Promise<void>
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  isLoggedIn: false,
  isLoading: false,
  pendingSnsAuth: null,
  needsPhoneVerification: false,

  loginWithSns: async (provider, code, redirectUri) => {
    set({ isLoading: true })

    try {
      const endpoint = provider === "kakao" ? "/api/auth/kakao" : "/api/auth/naver"
      const data = await apiPost<AuthLoginResponse>(endpoint, { code, redirectUri })

      if (data.status === "logged_in" && data.token && data.user) {
        setToken(data.token)

        // GET /api/auth/me for full user profile
        const meData = await apiGet<AuthMeResponse>("/api/auth/me")
        set({
          user: meData.user,
          isLoggedIn: true,
          isLoading: false,
          pendingSnsAuth: null,
          needsPhoneVerification: false,
        })
        return "logged_in"
      }

      // Need phone verification
      set({
        isLoading: false,
        needsPhoneVerification: true,
        pendingSnsAuth: data.pendingSnsAuth ?? null,
      })
      return "need_phone_verify"
    } catch {
      set({ isLoading: false })
      throw new Error("로그인에 실패했습니다")
    }
  },

  completePhoneVerification: async (phone, name) => {
    const { pendingSnsAuth } = get()
    if (!pendingSnsAuth) throw new Error("인증 정보가 없습니다")

    set({ isLoading: true })

    try {
      const endpoint = pendingSnsAuth.provider === "kakao" ? "/api/auth/kakao" : "/api/auth/naver"
      const data = await apiPost<AuthLoginResponse>(endpoint, {
        phone,
        name,
        pendingSnsAuth,
      })

      if (data.token && data.user) {
        setToken(data.token)
        const meData = await apiGet<AuthMeResponse>("/api/auth/me")
        set({
          user: meData.user,
          isLoggedIn: true,
          isLoading: false,
          pendingSnsAuth: null,
          needsPhoneVerification: false,
        })
      }

      return "linked"
    } catch {
      set({ isLoading: false })
      throw new Error("전화번호 인증에 실패했습니다")
    }
  },

  cancelPhoneVerification: () => {
    set({ pendingSnsAuth: null, needsPhoneVerification: false, isLoading: false })
  },

  logout: async () => {
    try {
      await apiPost("/api/auth/logout")
    } catch {
      // logout API failure is non-critical
    }
    clearToken()
    set({ user: null, isLoggedIn: false, pendingSnsAuth: null, needsPhoneVerification: false })
  },

  setUser: (user) => {
    set({ user, isLoggedIn: !!user })
  },

  initializeFromToken: async () => {
    const token = getToken()
    if (!token) return

    set({ isLoading: true })
    try {
      const data = await apiGet<AuthMeResponse>("/api/auth/me")
      set({ user: data.user, isLoggedIn: true, isLoading: false })
    } catch {
      // Token expired or invalid
      clearToken()
      set({ user: null, isLoggedIn: false, isLoading: false })
    }
  },
}))

// ==================== OAuth URL Helpers ====================

export const getKakaoAuthUrl = () => {
  const clientId = process.env.NEXT_PUBLIC_KAKAO_CLIENT_ID || ""
  const redirectUri = typeof window !== "undefined" ? `${window.location.origin}/auth/kakao/callback` : ""
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "profile_nickname,profile_image,account_email",
  })
  return `https://kauth.kakao.com/oauth/authorize?${params.toString()}`
}

export const getNaverAuthUrl = () => {
  const clientId = process.env.NEXT_PUBLIC_NAVER_CLIENT_ID || ""
  const redirectUri = typeof window !== "undefined" ? `${window.location.origin}/auth/naver/callback` : ""
  const state = Math.random().toString(36).substring(7)
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    state,
  })
  return `https://nid.naver.com/oauth2.0/authorize?${params.toString()}`
}
