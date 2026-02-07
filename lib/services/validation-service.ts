/**
 * ValidationService - 유효성 검사 서비스 모듈
 * 
 * 담당 기능:
 * - 입력값 검증
 * - 폼 유효성 검사
 * - 데이터 형식 검증
 * 
 * 특징:
 * - 서버/클라이언트 동일 로직 사용 가능
 * - 에러 메시지 한국어 지원
 */

// ==================== 타입 정의 ====================

export interface ValidationResult {
  valid: boolean
  error?: string
  errors?: Record<string, string>
}

export interface FieldValidation {
  required?: boolean
  minLength?: number
  maxLength?: number
  min?: number
  max?: number
  pattern?: RegExp
  custom?: (value: unknown) => ValidationResult
}

export type ValidationSchema<T> = {
  [K in keyof T]?: FieldValidation
}

// ==================== 설정 ====================

const VALIDATION_CONFIG = {
  // 전화번호 패턴 (010-0000-0000 또는 01000000000)
  PHONE_PATTERN: /^01[0-9]-?[0-9]{3,4}-?[0-9]{4}$/,
  
  // 이메일 패턴
  EMAIL_PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  
  // 사업자등록번호 패턴 (000-00-00000)
  BUSINESS_NUMBER_PATTERN: /^[0-9]{3}-?[0-9]{2}-?[0-9]{5}$/,
  
  // 차량번호 패턴 (서울12가3456, 12가3456 등)
  VEHICLE_NUMBER_PATTERN: /^[가-힣]{0,2}\s?[0-9]{2,3}[가-힣][0-9]{4}$/,
  
  // 금액 관련
  MIN_PRICE: 1,       // 최소 1만원
  MAX_PRICE: 9999,    // 최대 9999만원
  
  // 텍스트 길이
  MIN_NAME_LENGTH: 2,
  MAX_NAME_LENGTH: 50,
  MAX_ADDRESS_LENGTH: 200,
  MAX_MEMO_LENGTH: 500,
}

// ==================== 에러 메시지 ====================

const ERROR_MESSAGES = {
  required: "필수 입력 항목입니다.",
  invalidPhone: "올바른 전화번호 형식이 아닙니다.",
  invalidEmail: "올바른 이메일 형식이 아닙니다.",
  invalidBusinessNumber: "올바른 사업자등록번호 형식이 아닙니다.",
  invalidVehicleNumber: "올바른 차량번호 형식이 아닙니다.",
  minLength: (min: number) => `최소 ${min}자 이상 입력해주세요.`,
  maxLength: (max: number) => `최대 ${max}자까지 입력 가능합니다.`,
  minValue: (min: number) => `최소 ${min} 이상이어야 합니다.`,
  maxValue: (max: number) => `최대 ${max} 이하이어야 합니다.`,
  invalidDate: "올바른 날짜 형식이 아닙니다.",
  pastDate: "과거 날짜는 선택할 수 없습니다.",
  invalidPrice: "올바른 금액을 입력해주세요.",
  insufficientCash: "캐시가 부족합니다.",
  invalidImage: "지원하지 않는 이미지 형식입니다.",
  imageTooLarge: (maxMB: number) => `이미지 크기는 ${maxMB}MB 이하여야 합니다.`,
}

// ==================== 기본 검증 함수 ====================

/**
 * 필수값 검증
 */
export function validateRequired(value: unknown): ValidationResult {
  if (value === null || value === undefined || value === "") {
    return { valid: false, error: ERROR_MESSAGES.required }
  }
  if (Array.isArray(value) && value.length === 0) {
    return { valid: false, error: ERROR_MESSAGES.required }
  }
  return { valid: true }
}

/**
 * 전화번호 검증
 */
export function validatePhone(phone: string): ValidationResult {
  if (!phone) {
    return { valid: false, error: ERROR_MESSAGES.required }
  }
  
  const cleaned = phone.replace(/-/g, "")
  if (!VALIDATION_CONFIG.PHONE_PATTERN.test(phone) && !/^01[0-9]{8,9}$/.test(cleaned)) {
    return { valid: false, error: ERROR_MESSAGES.invalidPhone }
  }
  
  return { valid: true }
}

/**
 * 이메일 검증
 */
export function validateEmail(email: string): ValidationResult {
  if (!email) {
    return { valid: true } // 이메일은 선택 사항일 수 있음
  }
  
  if (!VALIDATION_CONFIG.EMAIL_PATTERN.test(email)) {
    return { valid: false, error: ERROR_MESSAGES.invalidEmail }
  }
  
  return { valid: true }
}

/**
 * 사업자등록번호 검증
 */
export function validateBusinessNumber(number: string): ValidationResult {
  if (!number) {
    return { valid: true } // 선택 사항일 수 있음
  }
  
  const cleaned = number.replace(/-/g, "")
  if (cleaned.length !== 10 || !/^[0-9]+$/.test(cleaned)) {
    return { valid: false, error: ERROR_MESSAGES.invalidBusinessNumber }
  }
  
  return { valid: true }
}

