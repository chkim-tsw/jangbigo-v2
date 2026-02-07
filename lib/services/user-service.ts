/**
 * UserService - 사용자 서비스 모듈
 * 
 * 담당 기능:
 * - 회원 정보 CRUD
 * - 프로필 관리
 * - 장비/차량 관리
 * - 사용자 통계
 * 
 * 백엔드 연동 시:
 * - UserApi 클래스의 메서드를 실제 API 호출로 교체
 */

import type {
  User,
  UserProfile,
  UserEquipment,
  UserStats,
  UpdateProfileRequest,
  GetUserResponse,
  UpdateUserResponse,
  GetEquipmentResponse,
  EquipmentType,
} from "@/lib/types/user"

// ==================== 설정 ====================

const USER_CONFIG = {
  API_BASE_URL: "/api/users",
  UPLOAD_MAX_SIZE: 5 * 1024 * 1024, // 5MB
  ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp"],
}

// ==================== Mock 데이터 (개발용) ====================

const MOCK_EQUIPMENT: UserEquipment[] = [
  {
    id: "eq-001",
    type: "sky",
    name: "25톤 스카이",
    vehicleNumber: "경기 12가 3456",
    capacity: "25톤",
    manufacturingYear: 2020,
    isActive: true,
    certifications: [
      {
        id: "cert-001",
        type: "안전검사",
        issuedAt: "2025-01-15",
        expiresAt: "2026-01-15",
      },
    ],
  },
  {
    id: "eq-002",
    type: "ladder",
    name: "10톤 사다리차",
    vehicleNumber: "서울 34나 5678",
    capacity: "10톤",
    manufacturingYear: 2022,
    isActive: true,
  },
]

const MOCK_STATS: UserStats = {
  totalOrders: 15,
  totalContracts: 28,
  completedOrders: 12,
  completedContracts: 25,
  cancelledOrders: 2,
  cancelledContracts: 1,
  rating: 4.8,
  reviewCount: 23,
}

// ==================== API 클래스 ====================

/**
 * 사용자 API 호출 클래스
 * 백엔드 연동 시 이 클래스의 메서드만 수정하면 됨
 */
class UserApi {
  /**
   * 사용자 프로필 조회
   */
  static async getProfile(userId: string): Promise<GetUserResponse> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 300))
    
    const profile: UserProfile = {
      id: userId,
      name: "박기성",
      phone: "010-8672-0344",
      email: "parkgs@kakao.com",
      provider: "kakao",
      profileImage: "",
      createdAt: "2024-01-01T00:00:00Z",
      businessName: "장비고 운송",
      businessNumber: "123-45-67890",
      address: "경기도 성남시 분당구",
      roles: ["orderer", "contractor"],
      equipment: MOCK_EQUIPMENT,
      stats: MOCK_STATS,
    }
    
    return { success: true, data: profile }
  }
  
  /**
   * 프로필 업데이트
   */
  static async updateProfile(
    userId: string, 
    data: UpdateProfileRequest
  ): Promise<UpdateUserResponse> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 500))
    
    // Mock: 업데이트된 프로필 반환
    const updatedProfile: UserProfile = {
      id: userId,
      name: data.name || "박기성",
      phone: data.phone || "010-8672-0344",
      email: data.email || "parkgs@kakao.com",
      provider: "kakao",
      profileImage: data.profileImage || "",
      createdAt: "2024-01-01T00:00:00Z",
      updatedAt: new Date().toISOString(),
      businessName: data.businessName || "장비고 운송",
      businessNumber: data.businessNumber || "123-45-67890",
      address: data.address || "경기도 성남시 분당구",
      roles: ["orderer", "contractor"],
      equipment: MOCK_EQUIPMENT,
      stats: MOCK_STATS,
    }
    
    return { success: true, data: updatedProfile }
  }
  
  /**
   * 장비 목록 조회
   */
  static async getEquipment(userId: string): Promise<GetEquipmentResponse> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 300))
    return { success: true, data: MOCK_EQUIPMENT }
  }
  
  /**
   * 장비 추가
   */
  static async addEquipment(
    userId: string,
    equipment: Omit<UserEquipment, "id">
  ): Promise<{ success: boolean; data?: UserEquipment }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 500))
    
    const newEquipment: UserEquipment = {
      ...equipment,
      id: `eq-${Date.now()}`,
    }
    
    return { success: true, data: newEquipment }
  }
  
  /**
   * 장비 수정
   */
  static async updateEquipment(
    userId: string,
    equipmentId: string,
    data: Partial<UserEquipment>
  ): Promise<{ success: boolean; data?: UserEquipment }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 500))
    
    const equipment = MOCK_EQUIPMENT.find(e => e.id === equipmentId)
    if (!equipment) {
      return { success: false }
    }
    
    const updated = { ...equipment, ...data }
    return { success: true, data: updated }
  }
  
  /**
   * 장비 삭제
   */
  static async deleteEquipment(
    userId: string,
    equipmentId: string
  ): Promise<{ success: boolean }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 300))
    return { success: true }
  }
  
  /**
   * 프로필 이미지 업로드
   */
  static async uploadProfileImage(
    userId: string,
    file: File
  ): Promise<{ success: boolean; url?: string }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체 (FormData 사용)
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    // Mock: 가짜 URL 반환
    const mockUrl = URL.createObjectURL(file)
    return { success: true, url: mockUrl }
  }
  
  /**
   * 사용자 통계 조회
   */
  static async getStats(userId: string): Promise<{ success: boolean; data?: UserStats }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 300))
    return { success: true, data: MOCK_STATS }
  }
}

