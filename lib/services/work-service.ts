/**
 * WorkService - 작업 관리 서비스 모듈
 * 
 * 담당 기능:
 * - 작업일정 CRUD
 * - 현장도착/작업사진 관리
 * - 전자작업확인서 관리
 * - 작업완료 처리
 * 
 * 백엔드 연동 시:
 * - WorkApi 클래스의 메서드를 실제 API 호출로 교체
 * - 이미지 업로드는 StorageService로 분리
 */

import type { WorkConfirmationData } from "@/lib/types/notification"

// ==================== 타입 정의 ====================

export type WorkTimeType = "하루" | "반일(4H)" | "시간"

export type WorkDayStatus = "pending" | "in_progress" | "completed" | "cancelled"

export interface WorkDay {
  id: string
  orderId: string
  dayNumber: number
  date: string                    // YYYY-MM-DD
  workTime: WorkTimeType
  unitPrice: number              // 만원 단위
  nightExtension: number         // 야간연장 (만원 단위)
  hourCount?: number             // 시간제 선택 시 시간 수
  workRecord?: string            // 작업 내용 메모
  status: WorkDayStatus
  isCompleted: boolean
  arrivalPhotos?: string[]       // 현장도착 사진 URL
  workPhotos?: string[]          // 작업사진 URL
  workConfirmation?: WorkConfirmation
  createdAt: string
  updatedAt?: string
}

export interface WorkConfirmation {
  id: string
  workDayId: string
  dayIndex: number
  totalPrice: number
  
  // 발주자 정보
  payerInfo: {
    companyName: string
    phone: string
  }
  
  // 서명 정보
  contractorSignature?: string   // 수주자 서명 이미지 (Base64)
  ordererSignature?: string      // 발주자 서명 이미지 (Base64)
  
  // 작업 정보
  workDayDate: string
  workTime: WorkTimeType
  unitPrice: number
  nightExtension: number
  
  // 상태
  status: "draft" | "pending_signature" | "signed" | "completed"
  requestedAt?: string
  signedAt?: string
  completedAt?: string
}

export interface CreateWorkDayRequest {
  orderId: string
  dayNumber: number
  date: string
  workTime: WorkTimeType
  unitPrice: number
  nightExtension?: number
  hourCount?: number
}

export interface UpdateWorkDayRequest {
  date?: string
  workTime?: WorkTimeType
  unitPrice?: number
  nightExtension?: number
  hourCount?: number
  workRecord?: string
}

// ==================== 설정 ====================

const WORK_CONFIG = {
  API_BASE_URL: "/api/work",
  
  // 사진 설정
  MAX_PHOTOS_PER_TYPE: 10,
  PHOTO_MAX_SIZE: 10 * 1024 * 1024, // 10MB
  ALLOWED_PHOTO_TYPES: ["image/jpeg", "image/png", "image/webp"],
  
  // 작업시간 옵션
  WORK_TIME_OPTIONS: [
    { value: "하루", label: "하루", hours: 8 },
    { value: "반일(4H)", label: "반일(4H)", hours: 4 },
    { value: "시간", label: "시간", hours: 1 },
  ] as const,
  
  // 시간당 단가 비율
  HOURLY_RATE_RATIO: 0.15, // 일당의 15%
}

// ==================== API 클래스 ====================

/**
 * 작업 API 호출 클래스
 * 백엔드 연동 시 이 클래스의 메서드만 수정하면 됨
 */
