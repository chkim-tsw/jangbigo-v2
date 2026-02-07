"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import { useMemberStore, type Member } from "./member-store"

export interface User {
  id: string              // 내부 시스템 ID
  memberId: string        // 장비고 고유 회원 ID
  kakaoId?: string
  naverId?: string
  name: string
  phone: string
  email?: string
  provider: "kakao" | "naver"
  profileImage?: string
  createdAt: string
  role: "user" | "subadmin" | "admin"  // subadmin = 서브관리자
  
  // 정회원 정보
  isPremiumMember: boolean
  premiumEndDate: string | null
}

// SNS OAuth 후 전화번호 인증 대기 상태
export interface PendingSnsAuth {
  provider: "kakao" | "naver"
  snsId: string           // SNS 고유 ID (카카오: kakao_xxx, 네이버: naver_xxx)
  snsName: string         // SNS 프로필 이름
  snsEmail?: string       // SNS 프로필 이메일
  snsProfileImage?: string // SNS 프로필 이미지
}

interface AuthState {
  user: User | null
  isLoggedIn: boolean
  isLoading: boolean
  
  // SNS 인증 후 전화번호 인증 대기 상태
  pendingSnsAuth: PendingSnsAuth | null
  needsPhoneVerification: boolean
  
  // Actions
  // 1단계: SNS 로그인 (OAuth) -> SNS ID로 기존 회원 조회
  //   - 기존 SNS ID와 매칭되는 회원이 있으면 바로 로그인
  //   - 없으면 전화번호 인증 필요 (needsPhoneVerification = true)
  loginWithSns: (provider: "kakao" | "naver") => Promise<"logged_in" | "need_phone_verify">
  
  // 2단계: 전화번호 인증 완료 후 호출
  //   - 해당 전화번호로 기존 회원이 있으면 -> SNS 계정 연결 후 로그인
  //   - 없으면 -> 신규 회원 생성 후 로그인
  completePhoneVerification: (phone: string, name?: string) => "linked" | "created"
  
  // 전화번호 인증 취소
  cancelPhoneVerification: () => void
  
  // 기존 호환용 (레거시)
  login: (provider: "kakao" | "naver") => Promise<void>
  loginWithKakaoId: (kakaoId: string) => Promise<User | null>
  loginAsMember: (memberId: string) => void
  logout: () => void
  setUser: (user: User | null) => void
  updatePremiumStatus: (isPremium: boolean, endDate: string | null) => void
  syncWithMemberStore: () => void
}

