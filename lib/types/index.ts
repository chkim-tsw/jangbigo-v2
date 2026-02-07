/**
 * 타입 정의 인덱스
 * 
 * 모든 타입을 한 곳에서 import 할 수 있도록 re-export
 */

// 사용자 타입
export type {
  User,
  UserProfile,
  UserRole,
  UserPermission,
  UserEquipment,
  UserStats,
  AuthProvider,
  AuthToken,
  AuthSession,
  LoginRequest,
  LoginResponse,
  LogoutRequest,
  RegisterRequest,
  UpdateProfileRequest,
  EquipmentType,
  EquipmentCertification,
  UserApiResponse,
  GetUserResponse,
  UpdateUserResponse,
  GetEquipmentResponse,
} from "./user"

// 캐시/결제 타입
export type {
  CashTransaction,
  CashTransactionType,
  CashTransactionStatus,
  UserCash,
  HeldCash,
  HeldCashStatus,
  DepositRequest,
  DepositRequestStatus,
  VirtualAccount,
  AdminChargeLog,
  AdminChargeType,
  CashStatistics,
  ChargeRequest,
  WithdrawRequest,
  HoldRequest,
  RefundRequest,
  CashApiResponse,
  GetCashResponse,
  ChargeResponse,
  WithdrawResponse,
  HoldResponse,
  RefundResponse,
} from "./cash"

// 알림 타입
export type {
  Notification,
  NotificationType,
  NotificationPriority,
  NotificationChannel,
  NotificationAction,
  NotificationTemplate,
  NotificationTemplateParams,
  UserNotifications,
  NotificationPreferences,
  WorkConfirmationData,
  SendNotificationRequest,
  MarkReadRequest,
  MarkAllReadRequest,
  NotificationApiResponse,
  GetNotificationsResponse,
  SendNotificationResponse,
  MarkReadResponse,
  NotificationStats,
} from "./notification"

// 발주 타입 (기존)
export type {
  Order,
  OrderStatus,
  OrderType,
  MultiDaySchedule,
  RegisteredOrder,
} from "./order"