class WorkApi {
  /**
   * 작업일정 목록 조회
   */
  static async getWorkDays(orderId: string): Promise<{ success: boolean; data?: WorkDay[] }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 300))
    return { success: true, data: [] }
  }
  
  /**
   * 작업일정 생성
   */
  static async createWorkDay(request: CreateWorkDayRequest): Promise<{ success: boolean; data?: WorkDay }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 500))
    
    const workDay: WorkDay = {
      id: `wd-${Date.now()}`,
      orderId: request.orderId,
      dayNumber: request.dayNumber,
      date: request.date,
      workTime: request.workTime,
      unitPrice: request.unitPrice,
      nightExtension: request.nightExtension || 0,
      hourCount: request.hourCount,
      status: "pending",
      isCompleted: false,
      createdAt: new Date().toISOString(),
    }
    
    return { success: true, data: workDay }
  }
  
  /**
   * 작업일정 수정
   */
  static async updateWorkDay(
    workDayId: string,
    request: UpdateWorkDayRequest
  ): Promise<{ success: boolean; data?: WorkDay }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 500))
    return { success: true }
  }
  
  /**
   * 작업일정 삭제
   */
  static async deleteWorkDay(workDayId: string): Promise<{ success: boolean }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 300))
    return { success: true }
  }
  
  /**
   * 작업완료 처리
   */
  static async completeWorkDay(workDayId: string): Promise<{ success: boolean }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 500))
    return { success: true }
  }
  
  /**
   * 사진 업로드
   */
  static async uploadPhotos(
    workDayId: string,
    type: "arrival" | "work",
    photos: File[]
  ): Promise<{ success: boolean; urls?: string[] }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체 (FormData 사용)
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    // Mock: 가짜 URL 반환
    const urls = photos.map(file => URL.createObjectURL(file))
    return { success: true, urls }
  }
  
  /**
   * 전자작업확인서 생성
   */
  static async createConfirmation(
    workDayId: string,
    data: Partial<WorkConfirmation>
  ): Promise<{ success: boolean; data?: WorkConfirmation }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 500))
    
    const confirmation: WorkConfirmation = {
      id: `wc-${Date.now()}`,
      workDayId,
      dayIndex: data.dayIndex || 1,
      totalPrice: data.totalPrice || 0,
      payerInfo: data.payerInfo || { companyName: "", phone: "" },
      workDayDate: data.workDayDate || "",
      workTime: data.workTime || "하루",
      unitPrice: data.unitPrice || 0,
      nightExtension: data.nightExtension || 0,
      status: "draft",
    }
    
    return { success: true, data: confirmation }
  }
  
  /**
   * 전자작업확인서 서명 요청
   */
  static async requestSignature(
    confirmationId: string,
    target: "orderer" | "contractor"
  ): Promise<{ success: boolean }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 300))
    return { success: true }
  }
  
  /**
   * 전자작업확인서 서명
   */
  static async signConfirmation(
    confirmationId: string,
    signatureImage: string,
    signerType: "orderer" | "contractor"
  ): Promise<{ success: boolean }> {
    // TODO: 백엔드 연동 시 실제 API 호출로 교체
    await new Promise(resolve => setTimeout(resolve, 500))
    return { success: true }
  }
}

// ==================== 메인 서비스 ====================

/**
 * 작업 서비스
 * 앱 전역에서 사용하는 작업 관련 헬퍼 함수 모음
 */
