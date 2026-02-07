"use client"

import React, { useEffect, useRef } from "react"
import { Switch } from "@/components/ui/switch"
import { ChevronLeft, Maximize2 } from "lucide-react"
import { useGroupStore, type Group, type GroupMemberLocation } from "@/lib/group-store"

interface GroupLocationProps {
  group: Group
  onBack: () => void
  globalLocationEnabled: boolean
  locationEnabled: Record<string, boolean>
  setLocationEnabled: (val: Record<string, boolean>) => void
}

// 한국 영역 바운드
const KOREA_CENTER: [number, number] = [37.5, 127.0]
const KOREA_BOUNDS: [[number, number], [number, number]] = [[33.0, 124.0], [39.0, 132.0]]

function MemberMapView({ members, groupName }: { members: GroupMemberLocation[]; groupName: string }) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const markersRef = useRef<L.Marker[]>([])

  useEffect(() => {
    if (!mapRef.current) return

    // Leaflet CSS
    if (!document.querySelector('link[href*="leaflet"]')) {
      const link = document.createElement("link")
      link.rel = "stylesheet"
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      document.head.appendChild(link)
    }

    // Leaflet JS
    const loadLeaflet = (): Promise<typeof L> => {
      if (typeof window !== "undefined" && (window as unknown as Record<string, unknown>).L) {
        return Promise.resolve((window as unknown as { L: typeof L }).L)
      }
      return new Promise((resolve) => {
        if (document.querySelector('script[src*="leaflet"]')) {
          const interval = setInterval(() => {
            if ((window as unknown as Record<string, unknown>).L) {
              clearInterval(interval)
              resolve((window as unknown as { L: typeof L }).L)
            }
          }, 50)
          return
        }
        const script = document.createElement("script")
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
        script.onload = () => resolve((window as unknown as { L: typeof L }).L)
        document.head.appendChild(script)
      })
    }

    loadLeaflet().then((L) => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
      }

      const map = L.map(mapRef.current!, {
        center: KOREA_CENTER,
        zoom: 10,
        maxBounds: KOREA_BOUNDS,
        maxBoundsViscosity: 1.0,
        minZoom: 7,
        maxZoom: 18,
      })

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map)

      mapInstanceRef.current = map

      // 멤버 마커 추가
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []

      if (members.length > 0) {
        const bounds = L.latLngBounds(members.map((m) => [m.latitude, m.longitude]))

        members.forEach((member) => {
          const icon = L.divIcon({
            className: "custom-marker",
            html: `<div style="
              width: 36px; height: 36px;
              border-radius: 50%;
              background: #2563eb;
              border: 3px solid white;
              box-shadow: 0 2px 8px rgba(0,0,0,0.3);
              display: flex; align-items: center; justify-content: center;
              color: white; font-weight: bold; font-size: 14px;
              position: relative;
            ">${member.avatar}</div>
            <div style="
              position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%);
              background: rgba(0,0,0,0.75); color: white;
              padding: 2px 6px; border-radius: 4px; font-size: 11px;
              white-space: nowrap;
            ">${member.nickname}</div>`,
            iconSize: [36, 56],
            iconAnchor: [18, 36],
          })

          const marker = L.marker([member.latitude, member.longitude], { icon })
            .addTo(map)
            .bindPopup(`
              <div style="text-align:center; min-width:120px;">
                <strong>${member.nickname}</strong><br/>
                <span style="font-size:12px;color:#666;">
                  ${new Date(member.lastUpdatedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })} 업데이트
                </span>
              </div>
            `)

          markersRef.current.push(marker)
        })

        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 12 })
      }
    })

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [members])

  return <div ref={mapRef} className="w-full h-full" />
}

export function GroupLocation({ group, onBack, globalLocationEnabled, locationEnabled, setLocationEnabled }: GroupLocationProps) {
  const { locations } = useGroupStore()

  const isLocationEnabled = globalLocationEnabled && (locationEnabled[group.id] || false)
  const sharingMembers = isLocationEnabled ? locations.filter((m) => m.groupId === group.id && m.isSharing) : []

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-xl">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">{group.name} 회원 위치</h1>
        </div>
      </header>

      {/* Map area */}
      <div className="flex-1 relative bg-muted">
        {isLocationEnabled ? (
          <MemberMapView members={sharingMembers} groupName={group.name} />
        ) : (
          <>
            {/* 비활성 상태일 때도 빈 지도 표시 */}
            <MemberMapView members={[]} groupName={group.name} />
            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
              <div className="bg-card p-4 rounded-lg text-center shadow-lg">
                <p className="font-medium mb-2">위치 공유가 비활성화되어 있습니다</p>
                <p className="text-sm text-muted-foreground">
                  {"모임방 설정 > 위치 설정에서"}
                  <br />
                  전체 위치 설정과 해당 카페의
                  <br />
                  위치 공유를 활성화해주세요.
                </p>
              </div>
            </div>
          </>
        )}

        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-card/90 px-3 py-1 rounded-full shadow text-sm z-[1000]">
          {new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>

      {/* Bottom info bar */}
      <div className="bg-card border-t border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">위치공유 회원</span>
            <span className="font-semibold text-primary">{sharingMembers.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">위치 공유중</span>
            <Switch
              checked={locationEnabled[group.id] || false}
              onCheckedChange={(checked) => {
                setLocationEnabled({ ...locationEnabled, [group.id]: checked })
              }}
              disabled={!globalLocationEnabled}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-2">{"* 위치 공유는 08:00 ~ 15:00 사이에만 가능합니다."}</p>
        {!globalLocationEnabled && (
          <p className="text-xs text-red-500 mt-1">전체 위치 설정이 OFF 상태입니다. 설정에서 활성화해주세요.</p>
        )}
      </div>
    </div>
  )
}