// ==================== 메인 서비스 ====================

/**
 * 사용자 서비스
 * 앱 전역에서 사용하는 사용자 관련 헬퍼 함수 모음
 */
export const UserService = {
  config: USER_CONFIG,
  
  /**
   * 프로필 조회
   */
  async getProfile(userId: string): Promise<UserProfile | null> {
    const response = await UserApi.getProfile(userId)
    return response.success ? response.data || null : null
  },
  
  /**
   * 프로필 업데이트
   */
  async updateProfile(userId: string, data: UpdateProfileRequest): Promise<UserProfile | null> {
    const response = await UserApi.updateProfile(userId, data)
    return response.success ? response.data || null : null
  },
  
  /**
   * 장비 목록 조회
   */
  async getEquipment(userId: string): Promise<UserEquipment[]> {
    const response = await UserApi.getEquipment(userId)
    return response.success ? response.data || [] : []
  },
  
  /**
   * 장비 추가
   */
  async addEquipment(userId: string, equipment: Omit<UserEquipment, "id">): Promise<UserEquipment | null> {
    const response = await UserApi.addEquipment(userId, equipment)
    return response.success ? response.data || null : null
  },
  
  /**
   * 장비 수정
   */
  async updateEquipment(
    userId: string, 
    equipmentId: string, 
    data: Partial<UserEquipment>
  ): Promise<UserEquipment | null> {
    const response = await UserApi.updateEquipment(userId, equipmentId, data)
    return response.success ? response.data || null : null
  },
  
  /**
   * 장비 삭제
   */
  async deleteEquipment(userId: string, equipmentId: string): Promise<boolean> {
    const response = await UserApi.deleteEquipment(userId, equipmentId)
    return response.success
  },
  
  /**
   * 프로필 이미지 업로드
   */
  async uploadProfileImage(userId: string, file: File): Promise<string | null> {
    // 파일 유효성 검사
    if (!USER_CONFIG.ALLOWED_IMAGE_TYPES.includes(file.type)) {
      throw new Error("지원하지 않는 이미지 형식입니다.")
    }
    if (file.size > USER_CONFIG.UPLOAD_MAX_SIZE) {
      throw new Error("파일 크기가 5MB를 초과합니다.")
    }
    
    const response = await UserApi.uploadProfileImage(userId, file)
    return response.success ? response.url || null : null
  },
  
  /**
   * 사용자 통계 조회
   */
  async getStats(userId: string): Promise<UserStats | null> {
    const response = await UserApi.getStats(userId)
    return response.success ? response.data || null : null
  },
  
  /**
   * 장비 타입 라벨 가져오기
   */
  getEquipmentTypeLabel(type: EquipmentType): string {
    const labels: Record<EquipmentType, string> = {
      sky: "스카이",
      ladder: "사다리차",
      crane: "크레인",
      forklift: "지게차",
    }
    return labels[type] || type
  },
  
  /**
   * 전화번호 포맷팅
   */
  formatPhone(phone: string): string {
    const cleaned = phone.replace(/\D/g, "")
    if (cleaned.length === 11) {
      return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 7)}-${cleaned.slice(7)}`
    }
    if (cleaned.length === 10) {
      return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`
    }
    return phone
  },
  
  /**
   * 사업자등록번호 포맷팅
   */
  formatBusinessNumber(number: string): string {
    const cleaned = number.replace(/\D/g, "")
    if (cleaned.length === 10) {
      return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 5)}-${cleaned.slice(5)}`
    }
    return number
  },
}

export default UserService
