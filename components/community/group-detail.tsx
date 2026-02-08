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
  Settings2,
  Check,
  X,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { useGroupStore, type Group } from "@/lib/group-store"
import { useAuthStore } from "@/lib/auth-store"
import { useVehicleStore } from "@/lib/vehicle-store"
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

export function GroupDetail({ group: groupProp, onBack, onNavigate }: GroupDetailProps) {
  const { joinRequests, eventAlerts, announcements, updateGroup, myGroups, publicGroups } = useGroupStore()
  // store에서 최신 데이터를 읽어 prop이 stale해도 반영되도록 함
  const group = [...myGroups, ...publicGroups].find((g) => g.id === groupProp.id) || groupProp
  const user = useAuthStore((s) => s.user)
  const isLeader = user?.id === group.leaderId

  const [eventAlertEnabled, setEventAlertEnabled] = React.useState(true)
  const [showEditNickname, setShowEditNickname] = React.useState(false)
  const [editNickname, setEditNickname] = React.useState("에이스")
  const [showMonthlyFeeDialog, setShowMonthlyFeeDialog] = React.useState(false)
  const [monthlyFeeInput, setMonthlyFeeInput] = React.useState(group.monthlyFee || "")
  const [showEditVehicles, setShowEditVehicles] = React.useState(false)
  const [mainVehicleId, setMainVehicleId] = React.useState<string>("veh-seed-001")

  const pendingCount = joinRequests.filter((r) => r.groupId === group.id && r.status === "pending").length
  const groupAlerts = eventAlerts.filter((a) => a.groupId === group.id)

  // group.members에서 role이 "manager"인 회원의 이름(닉네임) 목록 (실제 데이터 기반)
  const operators = (group.members || [])
    .filter((m) => m.role === "manager")
    .map((m) => m.name ? `${m.name}(${m.nickname})` : m.nickname)
  const bankInfo = group.bankInfo

  const getVehiclesByOwner = useVehicleStore((s) => s.getVehiclesByOwner)
  const storeVehicles = user ? getVehiclesByOwner(user.id) : []
  const myVehicles = storeVehicles.map((v) => ({
    id: v.id,
    equipmentType: (v.equipmentType === "고소작업차" ? "sky" : "ladder") as "sky" | "ladder",
    tonnage: `${v.tonnage} ${v.equipmentType === "고소작업차" ? "스카이" : "사다리"}`,
    number: v.plateNumber,
    isMain: v.id === mainVehicleId,
  }))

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
              회원 <strong>{group.members?.length || group.memberCount}명</strong>
            </span>
            <span className="flex items-center gap-1">
              월회비 <strong>{group.monthlyFee || "없음"}</strong>
              {isLeader && (
                <button
                  onClick={() => setShowMonthlyFeeDialog(true)}
                  className="ml-1 p-0.5 rounded hover:bg-accent"
                >
                  <Settings2 className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
              )}
            </span>
          </div>
          {isLeader && (
            <Button
              variant="outline"
              size="sm"
              className="bg-transparent"
              onClick={async () => {
                const inviteLink = `https://app.example.com/join/${group.id}`
                try {
                  await navigator.clipboard.writeText(inviteLink)
                  alert("가입 초대 링크가 복사되었습니다.\n이제 카카오톡이나 문자로 붙여넣기 하시면 가입하실 수 있습니다.")
                } catch {
                  alert("링크 복사에 실패했습니다. 다시 시도해주세요.")
                }
              }}
            >
              가입초대 보내기
            </Button>
          )}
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
                    방장: {group.leaderName} · 회원수: {group.members?.length || group.memberCount}명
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
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-sm">내 활동 차량</span>
                <button onClick={() => setShowEditVehicles(true)} className="text-primary text-sm">
                  {"수정 >"}
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {myVehicles.map((vehicle, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="font-medium">{vehicle.tonnage}</span>
                    <span className="text-sm">{vehicle.number}</span>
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

      {/* Edit vehicles modal */}
      {showEditVehicles && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end justify-center">
          <Card className="w-full max-w-md rounded-b-none rounded-t-2xl p-6 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-lg">내 활동 차량 수정</h3>
              <button onClick={() => setShowEditVehicles(false)} className="text-muted-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground mb-4">대표차량을 선택해주세요. 대표차량은 순위표에서 우선 표시됩니다.</p>
            <div className="space-y-3">
              {myVehicles.map((vehicle) => (
                <button
                  key={vehicle.id}
                  onClick={() => setMainVehicleId(vehicle.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
                    vehicle.id === mainVehicleId
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                    vehicle.id === mainVehicleId ? "border-primary" : "border-muted-foreground/30"
                  }`}>
                    {vehicle.id === mainVehicleId && (
                      <div className="w-3 h-3 rounded-full bg-primary" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{vehicle.tonnage}</span>
                      <span className="text-sm text-muted-foreground">{vehicle.number}</span>
                    </div>
                  </div>
                  {vehicle.id === mainVehicleId && (
                    <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded flex-shrink-0">대표차량</span>
                  )}
                </button>
              ))}
            </div>
            <Button
              className="w-full mt-6"
              onClick={() => {
                alert("대표차량이 변경되었습니다.")
                setShowEditVehicles(false)
              }}
            >
              저장
            </Button>
          </Card>
        </div>
      )}

      {/* 월회비 설정 팝업 */}
      <Dialog open={showMonthlyFeeDialog} onOpenChange={setShowMonthlyFeeDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>월회비 설정</DialogTitle>
            <DialogDescription>모임방 월회비 금액을 설정합니다.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <label className="text-sm font-medium text-muted-foreground mb-2 block">월회비 금액</label>
            <div className="relative">
              <Input
                type="text"
                inputMode="numeric"
                placeholder="금액 입력 (예: 30000)"
                value={monthlyFeeInput}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^0-9]/g, "")
                  setMonthlyFeeInput(v)
                }}
                className="pr-8"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">원</span>
            </div>
            {monthlyFeeInput && (
              <p className="text-sm text-muted-foreground mt-2">
                {Number(monthlyFeeInput).toLocaleString()}원
              </p>
            )}
            <div className="flex flex-wrap gap-2 mt-3">
              {["10000", "20000", "30000", "50000", "100000"].map((amount) => (
                <Button
                  key={amount}
                  variant="outline"
                  size="sm"
                  className="bg-transparent text-xs"
                  onClick={() => setMonthlyFeeInput(amount)}
                >
                  {Number(amount).toLocaleString()}원
                </Button>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent text-xs text-destructive border-destructive"
                onClick={() => setMonthlyFeeInput("")}
              >
                없음
              </Button>
            </div>
          </div>
          <DialogFooter className="flex-row gap-2">
            <Button variant="outline" className="flex-1 bg-transparent" onClick={() => setShowMonthlyFeeDialog(false)}>
              취소
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                const feeText = monthlyFeeInput ? `${Number(monthlyFeeInput).toLocaleString()}원` : ""
                updateGroup(group.id, { monthlyFee: feeText })
                setShowMonthlyFeeDialog(false)
              }}
            >
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
