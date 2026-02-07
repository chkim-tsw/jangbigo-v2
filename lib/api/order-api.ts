/**
 * 발주/수주 API 서비스
 * 
 * 이 파일은 백엔드 API와 통신하는 서비스 레이어입니다.
 * 현재는 로컬 store를 사용하며, 백엔드 연동 시 fetch/axios 호출로 대체합니다.
 * 
 * 사용법:
 * 1. 개발 환경: USE_MOCK_API = true (로컬 store 사용)
 * 2. 프로덕션: USE_MOCK_API = false (실제 API 호출)
 */

import type {
  CreateOrderRequest,
  CreateOrderResponse,
  UpdateOrderRequest,
  UpdateOrderResponse,
  ApproveMatchingRequest,
  ApproveMatchingResponse,
  DesignatedOrderResponseRequest,
  CancelOrderRequest,
  CancelResponseRequest,
  UpdateWorkDaysRequest,
  SaveWorkConfirmationRequest,
  GetOrdersResponse,
  GetMyOrdersResponse,
  GetNotificationsResponse,
  OrderFilter,
  OrderSort,
  ApiResponse,
  RegisteredOrder,
  MyOrder,
  Notification,
} from "@/lib/types/order"

// =====================================================
// 설정
// =====================================================

const USE_MOCK_API = true  // true: 로컬 store 사용, false: 실제 API 호출
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api"

// =====================================================
// HTTP 클라이언트 (백엔드 연동 시 사용)
// =====================================================

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  if (USE_MOCK_API) {
    // Mock 모드에서는 이 함수가 호출되지 않음
    throw new Error("Mock mode - use local store instead")
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        // TODO: 인증 토큰 추가
        // "Authorization": `Bearer ${getAuthToken()}`,
        ...options.headers,
      },
    })

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        error: data.message || `HTTP ${response.status}`,
      }
    }

    return {
      success: true,
      data,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Network error",
    }
  }
}

// =====================================================
// 발주 API
// =====================================================

export const OrderAPI = {
  /**
   * 발주 등록
   * POST /api/orders
   */
  async createOrder(request: CreateOrderRequest): Promise<CreateOrderResponse> {
    if (USE_MOCK_API) {
      // Mock: 로컬 store 사용
      const { useOrderStore } = await import("@/lib/order-store")
      const orderId = useOrderStore.getState().registerOrder(request as any)
      return { success: true, orderId }
    }

    const response = await apiRequest<{ orderId: string }>("/orders", {
      method: "POST",
      body: JSON.stringify(request),
    })
    return {
      success: response.success,
      orderId: response.data?.orderId,
      error: response.error,
    }
  },

  /**
   * 발주 수정
   * PATCH /api/orders/:orderId
   */
  async updateOrder(request: UpdateOrderRequest): Promise<UpdateOrderResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      const success = useOrderStore.getState().updateOrder(request.orderId, request.updates as any)
      return { success }
    }

    const response = await apiRequest(`/orders/${request.orderId}`, {
      method: "PATCH",
      body: JSON.stringify(request.updates),
    })
    return { success: response.success, error: response.error }
  },

  /**
   * 발주 취소
   * DELETE /api/orders/:orderId
   */
  async cancelOrder(orderId: string): Promise<UpdateOrderResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      const success = useOrderStore.getState().cancelOrder(orderId)
      return { success }
    }

    const response = await apiRequest(`/orders/${orderId}`, {
      method: "DELETE",
    })
    return { success: response.success, error: response.error }
  },

  /**
   * 발주 목록 조회
   * GET /api/orders
   */
  async getOrders(
    filter?: OrderFilter,
    sort?: OrderSort,
    page = 1,
    pageSize = 20
  ): Promise<GetOrdersResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      const orders = useOrderStore.getState().registeredOrders
      return {
        orders,
        total: orders.length,
        page,
        pageSize,
      }
    }

    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      ...(filter && { filter: JSON.stringify(filter) }),
      ...(sort && { sort: JSON.stringify(sort) }),
    })

    const response = await apiRequest<GetOrdersResponse>(`/orders?${params}`)
    return response.data || { orders: [], total: 0, page, pageSize }
  },

  /**
   * 발주 상세 조회
   * GET /api/orders/:orderId
   */
  async getOrder(orderId: string): Promise<RegisteredOrder | null> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      return useOrderStore.getState().registeredOrders.find(o => o.id === orderId) || null
    }

    const response = await apiRequest<RegisteredOrder>(`/orders/${orderId}`)
    return response.data || null
  },
}

