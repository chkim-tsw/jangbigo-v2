"use client"

import React from "react"
import { Switch } from "@/components/ui/switch"
import { ChevronLeft } from "lucide-react"
import { useGroupStore, type Group } from "@/lib/group-store"

interface GroupLocationProps {
  group: Group
  onBack: () => void
  globalLocationEnabled: boolean
  locationEnabled: Record<string, boolean>
  setLocationEnabled: (val: Record<string, boolean>) => void
}

export function GroupLocation({ group, onBack, globalLocationEnabled, locationEnabled, setLocationEnabled }: GroupLocationProps) {
  const { locations } = useGroupStore()

  const isLocationEnabled = globalLocationEnabled && (locationEnabled[group.id] || false)
  const sharingMembers = isLocationEnabled ? locations.filter((m) => m.groupId === group.id && m.isSharing) : []

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center px-4 py-3 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-xl">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">{group.name} 회원 위치</h1>
        </div>
      </header>

      {/* Map area */}
      <div className="flex-1 relative bg-muted">
        <iframe
          src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d25299.82451892!2d127.08!3d37.4!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMzfCsDI0JzAwLjAiTiAxMjfCsDA0JzQ4LjAiRQ!5e0!3m2!1sko!2skr!4v1"
          width="100%"
          height="100%"
          style={{ border: 0 }}
          allowFullScreen
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          title="회원 위치 지도"
        />

        {!isLocationEnabled && (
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
        )}

        {isLocationEnabled && (
          <div className="absolute inset-0 pointer-events-none">
            {sharingMembers.map((member, idx) => (
              <div
                key={member.id}
                className="absolute pointer-events-auto"
                style={{ left: `${20 + idx * 15}%`, top: `${30 + idx * 10}%` }}
              >
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-primary border-2 border-white shadow-lg flex items-center justify-center text-white font-bold text-sm">
                    {member.avatar}
                  </div>
                  <div className="absolute -bottom-1 left-1/2 transform -translate-x-1/2">
                    <div className="w-0 h-0 border-l-4 border-r-4 border-t-[6px] border-l-transparent border-r-transparent border-t-primary" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-white/90 px-3 py-1 rounded-full shadow text-sm">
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