export const WorkService = {
  config: WORK_CONFIG,
  
  // ==================== 작업일정 관리 ====================
  
  /**
   * 작업일정 목록 조회
   */
  async getWorkDays(orderId: string): Promise<WorkDay[]> {
    const response = await WorkApi.getWorkDays(orderId)
    return response.success ? response.data || [] : []
  },
  
  /**
   * 작업일정 생성
   */
  async createWorkDay(request: CreateWorkDayRequest): Promise<WorkDay | null> {
    const response = await WorkApi.createWorkDay(request)
    return response.success ? response.data || null : null
  },
  
  /**
   * 작업일정 수정
   */
  async updateWorkDay(workDayId: string, request: UpdateWorkDayRequest): Promise<boolean> {
    const response = await WorkApi.updateWorkDay(workDayId, request)
    return response.success
  },
  
  /**
   * 작업일정 삭제
   */
  async deleteWorkDay(workDayId: string): Promise<boolean> {
    const response = await WorkApi.deleteWorkDay(workDayId)
    return response.success
  },
  
  /**
   * 작업완료 처리
   */
  async completeWorkDay(workDayId: string): Promise<boolean> {
    const response = await WorkApi.completeWorkDay(workDayId)
    return response.success
  },
  
  // ==================== 사진 관리 ====================
  
  /**
   * 사진 업로드
   */
  async uploadPhotos(
    workDayId: string,
    type: "arrival" | "work",
    photos: File[]
  ): Promise<string[]> {
    // 유효성 검사
    if (photos.length > WORK_CONFIG.MAX_PHOTOS_PER_TYPE) {
      throw new Error(`최대 ${WORK_CONFIG.MAX_PHOTOS_PER_TYPE}장까지 업로드 가능합니다.`)
    }
    
    for (const photo of photos) {
      if (!WORK_CONFIG.ALLOWED_PHOTO_TYPES.includes(photo.type)) {
        throw new Error("지원하지 않는 이미지 형식입니다.")
      }
      if (photo.size > WORK_CONFIG.PHOTO_MAX_SIZE) {
        throw new Error("파일 크기가 10MB를 초과합니다.")
      }
    }
    
    const response = await WorkApi.uploadPhotos(workDayId, type, photos)
    return response.success ? response.urls || [] : []
  },
  
  /**
   * 사진 유효성 검사
   */
  validatePhoto(file: File): { valid: boolean; error?: string } {
    if (!WORK_CONFIG.ALLOWED_PHOTO_TYPES.includes(file.type)) {
      return { valid: false, error: "지원하지 않는 이미지 형식입니다." }
    }
    if (file.size > WORK_CONFIG.PHOTO_MAX_SIZE) {
      return { valid: false, error: "파일 크기가 10MB를 초과합니다." }
    }
    return { valid: true }
  },
  
  // ==================== 전자작업확인서 ====================
  
  /**
   * 전자작업확인서 생성
   */
  async createConfirmation(
    workDayId: string,
    data: Partial<WorkConfirmation>
  ): Promise<WorkConfirmation | null> {
    const response = await WorkApi.createConfirmation(workDayId, data)
    return response.success ? response.data || null : null
  },
  
  /**
   * 서명 요청
   */
  async requestSignature(
    confirmationId: string,
    target: "orderer" | "contractor"
  ): Promise<boolean> {
    const response = await WorkApi.requestSignature(confirmationId, target)
    return response.success
  },
  
  /**
   * 서명
   */
  async signConfirmation(
    confirmationId: string,
    signatureImage: string,
    signerType: "orderer" | "contractor"
  ): Promise<boolean> {
    const response = await WorkApi.signConfirmation(confirmationId, signatureImage, signerType)
    return response.success
  },
  
  // ==================== 금액 계산 ====================
  
  /**
   * 일당 금액 계산 (만원 -> 원)
   */
  calculateDayAmount(unitPrice: number, nightExtension: number = 0): number {
    return (unitPrice + nightExtension) * 10000
  },
  
  /**
   * 시간당 금액 계산
   */
  calculateHourlyAmount(unitPrice: number, hours: number): number {
    const hourlyRate = unitPrice * WORK_CONFIG.HOURLY_RATE_RATIO
    return Math.round(hourlyRate * hours) * 10000
  },
  
  /**
   * 수수료 계산 (10%)
   */
  calculateFee(totalAmount: number): number {
    return Math.round(totalAmount * 0.1)
  },
  
  /**
   * 작업시간 옵션 가져오기
   */
  getWorkTimeOptions() {
    return WORK_CONFIG.WORK_TIME_OPTIONS
  },
  
  // ==================== 포맷팅 유틸 ====================
  
  /**
   * 작업시간 라벨 가져오기
   */
  getWorkTimeLabel(workTime: WorkTimeType): string {
    const option = WORK_CONFIG.WORK_TIME_OPTIONS.find(o => o.value === workTime)
    return option?.label || workTime
  },
  
  /**
   * 날짜 포맷팅 (YYYY-MM-DD -> M/D(요일))
   */
  formatWorkDate(dateStr: string): string {
    const date = new Date(dateStr)
    const days = ["일", "월", "화", "수", "목", "금", "토"]
    const month = date.getMonth() + 1
    const day = date.getDate()
    const dayOfWeek = days[date.getDay()]
    return `${month}/${day}(${dayOfWeek})`
  },
  
  /**
   * 금액 포맷팅 (만원 단위)
   */
  formatPrice(priceInManwon: number): string {
    return `${priceInManwon}만원`
  },
  
  /**
   * 금액 포맷팅 (원 단위)
   */
  formatAmount(amount: number): string {
    return `${amount.toLocaleString()}원`
  },
  
  /**
   * 작업상태 라벨
   */
  getStatusLabel(status: WorkDayStatus): string {
    const labels: Record<WorkDayStatus, string> = {
      pending: "대기중",
      in_progress: "진행중",
      completed: "완료",
      cancelled: "취소됨",
    }
    return labels[status]
  },
  
  /**
   * 작업상태 색상
   */
  getStatusColor(status: WorkDayStatus): string {
    const colors: Record<WorkDayStatus, string> = {
      pending: "text-amber-600",
      in_progress: "text-blue-600",
      completed: "text-green-600",
      cancelled: "text-red-600",
    }
    return colors[status]
  },
}

export default WorkService
