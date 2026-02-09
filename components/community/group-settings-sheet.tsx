"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { ChevronLeft, X } from "lucide-react"
import { useMyGroups, useGroupActions } from "@/hooks/use-groups"
import { useAuthStore } from "@/lib/auth-store"

const ATTENDANCE_OPTIONS = [
  { value: "available", label: "출근 가능" },
  { value: "unavailable", label: "출근 불가" },
  { value: "half_day", label: "반차" },
  { value: "vacation", label: "휴가" },
]

interface GroupSettingsSheetProps {
  onBack: () => void
  globalLocationEnabled: boolean
  setGlobalLocationEnabled: (val: boolean) => void
  locationEnabled: Record<string, boolean>
  setLocationEnabled: (val: Record<string, boolean>) => void
}

export function GroupSettingsSheet({
  onBack,
  globalLocationEnabled,
  setGlobalLocationEnabled,
  locationEnabled,
  setLocationEnabled,
}: GroupSettingsSheetProps) {
  const { groups: allMyGroups } = useMyGroups()
  const { updateAttendance } = useGroupActions()
  const user = useAuthStore((s) => s.user)
  const myGroups = allMyGroups.filter((g) =>
    g.leaderId === user?.id
  )

  const [settingsTab, setSettingsTab] = React.useState<"attendance" | "location">("attendance")
  const [showAttendanceSheet, setShowAttendanceSheet] = React.useState(false)
  const [attendanceTargetGroups, setAttendanceTargetGroups] = React.useState<string[]>([])
  const [attendanceStatus, setAttendanceStatus] = React.useState<Record<string, string | undefined>>({})
  const [sentGroups, setSentGroups] = React.useState<string[]>([])
  const [selectedOption, setSelectedOption] = React.useState("")

  const attendanceGroups = myGroups

  const now = new Date()
  const currentHour = now.getHours()
  const isLocationTimeAllowed = currentHour >= 8 && currentHour < 15

  const handleSendAttendance = async (groupIds: string[]) => {
    const newStatus = { ...attendanceStatus }
    for (const id of groupIds) {
      newStatus[id] = selectedOption
      await updateAttendance(id, selectedOption)
    }
    setAttendanceStatus(newStatus)
    setSentGroups([...new Set([...sentGroups, ...groupIds])])
    setShowAttendanceSheet(false)
    setAttendanceTargetGroups([])
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
        <button onClick={onBack} className="text-xl">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-semibold text-lg">내모임방 설정</h1>
      </header>

      <div className="flex border-b border-border bg-card">
        {(["attendance", "location"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setSettingsTab(tab)}
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
              settingsTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground"
            }`}
          >
            {tab === "attendance" ? "점호 설정" : "위치 설정"}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto pb-24">
        {settingsTab === "attendance" ? (
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">가입 카페 목록</h2>
              <Button
                size="sm"
                onClick={() => {
                  setAttendanceTargetGroups(attendanceGroups.map((g) => g.id))
                  setShowAttendanceSheet(true)
                }}
              >
                전체 점호 전송
              </Button>
            </div>

            <div className="space-y-3">
              {attendanceGroups.map((group) => (
                <div key={group.id} className="flex items-center justify-between py-3 border-b border-border">
                  <span className="font-medium">{group.name}</span>
                  {attendanceStatus[group.id] ? (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-primary font-medium">
                        {ATTENDANCE_OPTIONS.find((o) => o.value === attendanceStatus[group.id])?.label}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-500 border-red-300 hover:text-red-600 hover:bg-red-50 h-7 px-2 bg-transparent"
                        onClick={() => {
                          setAttendanceStatus({ ...attendanceStatus, [group.id]: undefined })
                          setSentGroups(sentGroups.filter((id) => id !== group.id))
                        }}
                      >
                        취소
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-transparent"
                      onClick={() => {
                        setAttendanceTargetGroups([group.id])
                        setShowAttendanceSheet(true)
                      }}
                    >
                      점호 전송
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-4">
            <div className="flex items-center justify-between py-3 border-b border-border">
              <span className="font-semibold">전체위치설정</span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{globalLocationEnabled ? "ON" : "OFF"}</span>
                <Switch
                  checked={globalLocationEnabled}
                  onCheckedChange={(checked) => {
                    setGlobalLocationEnabled(checked)
                    const newLocationEnabled: Record<string, boolean> = {}
                    myGroups.forEach((g) => {
                      newLocationEnabled[g.id] = checked
                    })
                    setLocationEnabled(newLocationEnabled)
                  }}
                />
              </div>
            </div>

            {!isLocationTimeAllowed && (
              <p className="text-sm text-red-500 my-3">위치 설정은 8시~15시까지만 허용됩니다.</p>
            )}

            <h3 className="font-semibold mt-4 mb-3">가입 카페 목록</h3>
            <div className="space-y-1">
              {myGroups.map((group) => (
                <div key={group.id} className="flex items-center justify-between py-4 border-b border-border last:border-b-0">
                  <div className="flex items-center gap-3">
                    <div className="w-1 h-6 bg-muted-foreground/30 rounded-full" />
                    <span className="font-medium">{group.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{locationEnabled[group.id] ? "ON" : "OFF"}</span>
                    <Switch
                      checked={locationEnabled[group.id] || false}
                      onCheckedChange={(checked) => setLocationEnabled({ ...locationEnabled, [group.id]: checked })}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showAttendanceSheet && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAttendanceSheet(false)
          }}
        >
          <div className="w-full bg-card rounded-t-2xl">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h2 className="font-semibold">전체 점호전송</h2>
              <button onClick={() => setShowAttendanceSheet(false)}>
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="py-2">
              {ATTENDANCE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  className="flex items-center justify-between w-full px-4 py-4 border-b border-border last:border-b-0 hover:bg-muted/50 transition-colors text-left"
                  onClick={() => {
                    setSelectedOption(option.value)
                    handleSendAttendance(attendanceTargetGroups)
                  }}
                >
                  <span className="text-base">{option.label}</span>
                  <div
                    className={`w-4 h-4 rounded-full border-2 ${
                      selectedOption === option.value ? "border-primary bg-primary" : "border-muted-foreground/30"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
