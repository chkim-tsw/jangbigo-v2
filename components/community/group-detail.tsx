"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import {
  ChevronLeft,
  FileText,
  Target,
  Users,
  MapPin,
  Award,
  BarChart3,
  Copy,
  Bell,
  BellOff,
} from "lucide-react"
import { useGroupStore, type Group } from "@/lib/group-store"
import { GroupAvatar } from "./group-list"

type GroupDetailView =
  | "announcements"
  | "matchingRules"
  | "members"
  | "location"
  | "ranking"
  | "orderStatus"
  | "manage"
  | "pendingApprovals"

interface GroupDetailProps {
  group: Group
  onBack: () => void
  onNavigate: (view: GroupDetailView) => void
}

export function GroupDetail({ group, onBack, onNavigate }: GroupDetailProps) {
  const { joinRequests, eventAlerts, announcements } = useGroupStore()

  const [eventAlertEnabled, setEventAlertEnabled] = React.useState(true)
  const [showEditNickname, setShowEditNickname] = React.useState(false)
  const [editNickname, setEditNickname] = React.useState("에이스")

  const pendingCount = joinRequests.filter((r) => r.groupId === group.id && r.status === "pending").length
  const groupAlerts = eventAlerts.filter((a) => a.groupId === group.id)

  const operators = ["연습", "배차장관리자", "스카이킹", "사다리왕"]
  const bankInfo = group.bankInfo

  const myVehicles = [
    { tonnage: "1톤 스카이", number: "서울78라1234", isMain: true },
    { tonnage: "2톤 스카이", number: "서울90마5678", isMain: false },
  ]

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
        <button onClick={onBack} className="text-xl">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-semibold text-lg">내 모임방</h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-20">
        {/* Group info bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
          <div className="flex items-center gap-4 text-sm">
            <span>
              회원 <strong>{group.memberCount}명</strong>
            </span>
            <span>
              월회비 <strong>{group.monthlyFee || "없음"}</strong>
            </span>
          </div>
          <Button variant="outline" size="sm" className="bg-transparent">
            가입초대 보내기
          </Button>
        </div>

        {/* Group card */}
        <div className="p-4">
          <Card className="p-4 border-2 border-orange-400 bg-orange-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <GroupAvatar group={group} />
                <div>
                  <h3 className="font-bold">{group.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    방장: {group.leaderName} · 회원수: {group.memberCount}명
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" className="bg-transparent" onClick={() => onNavigate("manage")}>
                모임방 관리
              </Button>
            </div>
          </Card>
        </div>

        {/* Navigation grid */}
        <div className="px-4 grid grid-cols-2 gap-3">
          {([
            { icon: FileText, label: "공지사항", view: "announcements" as const },
            { icon: Target, label: "매칭 규칙", view: "matchingRules" as const },
            { icon: Users, label: "회원 명단(점호)", view: "members" as const },
            { icon: MapPin, label: "회원 위치(8시~15시)", view: "location" as const },
            { icon: Award, label: "순위표", view: "ranking" as const },
            { icon: BarChart3, label: "수발주현황", view: "orderStatus" as const },
          ]).map((item) => (
            <button
              key={item.view}
              onClick={() => onNavigate(item.view)}
              className="flex items-center justify-center gap-2 py-4 px-3 bg-card border border-border rounded-xl hover:bg-muted transition-colors"
            >
              <item.icon className="w-5 h-5 text-muted-foreground" />
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          ))}
        </div>

        {/* Group info card */}
        <div className="p-4 mt-4">
          <Card className="p-4 space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">방 장</span>
              <span className="font-medium">{group.leaderName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">운영자</span>
              <span className="font-medium">{operators.length > 0 ? operators.join(", ") : "없음"}</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-border">
              <span className="text-muted-foreground">가입 승인 대기</span>
              <Button
                variant="outline"
                size="sm"
                className="relative bg-transparent"
                onClick={() => onNavigate("pendingApprovals")}
              >
                대기 목록
                {pendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {pendingCount}
                  </span>
                )}
              </Button>
            </div>
            {bankInfo && (
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">회비계좌번호</span>
                <div className="flex items-center gap-2">
                  <span className="font-medium">
                    {bankInfo.bankName} {bankInfo.accountNumber} {bankInfo.accountHolder}
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(bankInfo.accountNumber)
                      alert("계좌번호가 복사되었습니다.")
                    }}
                    className="text-primary"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* My info card */}
        <div className="p-4">
          <Card className="p-4 space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <span className="text-muted-foreground">내 활동 닉네임</span>
                <p className="font-medium">{editNickname}</p>
              </div>
              <button onClick={() => setShowEditNickname(true)} className="text-primary text-sm">
                {"수정 >"}
              </button>
            </div>
            <div className="pt-2 border-t border-border">
              <span className="text-muted-foreground text-sm">내 활동 차량</span>
              <div className="mt-2 space-y-2">
                {myVehicles.map((vehicle, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="font-medium">{vehicle.tonnage}</span>
                    <span>{vehicle.number}</span>
                    {vehicle.isMain && (
                      <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded">대표차량</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>

        {/* Event alerts */}
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">이벤트 알림</h3>
            <Button
              variant="outline"
              size="sm"
              className="bg-transparent"
              onClick={() => setEventAlertEnabled(!eventAlertEnabled)}
            >
              {eventAlertEnabled ? <Bell className="w-4 h-4 mr-1" /> : <BellOff className="w-4 h-4 mr-1" />}
              알림({eventAlertEnabled ? "ON" : "OFF"})
            </Button>
          </div>

          <div className="space-y-3">
            {groupAlerts.map((alert) => (
              <Card
                key={alert.id}
                className={`p-4 ${alert.type === "arrival" ? "border-l-4 border-l-orange-400" : "border-l-4 border-l-blue-400"}`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className={`font-bold ${alert.type === "arrival" ? "text-orange-500" : "text-blue-500"}`}>
                    {alert.title}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {alert.status}({alert.statusDate})
                  </span>
                </div>
                <p className="text-sm">
                  발주자:{alert.ordererName} · 수주자: {alert.accepterName} · 작업일시: {alert.workDate} · 작업일정:{" "}
                  {alert.workDuration} · 작업차량: {alert.vehicle}
                </p>
                {alert.detail && <p className="text-sm text-primary mt-1">{alert.detail}</p>}
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Edit nickname modal */}
      {showEditNickname && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-sm p-6">
            <h3 className="font-semibold mb-4">닉네임 수정</h3>
            <Input value={editNickname} onChange={(e) => setEditNickname(e.target.value)} placeholder="새 닉네임 입력" />
            <div className="flex gap-3 mt-4">
              <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setShowEditNickname(false)}>
                취소
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  alert("닉네임이 수정되었습니다.")
                  setShowEditNickname(false)
                }}
              >
                수정
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