// =====================================================
// 매칭/수주 API
// =====================================================

export const MatchingAPI = {
  /**
   * 매칭 승인 (수주하기)
   * POST /api/matching/approve
   */
  async approveMatching(request: ApproveMatchingRequest): Promise<ApproveMatchingResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      const result = useOrderStore.getState().approveMatching(request.orderId)
      return result
    }

    const response = await apiRequest<ApproveMatchingResponse>("/matching/approve", {
      method: "POST",
      body: JSON.stringify(request),
    })
    return response.data || { success: false, error: response.error }
  },

  /**
   * 지정발주 응답 (수락/거절/전체발주 전환)
   * POST /api/matching/designated-response
   */
  async respondToDesignatedOrder(
    request: DesignatedOrderResponseRequest
  ): Promise<UpdateOrderResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      const store = useOrderStore.getState()
      
      if (request.response === "accept") {
        const result = store.approveMatching(request.orderId)
        store.markNotificationRead(request.notificationId)
        return { success: result.success, error: result.error }
      } else if (request.response === "reject") {
        store.updateOrder(request.orderId, { matchingStatus: "expired" })
        store.markNotificationRead(request.notificationId)
        return { success: true }
      } else {
        // convert_to_normal
        store.updateOrder(request.orderId, {
          isDesignated: false,
          orderType: "normal",
          designatedTo: undefined,
          designatedUser: undefined,
        })
        store.markNotificationRead(request.notificationId)
        return { success: true }
      }
    }

    const response = await apiRequest("/matching/designated-response", {
      method: "POST",
      body: JSON.stringify(request),
    })
    return { success: response.success, error: response.error }
  },

  /**
   * 내 작업 목록 조회
   * GET /api/my-orders
   */
  async getMyOrders(): Promise<GetMyOrdersResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      const orders = useOrderStore.getState().myOrders
      return { orders, total: orders.length }
    }

    const response = await apiRequest<GetMyOrdersResponse>("/my-orders")
    return response.data || { orders: [], total: 0 }
  },

  /**
   * 내 작업 상세 조회
   * GET /api/my-orders/:orderId
   */
  async getMyOrder(orderId: string): Promise<MyOrder | null> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      return useOrderStore.getState().myOrders.find(o => o.id === orderId) || null
    }

    const response = await apiRequest<MyOrder>(`/my-orders/${orderId}`)
    return response.data || null
  },
}

// =====================================================
// 취소 API
// =====================================================

export const CancelAPI = {
  /**
   * 취소 요청 (발주자에게 요청)
   * POST /api/cancel/request
   */
  async requestCancel(request: CancelOrderRequest): Promise<UpdateOrderResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      
      if (request.cancelType === "direct") {
        useOrderStore.getState().directCancel(request.orderId)
      } else {
        useOrderStore.getState().requestCancelToOrderer(request.orderId)
      }
      return { success: true }
    }

    const response = await apiRequest("/cancel/request", {
      method: "POST",
      body: JSON.stringify(request),
    })
    return { success: response.success, error: response.error }
  },

  /**
   * 취소 요청 응답 (발주자)
   * POST /api/cancel/response
   */
  async respondToCancel(request: CancelResponseRequest): Promise<UpdateOrderResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      useOrderStore.getState().ordererResponse(request.orderId, request.response)
      return { success: true }
    }

    const response = await apiRequest("/cancel/response", {
      method: "POST",
      body: JSON.stringify(request),
    })
    return { success: response.success, error: response.error }
  },
}

// =====================================================
// 작업 API
// =====================================================