/**
 * 차량번호 검증
 */
export function validateVehicleNumber(number: string): ValidationResult {
  if (!number) {
    return { valid: false, error: ERROR_MESSAGES.required }
  }
  
  // 다양한 차량번호 형식 허용
  const patterns = [
    /^[가-힣]{2}\s?[0-9]{2,3}[가-힣]\s?[0-9]{4}$/,  // 서울 12가 3456
    /^[0-9]{2,3}[가-힣]\s?[0-9]{4}$/,              // 12가 3456
  ]
  
  const isValid = patterns.some(p => p.test(number.trim()))
  if (!isValid) {
    return { valid: false, error: ERROR_MESSAGES.invalidVehicleNumber }
  }
  
  return { valid: true }
}

/**
 * 문자열 길이 검증
 */
export function validateLength(
  value: string, 
  min?: number, 
  max?: number
): ValidationResult {
  if (min !== undefined && value.length < min) {
    return { valid: false, error: ERROR_MESSAGES.minLength(min) }
  }
  if (max !== undefined && value.length > max) {
    return { valid: false, error: ERROR_MESSAGES.maxLength(max) }
  }
  return { valid: true }
}

/**
 * 숫자 범위 검증
 */
export function validateRange(
  value: number, 
  min?: number, 
  max?: number
): ValidationResult {
  if (min !== undefined && value < min) {
    return { valid: false, error: ERROR_MESSAGES.minValue(min) }
  }
  if (max !== undefined && value > max) {
    return { valid: false, error: ERROR_MESSAGES.maxValue(max) }
  }
  return { valid: true }
}

/**
 * 날짜 검증
 */
export function validateDate(dateStr: string): ValidationResult {
  if (!dateStr) {
    return { valid: false, error: ERROR_MESSAGES.required }
  }
  
  const date = new Date(dateStr)
  if (isNaN(date.getTime())) {
    return { valid: false, error: ERROR_MESSAGES.invalidDate }
  }
  
  return { valid: true }
}

/**
 * 미래 날짜 검증 (오늘 포함)
 */
export function validateFutureDate(dateStr: string): ValidationResult {
  const dateResult = validateDate(dateStr)
  if (!dateResult.valid) return dateResult
  
  const date = new Date(dateStr)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  if (date < today) {
    return { valid: false, error: ERROR_MESSAGES.pastDate }
  }
  
  return { valid: true }
}

/**
 * 금액 검증 (만원 단위)
 */
export function validatePrice(price: number): ValidationResult {
  if (typeof price !== "number" || isNaN(price)) {
    return { valid: false, error: ERROR_MESSAGES.invalidPrice }
  }
  
  return validateRange(price, VALIDATION_CONFIG.MIN_PRICE, VALIDATION_CONFIG.MAX_PRICE)
}

/**
 * 캐시 잔액 검증
 */
export function validateCashBalance(required: number, available: number): ValidationResult {
  if (required > available) {
    return { valid: false, error: ERROR_MESSAGES.insufficientCash }
  }
  return { valid: true }
}

/**
 * 이미지 파일 검증
 */
export function validateImage(
  file: File, 
  maxSizeMB: number = 10,
  allowedTypes: string[] = ["image/jpeg", "image/png", "image/webp"]
): ValidationResult {
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: ERROR_MESSAGES.invalidImage }
  }
  
  const maxBytes = maxSizeMB * 1024 * 1024
  if (file.size > maxBytes) {
    return { valid: false, error: ERROR_MESSAGES.imageTooLarge(maxSizeMB) }
  }
  
  return { valid: true }
}

// ==================== 폼 검증 ====================

/**
 * 스키마 기반 폼 검증
 */
export function validateForm<T extends Record<string, unknown>>(
  data: T, 
  schema: ValidationSchema<T>
): ValidationResult {
  const errors: Record<string, string> = {}
  
  for (const [field, rules] of Object.entries(schema)) {
    if (!rules) continue
    
    const value = data[field as keyof T]
    
    // 필수값 검증
    if (rules.required) {
      const result = validateRequired(value)
      if (!result.valid) {
        errors[field] = result.error!
        continue
      }
    }
    
    // 값이 없으면 다른 검증 스킵 (필수가 아닌 경우)
    if (value === null || value === undefined || value === "") continue
    
    // 문자열 길이 검증
    if (typeof value === "string") {
      if (rules.minLength || rules.maxLength) {
        const result = validateLength(value, rules.minLength, rules.maxLength)
        if (!result.valid) {
          errors[field] = result.error!
          continue
        }
      }
      
      // 패턴 검증
      if (rules.pattern && !rules.pattern.test(value)) {
        errors[field] = "올바른 형식이 아닙니다."
        continue
      }
    }
    
    // 숫자 범위 검증
    if (typeof value === "number") {
      if (rules.min !== undefined || rules.max !== undefined) {
        const result = validateRange(value, rules.min, rules.max)
        if (!result.valid) {
          errors[field] = result.error!
          continue
        }
      }
    }
    
    // 커스텀 검증
    if (rules.custom) {
      const result = rules.custom(value)
      if (!result.valid) {
        errors[field] = result.error!
        continue
      }
    }
  }
  
  const hasErrors = Object.keys(errors).length > 0
  return {
    valid: !hasErrors,
    errors: hasErrors ? errors : undefined,
  }
}

