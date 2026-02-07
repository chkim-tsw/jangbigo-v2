/**
 * 사용자 관련 타입 정의
 * 백엔드 연동 시 API 응답 타입과 일치시켜야 함
 */

// ==================== 기본 사용자 타입 ====================

export type AuthProvider = "kakao" | "naver" | "google" | "apple"

export interface User {
  id: string
  name: string
  phone: string
  email?: string
  provider: AuthProvider
  profileImage?: string
  createdAt: string
  updatedAt?: string
}

export interface UserProfile extends User {
  // 회원 추가 정보
  businessName?: string      // 상호명
  businessNumber?: string    // 사업자등록번호
  address?: string           // 주소
  
  // 역할
  roles: UserRole[]
  
  // 장비 정보 (장비 보유자)
  equipment?: UserEquipment[]
  
  // 통계
  stats?: UserStats
}

// ==================== 역할 및 권한 ====================

export type UserRole = 
  | "orderer"      // 발주자
  | "contractor"   // 수주자
  | "admin"        // 관리자

export interface UserPermission {
  canOrder: boolean           // 발주 가능
  canAcceptOrder: boolean     // 수주 가능
  canAccessAdmin: boolean     // 관리자 페이지 접근
}

// ==================== 장비 정보 ====================

export type EquipmentType = 
  | "sky"          // 스카이
  | "ladder"       // 사다리차
  | "crane"        // 크레인
  | "forklift"     // 지게차

export interface UserEquipment {
  id: string
  type: EquipmentType
  name: string               // 장비명 (예: "25톤 스카이")
  vehicleNumber: string      // 차량번호
  capacity?: string          // 용량/톤수
  manufacturingYear?: number // 제조년도
  isActive: boolean          // 활성화 여부
  certifications?: EquipmentCertification[]
}

export interface EquipmentCertification {
  id: string
  type: string               // 인증 유형 (예: "안전검사")
  issuedAt: string          // 발급일
  expiresAt: string         // 만료일
  documentUrl?: string      // 인증서 URL
}

// ==================== 사용자 통계 ====================

export interface UserStats {
  totalOrders: number        // 총 발주 건수
  totalContracts: number     // 총 수주 건수
  completedOrders: number    // 완료된 발주
  completedContracts: number // 완료된 수주
  cancelledOrders: number    // 취소된 발주
  cancelledContracts: number // 취소된 수주
  rating?: number            // 평점 (1-5)
  reviewCount?: number       // 리뷰 수
}

// ==================== 인증 관련 ====================

export interface AuthToken {
  accessToken: string
  refreshToken: string
  expiresAt: number          // Unix timestamp
}

export interface AuthSession {
  user: User
  token: AuthToken
  issuedAt: string
  lastActiveAt: string
}

export interface LoginRequest {
  provider: AuthProvider
  authCode: string           // OAuth 인가 코드
  redirectUri: string
}

export interface LoginResponse {
  success: boolean
  user?: User
  session?: AuthSession
  error?: string
}

export interface LogoutRequest {
  userId: string
  sessionId?: string
}

// ==================== 회원가입/프로필 수정 ====================

export interface RegisterRequest {
  provider: AuthProvider
  authCode: string
  name: string
  phone: string
  email?: string
  businessName?: string
  businessNumber?: string
  agreeTerms: boolean
  agreePrivacy: boolean
  agreeMarketing?: boolean
}

export interface UpdateProfileRequest {
  name?: string
  phone?: string
  email?: string
  profileImage?: string
  businessName?: string
  businessNumber?: string
  address?: string
}

// ==================== API 응답 타입 ====================

export interface UserApiResponse<T> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
  }
}

export type GetUserResponse = UserApiResponse<UserProfile>
export type UpdateUserResponse = UserApiResponse<UserProfile>
export type GetEquipmentResponse = UserApiResponse<UserEquipment[]>