export const WorkAPI = {
  /**
   * 작업일 업데이트
   * PATCH /api/work/:orderId/days
   */
  async updateWorkDays(request: UpdateWorkDaysRequest): Promise<UpdateOrderResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      useOrderStore.getState().updateWorkDays(request.orderId, request.workDays)
      return { success: true }
    }

    const response = await apiRequest(`/work/${request.orderId}/days`, {
      method: "PATCH",
      body: JSON.stringify({ workDays: request.workDays }),
    })
    return { success: response.success, error: response.error }
  },

  /**
   * 작업확인서 저장
   * POST /api/work/:orderId/confirmation
   */
  async saveWorkConfirmation(request: SaveWorkConfirmationRequest): Promise<UpdateOrderResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      useOrderStore.getState().updateWorkDayConfirmation(
        request.orderId,
        request.workDayId,
        request.confirmation
      )
      return { success: true }
    }

    const response = await apiRequest(`/work/${request.orderId}/confirmation`, {
      method: "POST",
      body: JSON.stringify(request),
    })
    return { success: response.success, error: response.error }
  },

  /**
   * 작업 완료
   * POST /api/work/:orderId/complete
   */
  async completeOrder(orderId: string): Promise<UpdateOrderResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      useOrderStore.getState().completeOrder(orderId)
      return { success: true }
    }

    const response = await apiRequest(`/work/${orderId}/complete`, {
      method: "POST",
    })
    return { success: response.success, error: response.error }
  },

  /**
   * 사진 저장
   * POST /api/work/:orderId/photos
   */
  async savePhotos(
    orderId: string,
    workDayId: string,
    type: "arrival" | "work",
    photos: string[]
  ): Promise<UpdateOrderResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      useOrderStore.getState().savePhotos(orderId, workDayId, type, photos)
      return { success: true }
    }

    const response = await apiRequest(`/work/${orderId}/photos`, {
      method: "POST",
      body: JSON.stringify({ workDayId, type, photos }),
    })
    return { success: response.success, error: response.error }
  },
}

// =====================================================
// 알림 API
// =====================================================

export const NotificationAPI = {
  /**
   * 알림 목록 조회
   * GET /api/notifications
   */
  async getNotifications(): Promise<GetNotificationsResponse> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      const notifications = useOrderStore.getState().notifications
      const unreadCount = notifications.filter(n => !n.isRead).length
      return { notifications, unreadCount }
    }

    const response = await apiRequest<GetNotificationsResponse>("/notifications")
    return response.data || { notifications: [], unreadCount: 0 }
  },

  /**
   * 알림 읽음 처리
   * PATCH /api/notifications/:id/read
   */
  async markAsRead(id: string): Promise<void> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      useOrderStore.getState().markNotificationRead(id)
      return
    }

    await apiRequest(`/notifications/${id}/read`, { method: "PATCH" })
  },

  /**
   * 모든 알림 읽음 처리
   * PATCH /api/notifications/read-all
   */
  async markAllAsRead(): Promise<void> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      useOrderStore.getState().markAllNotificationsRead()
      return
    }

    await apiRequest("/notifications/read-all", { method: "PATCH" })
  },

  /**
   * 알림 삭제
   * DELETE /api/notifications/:id
   */
  async removeNotification(id: string): Promise<void> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      useOrderStore.getState().removeNotification(id)
      return
    }

    await apiRequest(`/notifications/${id}`, { method: "DELETE" })
  },
}

// =====================================================
// 포인트 API
// =====================================================

export const PointAPI = {
  /**
   * 포인트 조회
   * GET /api/points
   */
  async getPoints(): Promise<number> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      return useOrderStore.getState().userCashPoints
    }

    const response = await apiRequest<{ points: number }>("/points")
    return response.data?.points || 0
  },

  /**
   * 포인트 차감
   * POST /api/points/deduct
   */
  async deductPoints(amount: number): Promise<boolean> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      return useOrderStore.getState().deductPoints(amount)
    }

    const response = await apiRequest<{ success: boolean }>("/points/deduct", {
      method: "POST",
      body: JSON.stringify({ amount }),
    })
    return response.data?.success || false
  },

  /**
   * 포인트 충전
   * POST /api/points/charge
   */
  async chargePoints(amount: number): Promise<void> {
    if (USE_MOCK_API) {
      const { useOrderStore } = await import("@/lib/order-store")
      useOrderStore.getState().chargePoints(amount)
      return
    }

    await apiRequest("/points/charge", {
      method: "POST",
      body: JSON.stringify({ amount }),
    })
  },
}

// =====================================================
// 통합 API 객체 (편의를 위해)
// =====================================================

export const api = {
  order: OrderAPI,
  matching: MatchingAPI,
  cancel: CancelAPI,
  work: WorkAPI,
  notification: NotificationAPI,
  point: PointAPI,
}

export default api