// Member를 User로 변환하는 헬퍼 함수
const memberToUser = (member: Member): User => ({
  id: member.id,
  memberId: member.memberId, // 장비고 고유 회원 ID
  kakaoId: member.kakaoId,
  naverId: member.naverId,
  name: member.name,
  phone: member.phone,
  email: member.email,
  provider: member.provider,
  profileImage: member.profileImage,
  createdAt: member.createdAt,
  role: member.role,
  isPremiumMember: member.isPremiumMember,
  premiumEndDate: member.premiumEndDate,
})

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isLoggedIn: false,
      isLoading: false,
      pendingSnsAuth: null,
      needsPhoneVerification: false,

      // === 새 로그인 플로우 ===
      
      loginWithSns: async (provider: "kakao" | "naver") => {
        set({ isLoading: true })
        
        // SNS OAuth 시뮬레이션 (실제 구현시 OAuth 토큰으로 SNS 프로필 조회)
        await new Promise((resolve) => setTimeout(resolve, 800))
        
        // SNS OAuth 결과 시뮬레이션
        // 실제 구현: OAuth 토큰으로 SNS 프로필 조회하여 snsId 획득
        // 데모: 매 로그인 시도마다 고유한 SNS ID를 생성하여 "처음 로그인하는 사용자" 시뮬레이션
        // (이미 한번 연결된 SNS는 snsAccounts에 저장되어 있으므로 다음 로그인 시 바로 매칭됨)
        const snsId = provider === "kakao" 
          ? `kakao_${Math.floor(Math.random() * 9000000000) + 1000000000}`
          : `naver_${Math.floor(Math.random() * 9000000000) + 1000000000}`
        const snsName = provider === "kakao" ? "카카오사용자" : "네이버사용자"
        const snsEmail = provider === "kakao" ? "user@kakao.com" : "user@naver.com"
        
        const memberStore = useMemberStore.getState()
        
        // 1) 해당 SNS ID로 이미 연결된 회원이 있는지 확인
        const existingBySns = memberStore.getMemberBySnsId(provider, snsId) 
          || (provider === "kakao" ? memberStore.getMemberByKakaoId(snsId) : memberStore.getMemberByNaverId(snsId))
        
        if (existingBySns) {
          // 이미 연결된 회원 -> 바로 로그인
          const user = memberToUser(existingBySns)
          user.provider = provider
          memberStore.updateMember(existingBySns.id, { lastLoginAt: new Date().toISOString() })
          set({ user, isLoggedIn: true, isLoading: false, pendingSnsAuth: null, needsPhoneVerification: false })
          return "logged_in"
        }
        
        // 2) 연결된 회원 없음 -> 전화번호 인증 필요
        set({
          isLoading: false,
          needsPhoneVerification: true,
          pendingSnsAuth: {
            provider,
            snsId,
            snsName,
            snsEmail,
            snsProfileImage: undefined,
          }
        })
        return "need_phone_verify"
      },
      
      completePhoneVerification: (phone: string, name?: string) => {
        const { pendingSnsAuth } = get()
        if (!pendingSnsAuth) return "created"
        
        const memberStore = useMemberStore.getState()
        
        // 전화번호로 기존 회원 조회
        const existingByPhone = memberStore.getMemberByPhone(phone)
        
        if (existingByPhone) {
          // 기존 회원에 SNS 계정 연결
          memberStore.addSnsAccount(
            existingByPhone.id, 
            pendingSnsAuth.provider, 
            pendingSnsAuth.snsId,
            pendingSnsAuth.snsName,
            pendingSnsAuth.snsEmail
          )
          memberStore.updateMember(existingByPhone.id, { lastLoginAt: new Date().toISOString() })
          
          // 업데이트된 회원 정보로 로그인 (현재 로그인에 사용한 SNS provider 반영)
          const updatedMember = memberStore.getMemberById(existingByPhone.id)!
          const user = memberToUser(updatedMember)
          user.provider = pendingSnsAuth.provider // 현재 로그인에 사용한 SNS
          
          set({ user, isLoggedIn: true, pendingSnsAuth: null, needsPhoneVerification: false })
          return "linked"
        } else {
          // 신규 회원 생성
          const newMember = memberStore.createMemberFromSns({
            provider: pendingSnsAuth.provider,
            snsId: pendingSnsAuth.snsId,
            name: name || pendingSnsAuth.snsName || "사용자",
            phone,
            email: pendingSnsAuth.snsEmail,
            profileImage: pendingSnsAuth.snsProfileImage,
          })
          
          const user = memberToUser(newMember)
          set({ user, isLoggedIn: true, pendingSnsAuth: null, needsPhoneVerification: false })
          return "created"
        }
      },
      
      cancelPhoneVerification: () => {
        set({ pendingSnsAuth: null, needsPhoneVerification: false, isLoading: false })
      },

      // === 레거시 로그인 (기존 호환) ===
      
      login: async (provider: "kakao" | "naver") => {
        set({ isLoading: true })
        
        // SNS 로그인 시뮬레이션 (실제 구현시 OAuth 연동 필요)
        // 실제 구현 시 카카오/네이버 OAuth 인증 후 서버에서 회원 정보 조회
        await new Promise((resolve) => setTimeout(resolve, 1000))
        
        // member-store에서 기본 사용자(김철형) 정보 가져오기
        const memberStore = useMemberStore.getState()
        const defaultMember = memberStore.getMemberById("user-001")
        
        if (defaultMember) {
          const user = memberToUser(defaultMember)
          user.provider = provider
          
          // member-store 로그인 상태 동기화 (provider는 최초 가입 SNS이므로 변경하지 않음)
          memberStore.updateMember(defaultMember.id, { 
            lastLoginAt: new Date().toISOString()
          })
          
          set({ 
            user, 
            isLoggedIn: true, 
            isLoading: false 
          })
        } else {
          set({ isLoading: false })
        }
      },
      
      // 카카오 ID로 로그인 (실제 OAuth 연동 시 사용)
      loginWithKakaoId: async (kakaoId: string) => {
        set({ isLoading: true })
        
        const memberStore = useMemberStore.getState()
        const member = memberStore.getMemberByKakaoId(kakaoId)
        
        if (member) {
          const user = memberToUser(member)
          
          memberStore.updateMember(member.id, { 
            lastLoginAt: new Date().toISOString() 
          })
          
          set({ 
            user, 
            isLoggedIn: true, 
            isLoading: false 
          })
          return user
        }
        
        set({ isLoading: false })
        return null
      },
      
      // 특정 회원으로 로그인 (테스트/관리자용)
      loginAsMember: (memberId: string) => {
        const memberStore = useMemberStore.getState()
        const member = memberStore.getMemberById(memberId)
        
        if (member) {
          const user = memberToUser(member)
          
          memberStore.updateMember(member.id, { 
            lastLoginAt: new Date().toISOString() 
          })
          
          set({ 
            user, 
            isLoggedIn: true 
          })
        }
      },

      logout: () => {
        set({ 
          user: null, 
          isLoggedIn: false 
        })
      },

      setUser: (user: User | null) => {
        set({ 
          user, 
          isLoggedIn: !!user 
        })
      },
      
      updatePremiumStatus: (isPremium: boolean, endDate: string | null) => {
        const currentUser = get().user
        if (currentUser) {
          // auth-store 업데이트
          set({
            user: {
              ...currentUser,
              isPremiumMember: isPremium,
              premiumEndDate: endDate,
            }
          })
          
          // member-store도 동기화
          const memberStore = useMemberStore.getState()
          memberStore.setPremiumStatus(currentUser.id, {
            isPremium,
            endDate: endDate || undefined,
            plan: isPremium ? "admin" : undefined,
          })
        }
      },
      
      // member-store와 동기화 (현재 로그인 SNS provider 유지)
      syncWithMemberStore: () => {
      const currentUser = get().user
      if (currentUser) {
      const memberStore = useMemberStore.getState()
      const member = memberStore.getMemberById(currentUser.id)
      
      if (member) {
      const updatedUser = memberToUser(member)
      updatedUser.provider = currentUser.provider // 현재 로그인에 사용한 SNS 유지
      set({
      user: updatedUser
      })
      }
        }
      },
    }),
  {
    name: "auth-store",
    version: 3,
    migrate: (persistedState: unknown, version: number) => {
      const state = persistedState as Record<string, unknown>
      if (version < 3) {
        // v3: 로그인 사용자를 김철형으로 재설정 (member-store와 동기화 필요)
        // 기존 캐시된 사용자 정보 초기화하여 다음 로그인 시 member-store에서 최신 정보 가져옴
        state.user = null
        state.isLoggedIn = false
        if (state.user) {
          const user = state.user as Record<string, unknown>
          if (!user.role) {
            user.role = "user"
          }
        }
      }
      return state
    },
  }
  )
)

