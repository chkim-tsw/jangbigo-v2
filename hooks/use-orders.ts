"use client"

import useSWR from "swr"
import { apiPost, apiPut, apiDelete } from "@/lib/api/client"
import { useAuthStore } from "@/lib/auth-store"

// ==================== Types ====================

interface Order {
  id: string
  orderNumber: string
  ordererId: string
  ordererName: string
  equipmentType: string
  equipment: string | null
  boomLength: number | null
  workDate: string
  workTime: string | null
  workDuration: string | null
  location: string
  locationDetail: string | null
  totalPrice: number
  priceTier: string | null
  fee: number
  status: string
  matchingStatus: string | null
  groupId: string | null
  isGroupOrder: boolean
  contractorId: string | null
  contractorName: string | null
  registeredAt: string
  matchedAt: string | null
}

interface WorkDay {
  id: string
  orderId: string
  dayNumber: number
  workDate: string
  status: string
  startTime: string | null
  endTime: string | null
  actualHours: number | null
}

interface ActivityLog {
  id: string
  orderId: string
  action: string
  performedBy: string
  details: unknown
  createdAt: string
}

interface Notification {
  id: string
  userId: string
  type: string
  title: string
  message: string
  isRead: boolean
  orderId: string | null
  groupId: string | null
  createdAt: string
}

// ==================== Read Hooks ====================

export function useOrders(filters?: {
  status?: string
  equipmentType?: string
  groupId?: string
  my?: boolean
}) {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const params = new URLSearchParams()
  if (filters?.status) params.set("status", filters.status)
  if (filters?.equipmentType) params.set("equipmentType", filters.equipmentType)
  if (filters?.groupId) params.set("groupId", filters.groupId)
  if (filters?.my) params.set("my", "true")
  const query = params.toString()

  const { data, error, isLoading, mutate } = useSWR<{ orders: Order[] }>(
    isLoggedIn ? `/api/orders${query ? `?${query}` : ""}` : null
  )
  return { orders: data?.orders ?? [], isLoading, error, mutate }
}

export function useMyOrders(role?: "contractor" | "orderer") {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const query = role ? `?role=${role}` : ""
  const { data, error, isLoading, mutate } = useSWR<{ orders: Order[] }>(
    isLoggedIn ? `/api/my-orders${query}` : null
  )
  return { orders: data?.orders ?? [], isLoading, error, mutate }
}

export function useOrderDetail(orderId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<{
    order: Order
    workDays: WorkDay[]
    activityLogs: ActivityLog[]
  }>(orderId ? `/api/orders/${orderId}` : null)
  return {
    order: data?.order ?? null,
    workDays: data?.workDays ?? [],
    activityLogs: data?.activityLogs ?? [],
    isLoading,
    error,
    mutate,
  }
}

export function useNotifications() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn)
  const { data, error, isLoading, mutate } = useSWR<{ notifications: Notification[] }>(
    isLoggedIn ? "/api/notifications" : null
  )
  const notifications = data?.notifications ?? []
  return {
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
    isLoading,
    error,
    mutate,
  }
}

// ==================== Mutation Hook ====================

export function useOrderActions() {
  const { mutate: mutateOrders } = useOrders()
  const { mutate: mutateMyOrders } = useMyOrders()
  const { mutate: mutateNotifications } = useNotifications()

  return {
    // Order lifecycle
    registerOrder: async (data: Record<string, unknown>) => {
      const result = await apiPost<{ order: Order }>("/api/orders", data)
      mutateOrders()
      return result.order
    },

    updateOrder: async (orderId: string, data: Record<string, unknown>) => {
      const result = await apiPut<{ order: Order }>(`/api/orders/${orderId}`, data)
      mutateOrders()
      mutateMyOrders()
      return result.order
    },

    cancelOrder: async (orderId: string) => {
      await apiDelete(`/api/orders/${orderId}`)
      mutateOrders()
      mutateMyOrders()
    },

    // Matching
    matchOrder: async (orderId: string, contractorName?: string) => {
      const result = await apiPost(`/api/orders/${orderId}/match`, { contractorName })
      mutateOrders()
      mutateMyOrders()
      return result
    },

    cancelRequest: async (orderId: string, type: "direct" | "request") => {
      await apiPost(`/api/orders/${orderId}/cancel`, { type })
      mutateOrders()
      mutateMyOrders()
      mutateNotifications()
    },

    respondToCancel: async (orderId: string, response: "approve" | "reject" | "auto_reorder") => {
      await apiPost(`/api/orders/${orderId}/respond`, { response })
      mutateOrders()
      mutateMyOrders()
      mutateNotifications()
    },

    expandToPublic: async (orderId: string) => {
      await apiPost(`/api/orders/${orderId}/expand-public`)
      mutateOrders()
    },

    forwardToAlliance: async (orderId: string, targetGroupId: string, targetGroupName: string) => {
      await apiPost(`/api/orders/${orderId}/forward-alliance`, { targetGroupId, targetGroupName })
      mutateOrders()
    },

    // Work days
    addWorkDay: async (orderId: string, data: Record<string, unknown>) => {
      await apiPost(`/api/my-orders/${orderId}/work-days`, data)
      mutateMyOrders()
    },

    updateWorkDay: async (orderId: string, workDayId: string, data: Record<string, unknown>) => {
      await apiPut(`/api/my-orders/${orderId}/work-days/${workDayId}`, data)
      mutateMyOrders()
    },

    deleteWorkDay: async (orderId: string, workDayId: string) => {
      await apiDelete(`/api/my-orders/${orderId}/work-days/${workDayId}`)
      mutateMyOrders()
    },

    saveConfirmation: async (orderId: string, workDayId: string, data: Record<string, unknown>) => {
      await apiPost(`/api/my-orders/${orderId}/work-days/${workDayId}/confirmation`, data)
      mutateMyOrders()
    },

    savePhotos: async (orderId: string, workDayId: string, photos: Record<string, unknown>[]) => {
      await apiPost(`/api/my-orders/${orderId}/work-days/${workDayId}/photos`, { photos })
      mutateMyOrders()
    },

    completeOrder: async (orderId: string) => {
      await apiPost(`/api/my-orders/${orderId}/complete`)
      mutateOrders()
      mutateMyOrders()
    },

    // Notifications
    markNotificationRead: async (notificationId: string) => {
      await apiPost(`/api/notifications/${notificationId}/read`)
      mutateNotifications()
    },

    markAllNotificationsRead: async () => {
      await apiPost("/api/notifications/read-all")
      mutateNotifications()
    },
  }
}