// ==================== 도메인별 검증 ====================

/**
 * 회원가입 폼 검증
 */
export function validateRegisterForm(data: {
  name: string
  phone: string
  email?: string
  agreeTerms: boolean
  agreePrivacy: boolean
}): ValidationResult {
  const errors: Record<string, string> = {}
  
  // 이름 검증
  const nameResult = validateLength(data.name, VALIDATION_CONFIG.MIN_NAME_LENGTH, VALIDATION_CONFIG.MAX_NAME_LENGTH)
  if (!nameResult.valid) errors.name = nameResult.error!
  
  // 전화번호 검증
  const phoneResult = validatePhone(data.phone)
  if (!phoneResult.valid) errors.phone = phoneResult.error!
  
  // 이메일 검증 (선택)
  if (data.email) {
    const emailResult = validateEmail(data.email)
    if (!emailResult.valid) errors.email = emailResult.error!
  }
  
  // 약관 동의 검증
  if (!data.agreeTerms) errors.agreeTerms = "이용약관에 동의해주세요."
  if (!data.agreePrivacy) errors.agreePrivacy = "개인정보처리방침에 동의해주세요."
  
  const hasErrors = Object.keys(errors).length > 0
  return { valid: !hasErrors, errors: hasErrors ? errors : undefined }
}

/**
 * 발주 폼 검증
 */
export function validateOrderForm(data: {
  equipmentType: string
  workDate: string
  workTime: string
  address: string
  price: number
}): ValidationResult {
  const errors: Record<string, string> = {}
  
  // 장비 유형 검증
  if (!data.equipmentType) errors.equipmentType = ERROR_MESSAGES.required
  
  // 작업일 검증
  const dateResult = validateFutureDate(data.workDate)
  if (!dateResult.valid) errors.workDate = dateResult.error!
  
  // 작업시간 검증
  if (!data.workTime) errors.workTime = ERROR_MESSAGES.required
  
  // 주소 검증
  if (!data.address) {
    errors.address = ERROR_MESSAGES.required
  } else {
    const lengthResult = validateLength(data.address, 0, VALIDATION_CONFIG.MAX_ADDRESS_LENGTH)
    if (!lengthResult.valid) errors.address = lengthResult.error!
  }
  
  // 금액 검증
  const priceResult = validatePrice(data.price)
  if (!priceResult.valid) errors.price = priceResult.error!
  
  const hasErrors = Object.keys(errors).length > 0
  return { valid: !hasErrors, errors: hasErrors ? errors : undefined }
}

/**
 * 장비 등록 폼 검증
 */
export function validateEquipmentForm(data: {
  type: string
  name: string
  vehicleNumber: string
  capacity?: string
}): ValidationResult {
  const errors: Record<string, string> = {}
  
  // 장비 유형 검증
  if (!data.type) errors.type = ERROR_MESSAGES.required
  
  // 장비명 검증
  const nameResult = validateLength(data.name, 2, 50)
  if (!nameResult.valid) errors.name = nameResult.error!
  
  // 차량번호 검증
  const vehicleResult = validateVehicleNumber(data.vehicleNumber)
  if (!vehicleResult.valid) errors.vehicleNumber = vehicleResult.error!
  
  const hasErrors = Object.keys(errors).length > 0
  return { valid: !hasErrors, errors: hasErrors ? errors : undefined }
}

// ==================== 메인 서비스 ====================

/**
 * 유효성 검사 서비스
 */
export const ValidationService = {
  config: VALIDATION_CONFIG,
  messages: ERROR_MESSAGES,
  
  // 기본 검증
  required: validateRequired,
  phone: validatePhone,
  email: validateEmail,
  businessNumber: validateBusinessNumber,
  vehicleNumber: validateVehicleNumber,
  length: validateLength,
  range: validateRange,
  date: validateDate,
  futureDate: validateFutureDate,
  price: validatePrice,
  cashBalance: validateCashBalance,
  image: validateImage,
  
  // 폼 검증
  form: validateForm,
  registerForm: validateRegisterForm,
  orderForm: validateOrderForm,
  equipmentForm: validateEquipmentForm,
}

export default ValidationService
