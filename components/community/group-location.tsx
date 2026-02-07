"use client"

import React, { useEffect, useRef, useState } from "react"
import { Switch } from "@/components/ui/switch"
import { ChevronLeft } from "lucide-react"
import { useGroupStore, type Group, type GroupMemberLocation } from "@/lib/group-store"

interface GroupLocationProps {
  group: Group
  onBack: () => void
  globalLocationEnabled: boolean
  locationEnabled: Record<string, boolean>
  setLocationEnabled: (val: Record<string, boolean>) => void
}

// 서울/경기 중심 좌표
const SEOUL_CENTER: [number, number] = [37.50, 126.98]

function MemberMapView({ members, groupName }: { members: GroupMemberLocation[]; groupName: string }) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const markersRef = useRef<L.Marker[]>([])
  const [leafletReady, setLeafletReady] = useState(false)

  // Leaflet 로드
  useEffect(() => {
    // CSS
    if (!document.querySelector('link[href*="leaflet"]')) {
      const link = document.createElement("link")
      link.rel = "stylesheet"
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      document.head.appendChild(link)
    }

    // JS
    if ((window as unknown as Record<string, unknown>).L) {
      setLeafletReady(true)
      return
    }

    if (document.querySelector('script[src*="leaflet"]')) {
      const interval = setInterval(() => {
        if ((window as unknown as Record<string, unknown>).L) {
          clearInterval(interval)
          setLeafletReady(true)
        }
      }, 50)
      return () => clearInterval(interval)
    }

    const script = document.createElement("script")
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
    script.onload = () => setLeafletReady(true)
    document.head.appendChild(script)
  }, [])

  // 지도 초기화 (한 번만)
  useEffect(() => {
    if (!leafletReady || !mapRef.current || mapInstanceRef.current) return

    const L = (window as unknown as { L: typeof import("leaflet") }).L

    const map = L.map(mapRef.current, {
      center: SEOUL_CENTER,
      zoom: 10,
      minZoom: 7,
      maxZoom: 18,
      dragging: true,
      touchZoom: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      boxZoom: true,
      zoomControl: true,
    })

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map)

    mapInstanceRef.current = map

    // 리사이즈 대응
    setTimeout(() => map.invalidateSize(), 100)

    return () => {
      map.remove()
      mapInstanceRef.current = null
    }
  }, [leafletReady])

  // 마커 업데이트 (멤버 변경 시)
  useEffect(() => {
    if (!leafletReady || !mapInstanceRef.current) return

    const L = (window as unknown as { L: typeof import("leaflet") }).L
    const map = mapInstanceRef.current

    // 기존 마커 제거
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []

    if (members.length === 0) {
      map.setView(SEOUL_CENTER, 10)
      return
    }

    // 마커 추가
    const bounds = L.latLngBounds([])

    members.forEach((member) => {
      const icon = L.divIcon({
        className: "",
        html: `<div style="
          display:flex; flex-direction:column; align-items:center;
        ">
          <div style="
            width:32px; height:32px; border-radius:50%;
            background:#2563eb; border:2px solid white;
            box-shadow:0 2px 6px rgba(0,0,0,0.3);
            display:flex; align-items:center; justify-content:center;
            color:white; font-weight:bold; font-size:13px;
          ">${member.avatar}</div>
          <div style="
            margin-top:2px; background:rgba(0,0,0,0.7); color:white;
            padding:1px 5px; border-radius:3px; font-size:10px;
            white-space:nowrap; max-width:80px; overflow:hidden; text-overflow:ellipsis;
          ">${member.nickname}</div>
        </div>`,
        iconSize: [32, 50],
        iconAnchor: [16, 32],
      })

      const marker = L.marker([member.latitude, member.longitude], { icon })
        .addTo(map)
        .bindPopup(`
          <div style="text-align:center; min-width:100px;">
            <strong>${member.nickname}</strong><br/>
            <span style="font-size:11px;color:#666;">
              ${new Date(member.lastUpdatedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })} 업데이트
            </span>
          </div>
        `)

      markersRef.current.push(marker)
      bounds.extend([member.latitude, member.longitude])
    })

    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 })
  }, [leafletReady, members])

  return <div ref={mapRef} className="w-full h-full" style={{ zIndex: 0 }} />
}

export function GroupLocation({ group, onBack, globalLocationEnabled, locationEnabled, setLocationEnabled }: GroupLocationProps) {
  const { locations } = useGroupStore()

  const isGroupEnabled = locationEnabled[group.id] || false
  const isLocationEnabled = globalLocationEnabled && isGroupEnabled
  const sharingMembers = isLocationEnabled
    ? locations.filter((m) => m.groupId === group.id && m.isSharing)
    : []

  console.log("[v0] GroupLocation debug:", {
    groupId: group.id,
    globalLocationEnabled,
    isGroupEnabled,
    isLocationEnabled,
    totalLocations: locations.length,
    groupLocations: locations.filter((m) => m.groupId === group.id).length,
    sharingMembers: sharingMembers.length,
    locationEnabled,
  })

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
        <button onClick={onBack}>
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-semibold text-lg">{group.name} 회원 위치</h1>
      </header>

      {/* Map area */}
      <div className="flex-1 relative bg-muted">
        {isLocationEnabled ? (
          <MemberMapView members={sharingMembers} groupName={group.name} />
        ) : (
          <>
            <MemberMapView members={[]} groupName={group.name} />
            <div className="absolute inset-0 bg-black/30 flex items-center justify-center z-[500]">
              <div className="bg-card p-5 rounded-lg text-center shadow-lg mx-4">
                <p className="font-semibold mb-2">위치 공유가 비활성화되어 있습니다</p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {"모임방 설정 > 위치 설정에서"}<br />
                  전체 위치 설정과 해당 카페의<br />
                  위치 공유를 활성화해주세요.
                </p>
              </div>
            </div>
          </>
        )}

        <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-card/90 backdrop-blur-sm px-3 py-1 rounded-full shadow text-sm z-[1000]">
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
              checked={isGroupEnabled}
              onCheckedChange={(checked) => {
                setLocationEnabled({ ...locationEnabled, [group.id]: checked })
              }}
              disabled={!globalLocationEnabled}
            />
          </div>
        </div>
        {!globalLocationEnabled && (
          <p className="text-xs text-destructive mt-2">전체 위치 설정이 OFF 상태입니다. 내모임방 설정에서 활성화해주세요.</p>
        )}
      </div>
    </div>
  )
}