// 카카오 OAuth 연동을 위한 타입 및 상수
export const KAKAO_AUTH_CONFIG = {
  clientId: "YOUR_KAKAO_CLIENT_ID", // 실제 배포 시 환경변수로 관리
  redirectUri: typeof window !== "undefined" ? `${window.location.origin}/auth/kakao/callback` : "",
  scope: "profile_nickname,profile_image,account_email,phone_number",
}

// OAuth 인증 URL 생성
export const getKakaoAuthUrl = () => {
  const params = new URLSearchParams({
    client_id: KAKAO_AUTH_CONFIG.clientId,
    redirect_uri: KAKAO_AUTH_CONFIG.redirectUri,
    response_type: "code",
    scope: KAKAO_AUTH_CONFIG.scope,
  })
  return `https://kauth.kakao.com/oauth/authorize?${params.toString()}`
}

// 네이버 OAuth 설정
export const NAVER_AUTH_CONFIG = {
  clientId: "YOUR_NAVER_CLIENT_ID",
  redirectUri: typeof window !== "undefined" ? `${window.location.origin}/auth/naver/callback` : "",
  state: Math.random().toString(36).substring(7),
}

export const getNaverAuthUrl = () => {
  const params = new URLSearchParams({
    client_id: NAVER_AUTH_CONFIG.clientId,
    redirect_uri: NAVER_AUTH_CONFIG.redirectUri,
    response_type: "code",
    state: NAVER_AUTH_CONFIG.state,
  })
  return `https://nid.naver.com/oauth2.0/authorize?${params.toString()}`
}
