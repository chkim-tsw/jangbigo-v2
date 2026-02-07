/**
 * 서비스 모듈 인덱스
 * 
 * 모든 서비스를 한 곳에서 import 할 수 있도록 re-export
 */

// 인증 서비스
export { AuthService } from "./auth-service"
export type { } from "./auth-service"

// 사용자 서비스
export { UserService } from "./user-service"
export type { } from "./user-service"

// 캐시/결제 서비스
export { CashService } from "./cash-service"
export type { } from "./cash-service"

// 알림 서비스
export { NotificationService, useNotificationStore, connectOrderStore } from "./notification-service"
export type { } from "./notification-service"

// 작업 관리 서비스
export { WorkService } from "./work-service"
export type { 
  WorkDay, 
  WorkConfirmation, 
  WorkTimeType, 
  WorkDayStatus,
  CreateWorkDayRequest,
  UpdateWorkDayRequest,
} from "./work-service"

// 유효성 검사 서비스
export { ValidationService } from "./validation-service"
export type { 
  ValidationResult, 
  FieldValidation, 
  ValidationSchema,
} from "./validation-service"

// 발주 서비스
export { OrderService } from "./order-service"

// 단가표 서비스
export { PriceService, PriceApi } from "./price-service"
export type {
  SkyPriceRequest,
  LadderPriceRequest,
  PriceResult,
  FeeResult,
  PriceTableSummary,
  PriceGrade,
  PriceTier,
  LadderWorkType,
} from "./price-service"
