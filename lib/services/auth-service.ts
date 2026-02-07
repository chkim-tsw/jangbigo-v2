/**
 * AuthService - 인증 서비스 모듈
 * 
 * 담당 기능:
 * - SNS 로그인 (카카오, 네이버)
 * - 로그아웃
 * - 세션 관리
 * - 토큰 관리
 * 
 * 백엔드 연동 시:
 * - AuthApi 클래스의 메서드를 실제 API 호출로 교체
 * - 토큰 저장소를 httpOnly 쿠키로 변경
 */

import type { 
  User, 
  AuthProvider, 
  AuthToken, 
  AuthSession,
  LoginRequest,
  LoginResponse,
  LogoutRequest,
  RegisterRequest
} from "@/lib/types/user"

// ==================== 설정 ====================

const AUTH_CONFIG = {
  // 토큰 만료 시간 (밀리초)
  ACCESS_TOKEN_EXPIRY: 1000 * 60 * 60,       // 1시간
  REFRESH_TOKEN_EXPIRY: 1000 * 60 * 60 * 24 * 7, // 7일
  
  // API 엔드포인트 (백엔드 연동 시 변경)
  API_BASE_URL: "/api/auth",
  
  // OAuth 리다이렉트 URI
  REDIRECT_URI: typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : "",
  
  // OAuth 클라이언트 ID (환경변수에서 로드)
  KAKAO_CLIENT_ID: process.env.NEXT_PUBLIC_KAKAO_CLIENT_ID || "",
  NAVER_CLIENT_ID: process.env.NEXT_PUBLIC_NAVER_CLIENT_ID || "",
}

// ==================== Mock 데이터 (개발용) ====================

const MOCK_USERS: Record<string, User> = {
  kakao: {
    id: "kakao_12345",
    name: "박기성",
    phone: "010-8672-0344",
    email: "parkgs@kakao.com",
    provider: "kakao",
    profileImage: "",
    createdAt: new Date().toISOString(),
  },
  naver: {
    id: "naver_67890",
    name: "박기성",
    phone: "010-8672-0344",
    email: "parkgs@naver.com",
    provider: "naver",
    profileImage: "",
    createdAt: new Date().toISOString(),
  },
}

// ==================== API 클래스 ====================

/**
 * 인증 API 호출 클래스
 * 백엔드 연동 시 이 클래스의 메서드만 수정하면 됨
 */
class AuthApi {
  /**
   * SNS 로그인
   * @param request 로그인 요청 정보
   * @returns 로그인 응답 (사용자 정보 + 세션)
   */
  static async login(request: LoginRequest): Promise<LoginResponse> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    // return await fetch(`${AUTH_CONFIG.API_BASE_URL}/login`, {
    //   method: "POST",
    //   headers: { "Content-Type": "application/json" },
    //   body: JSON.stringify(request),
    // }).then(res => res.json())
    
    // Mock 구현: SNS 로그인 시뮬레이션
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    const user = MOCK_USERS[request.provider]
    if (!user) {
      return { success: false, error: "지원하지 않는 로그인 방식입니다." }
    }
    
    const token: AuthToken = {
      accessToken: `mock_access_${Date.now()}`,
      refreshToken: `mock_refresh_${Date.now()}`,
      expiresAt: Date.now() + AUTH_CONFIG.ACCESS_TOKEN_EXPIRY,
    }
    
    const session: AuthSession = {
      user,
      token,
      issuedAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    }
    
    return { success: true, user, session }
  }
  
  /**
   * 로그아웃
   */
  static async logout(request: LogoutRequest): Promise<{ success: boolean }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 300))
    return { success: true }
  }
  
  /**
   * 토큰 갱신
   */
  static async refreshToken(refreshToken: string): Promise<AuthToken | null> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 300))
    
    return {
      accessToken: `mock_access_${Date.now()}`,
      refreshToken: `mock_refresh_${Date.now()}`,
      expiresAt: Date.now() + AUTH_CONFIG.ACCESS_TOKEN_EXPIRY,
    }
  }
  
  /**
   * 세션 검증
   */
  static async validateSession(accessToken: string): Promise<{ valid: boolean; user?: User }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 100))
    
    // Mock: 항상 유효
    return { valid: true, user: MOCK_USERS.kakao }
  }
  
  /**
   * 회원가입
   */
  static async register(request: RegisterRequest): Promise<LoginResponse> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    const newUser: User = {
      id: `user_${Date.now()}`,
      name: request.name,
      phone: request.phone,
      email: request.email,
      provider: request.provider,
      profileImage: "",
      createdAt: new Date().toISOString(),
    }
    
    const token: AuthToken = {
      accessToken: `mock_access_${Date.now()}`,
      refreshToken: `mock_refresh_${Date.now()}`,
      expiresAt: Date.now() + AUTH_CONFIG.ACCESS_TOKEN_EXPIRY,
    }
    
    const session: AuthSession = {
      user: newUser,
      token,
      issuedAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    }
    
    return { success: true, user: newUser, session }
  }
}

