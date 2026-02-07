"use client"

import { useEffect, useRef, useCallback } from "react"
import { useAuthStore } from "@/lib/auth-store"
import { useGroupStore } from "@/lib/group-store"

// 한국 영역 경계 (대략)
const KOREA_BOUNDS = {
  minLat: 33.0,
  maxLat: 39.0,
  minLng: 124.0,
  maxLng: 132.0,
}

function isInKorea(lat: number, lng: number): boolean {
  return (
    lat >= KOREA_BOUNDS.minLat &&
    lat <= KOREA_BOUNDS.maxLat &&
    lng >= KOREA_BOUNDS.minLng &&
    lng <= KOREA_BOUNDS.maxLng
  )
}

/**
 * 앱 시작 시 사용자 GPS를 조회하여 가입한 모임방에 위치를 저장합니다.
 * - 한국 내 위치만 저장 (해외 무시)
 * - 5분마다 위치 갱신
 */
export function useGpsTracker() {
  const user = useAuthStore((s) => s.user)
  const { myGroups, updateMemberLocation } = useGroupStore()
  const watchIdRef = useRef<number | null>(null)

  const updateLocation = useCallback(
    (position: GeolocationPosition) => {
      const { latitude, longitude } = position.coords

      // 한국 밖이면 무시
      if (!isInKorea(latitude, longitude)) return
      if (!user) return

      // 가입한 모든 모임방에 위치 업데이트
      const joinedGroups = myGroups.filter(
        (g) => g.leaderId === user.id || g.members?.some((m) => m.memberId === user.id)
      )

      joinedGroups.forEach((group) => {
        const nickname = user.nickname || user.name || "나"
        const avatar = nickname.charAt(0)
        updateMemberLocation(group.id, user.id, nickname, avatar, latitude, longitude)
      })
    },
    [user, myGroups, updateMemberLocation]
  )

  useEffect(() => {
    if (!user) return
    if (!navigator.geolocation) return

    // 즉시 한 번 조회
    navigator.geolocation.getCurrentPosition(updateLocation, () => {
      // 위치 권한 거부 시 무시
    }, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 60000,
    })

    // 위치 변경 감시 (이동 시 자동 업데이트)
    watchIdRef.current = navigator.geolocation.watchPosition(updateLocation, () => {
      // 에러 무시
    }, {
      enableHighAccuracy: false,
      timeout: 15000,
      maximumAge: 300000, // 5분 캐시
    })

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current)
        watchIdRef.current = null
      }
    }
  }, [user, updateLocation])
}
