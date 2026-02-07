/**
 * 알림 API
 * 
 * 사용자별 알림 조회, 읽음 처리, 삭제 등을 처리합니다.
 */

import { NextRequest, NextResponse } from "next/server"

// 알림 데이터 저장소 (실제 환경에서는 DB 사용)
// 클라이언트의 useNotificationStore와 동기화됨
let notificationStore: Record<string, any[]> = {}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get("userId")
  const type = searchParams.get("type")
  const orderId = searchParams.get("orderId")
  const unreadOnly = searchParams.get("unreadOnly") === "true"
  const stats = searchParams.get("stats") === "true"
  
  if (!userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 })
  }
  
  const userNotifications = notificationStore[userId] || []
  
  // 통계 요청
  if (stats) {
    const byType: Record<string, number> = {}
    userNotifications.forEach((n) => {
      byType[n.type] = (byType[n.type] || 0) + 1
    })
    
    return NextResponse.json({
      total: userNotifications.length,
      unread: userNotifications.filter((n) => !n.isRead).length,
      byType,
    })
  }
  
  let filtered = userNotifications
  
  // 타입 필터
  if (type) {
    filtered = filtered.filter((n) => n.type === type)
  }
  
  // 주문 필터
  if (orderId) {
    filtered = filtered.filter((n) => n.orderId === orderId)
  }
  
  // 읽지 않은 알림만
  if (unreadOnly) {
    filtered = filtered.filter((n) => !n.isRead)
  }
  
  return NextResponse.json({
    notifications: filtered,
    total: filtered.length,
    unreadCount: filtered.filter((n) => !n.isRead).length,
  })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, userId, notification, notificationId } = body
    
    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 })
    }
    
    switch (action) {
      case "add": {
        // 알림 추가
        if (!notification) {
          return NextResponse.json({ error: "notification is required" }, { status: 400 })
        }
        
        const newNotification = {
          ...notification,
          id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date().toISOString(),
          isRead: false,
          recipientId: userId,
        }
        
        if (!notificationStore[userId]) {
          notificationStore[userId] = []
        }
        notificationStore[userId].unshift(newNotification)
        
        return NextResponse.json({
          success: true,
          notification: newNotification,
        })
      }
      
      case "markRead": {
        // 읽음 처리
        if (!notificationId) {
          return NextResponse.json({ error: "notificationId is required" }, { status: 400 })
        }
        
        if (notificationStore[userId]) {
          notificationStore[userId] = notificationStore[userId].map((n) =>
            n.id === notificationId ? { ...n, isRead: true } : n
          )
        }
        
        return NextResponse.json({ success: true })
      }
      
      case "markAllRead": {
        // 모든 알림 읽음 처리
        if (notificationStore[userId]) {
          notificationStore[userId] = notificationStore[userId].map((n) => ({
            ...n,
            isRead: true,
          }))
        }
        
        return NextResponse.json({ success: true })
      }
      
      case "delete": {
        // 알림 삭제
        if (!notificationId) {
          return NextResponse.json({ error: "notificationId is required" }, { status: 400 })
        }
        
        if (notificationStore[userId]) {
          notificationStore[userId] = notificationStore[userId].filter(
            (n) => n.id !== notificationId
          )
        }
        
        return NextResponse.json({ success: true })
      }
      
      case "clearAll": {
        // 전체 삭제
        notificationStore[userId] = []
        return NextResponse.json({ success: true })
      }
      
      case "sync": {
        // 클라이언트 스토어와 동기화
        const { notifications } = body
        if (notifications) {
          notificationStore[userId] = notifications
        }
        return NextResponse.json({ success: true })
      }
      
      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }
  } catch (error) {
    console.error("Notification API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