// ==================== 토큰 저장소 ====================

/**
 * 토큰 저장소
 * 백엔드 연동 시 httpOnly 쿠키 방식으로 변경 권장
 */
class TokenStorage {
  private static STORAGE_KEY = "auth_session"
  
  static save(session: AuthSession): void {
    if (typeof window === "undefined") return
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(session))
    } catch (e) {
      console.error("[AuthService] Failed to save session:", e)
    }
  }
  
  static load(): AuthSession | null {
    if (typeof window === "undefined") return null
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY)
      return stored ? JSON.parse(stored) : null
    } catch (e) {
      console.error("[AuthService] Failed to load session:", e)
      return null
    }
  }
  
  static clear(): void {
    if (typeof window === "undefined") return
    try {
      localStorage.removeItem(this.STORAGE_KEY)
    } catch (e) {
      console.error("[AuthService] Failed to clear session:", e)
    }
  }
  
  static getAccessToken(): string | null {
    const session = this.load()
    return session?.token.accessToken || null
  }
  
  static isExpired(): boolean {
    const session = this.load()
    if (!session) return true
    return Date.now() > session.token.expiresAt
  }
}

// ==================== 메인 서비스 ====================

/**
 * 인증 서비스
 * 앱 전역에서 사용하는 인증 관련 헬퍼 함수 모음
 */
export const AuthService = {
  config: AUTH_CONFIG,
  
  /**
   * SNS 로그인
   */
  async login(provider: AuthProvider): Promise<LoginResponse> {
    const response = await AuthApi.login({
      provider,
      authCode: "mock_code", // 실제 구현 시 OAuth 인가 코드
      redirectUri: AUTH_CONFIG.REDIRECT_URI,
    })
    
    if (response.success && response.session) {
      TokenStorage.save(response.session)
    }
    
    return response
  },
  
  /**
   * 로그아웃
   */
  async logout(userId: string): Promise<void> {
    await AuthApi.logout({ userId })
    TokenStorage.clear()
  },
  
  /**
   * 현재 세션 가져오기
   */
  getSession(): AuthSession | null {
    return TokenStorage.load()
  },
  
  /**
   * 현재 사용자 가져오기
   */
  getCurrentUser(): User | null {
    const session = TokenStorage.load()
    return session?.user || null
  },
  
  /**
   * 로그인 상태 확인
   */
  isLoggedIn(): boolean {
    const session = TokenStorage.load()
    return !!session && !TokenStorage.isExpired()
  },
  
  /**
   * 토큰 갱신 (자동)
   */
  async refreshTokenIfNeeded(): Promise<boolean> {
    const session = TokenStorage.load()
    if (!session) return false
    
    // 만료 5분 전에 갱신
    const fiveMinutes = 5 * 60 * 1000
    if (session.token.expiresAt - Date.now() > fiveMinutes) {
      return true // 아직 유효
    }
    
    const newToken = await AuthApi.refreshToken(session.token.refreshToken)
    if (newToken) {
      TokenStorage.save({ ...session, token: newToken })
      return true
    }
    
    return false
  },
  
  /**
   * 세션 검증
   */
  async validateSession(): Promise<boolean> {
    const token = TokenStorage.getAccessToken()
    if (!token) return false
    
    const result = await AuthApi.validateSession(token)
    return result.valid
  },
  
  /**
   * 회원가입
   */
  async register(data: RegisterRequest): Promise<LoginResponse> {
    const response = await AuthApi.register(data)
    
    if (response.success && response.session) {
      TokenStorage.save(response.session)
    }
    
    return response
  },
  
  /**
   * OAuth URL 생성 (SNS 로그인 페이지 이동용)
   */
  getOAuthUrl(provider: AuthProvider): string {
    const redirectUri = encodeURIComponent(AUTH_CONFIG.REDIRECT_URI)
    
    switch (provider) {
      case "kakao":
        return `https://kauth.kakao.com/oauth/authorize?client_id=${AUTH_CONFIG.KAKAO_CLIENT_ID}&redirect_uri=${redirectUri}&response_type=code`
      case "naver":
        return `https://nid.naver.com/oauth2.0/authorize?client_id=${AUTH_CONFIG.NAVER_CLIENT_ID}&redirect_uri=${redirectUri}&response_type=code`
      default:
        throw new Error(`지원하지 않는 로그인 방식: ${provider}`)
    }
  },
}

export default AuthService
