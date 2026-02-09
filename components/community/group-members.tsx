"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChevronLeft, Search, Crown, Copy, Users, Trash2, X } from "lucide-react"
import {
  useGroupStore,
  type Group,
  SKY_MEMBER_TONNAGES,
  LADDER_MEMBER_TONNAGES,
} from "@/lib/group-store"

interface GroupMembersProps {
  group: Group
  onBack: () => void
}

export function GroupMembers({ group: groupProp, onBack }: GroupMembersProps) {
  const { removeMember, updateMemberRole, getGroupById } = useGroupStore()

  // store에서 최신 group 데이터를 구독 (역할 변경 등이 즉시 반영되도록)
  const storeGroup = useGroupStore((s) => s.myGroups.find((g) => g.id === groupProp.id))
  const group = storeGroup ?? groupProp

  const [equipment, setEquipment] = React.useState<"sky" | "ladder">("sky")
  const [tonnageFilter, setTonnageFilter] = React.useState("스카이전체")
  const [showSearch, setShowSearch] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [showManagePopup, setShowManagePopup] = React.useState(false)
  const [selectedMemberId, setSelectedMemberId] = React.useState<string | null>(null)
  const [selectedMemberNick, setSelectedMemberNick] = React.useState<string | null>(null)

  // 해당 모임방의 운영자 목록 (group.members에서 동적으로 파생 - 로컬 state 아님)
  const operators = (group.members || [])
    .filter((m) => m.role === "manager")
    .map((m) => m.nickname)

  // 해당 모임방의 members 배열에서 장비 타입별로 필터
  // - 모임방이 단일 장비(sky/ladder)이면 모든 회원이 해당 장비 탭에 표시
  // - 모임방이 both이면 각 회원의 equipment 필드 기준으로 분류
  const groupMembers = group.members || []
  const isSkyOnlyGroup = group.equipment === "sky"
  const isLadderOnlyGroup = group.equipment === "ladder"
  const skyMembersForGroup = groupMembers.filter((m) =>
    isSkyOnlyGroup || m.equipment === "스카이" || m.equipment === "sky" || (!m.equipment && !isLadderOnlyGroup)
  )
  const ladderMembersForGroup = groupMembers.filter((m) =>
    isLadderOnlyGroup || m.equipment === "사다리" || m.equipment === "ladder" || m.equipment === "고소작업차"
  )
  const currentMemberData = equipment === "sky" ? skyMembersForGroup : ladderMembersForGroup
  const tonnageOptions = equipment === "sky" ? SKY_MEMBER_TONNAGES : LADDER_MEMBER_TONNAGES

  const isShowAll = tonnageFilter === "스카이전체" || tonnageFilter === "사다리전체"
  const filteredMembers = currentMemberData.filter((m) => {
    const tonnageMatch = isShowAll || m.tonnage === tonnageFilter
    const searchMatch = searchQuery === "" ||
      m.nickname.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.name || "").toLowerCase().includes(searchQuery.toLowerCase())
    return tonnageMatch && searchMatch
  })

  const getAttendanceLabel = (status: string | null) => {
    if (!status) return "미점호"
    const map: Record<string, string> = {
      full_day: "하루작업",
      morning: "오전작업",
      afternoon: "오후작업",
      morning_standby: "오전대기",
      afternoon_standby: "오후대기",
      day_standby: "하루대기",
      monthly: "월대",
      off: "휴무",
    }
    return map[status] || status
  }

  const getAttendanceStyle = (status: string | null) => {
    if (!status) return "bg-gray-100 text-gray-500"
    if (status === "off") return "bg-yellow-100 text-yellow-700"
    return "bg-green-100 text-green-700"
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center px-4 py-3 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-xl">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-semibold text-lg">회원 명단</h1>
        </div>
      </header>

      {/* Equipment tabs */}
      <div className="flex border-b border-border bg-card">
        {(["sky", "ladder"] as const).map((eq) => (
          <button
            key={eq}
            onClick={() => {
              setEquipment(eq)
              setTonnageFilter(eq === "sky" ? "스카이전체" : "사다리전체")
            }}
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
              equipment === eq ? "border-primary text-primary" : "border-transparent text-muted-foreground"
            }`}
          >
            {eq === "sky" ? "스카이" : "사다리"}
          </button>
        ))}
      </div>

      {/* Tonnage filter */}
      <div className="flex gap-2 p-3 bg-card border-b border-border overflow-x-auto">
        {tonnageOptions.map((t) => (
          <button
            key={t}
            onClick={() => setTonnageFilter(t)}
            className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors border ${
              tonnageFilter === t ? "border-primary text-primary bg-primary/5" : "border-border text-muted-foreground bg-card"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Member count + search */}
      <div className="px-4 py-2 bg-card border-b border-border">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">
            {tonnageFilter}
            <span className="text-muted-foreground ml-2">총 {filteredMembers.length}명</span>
          </p>
          <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => setShowSearch(!showSearch)}>
            <Search className="w-4 h-4 mr-1" />
            회원검색
          </Button>
        </div>
        {showSearch && (
          <div className="mt-2">
            <Input
              placeholder="닉네임으로 검색"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9"
            />
          </div>
        )}
      </div>

      {/* Member table */}
      <div className="flex-1 overflow-x-auto overflow-y-auto pb-24">
        <table className="w-full text-sm min-w-[800px]">
          <thead className="bg-muted sticky top-0">
            <tr>
              {["닉네임", "이름", "관리", "점호상태", "운영장비", "대표장비톤수", "차고지", "핸드폰번호", "계좌정보"].map((h) => (
                <th key={h} className="py-3 px-2 text-center font-medium text-xs border-b border-border whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredMembers.map((member, idx) => (
              <tr
                key={idx}
                className={`border-b border-border ${member.memberId === "user-001" ? "bg-primary/10" : ""}`}
              >
                <td className="py-3 px-2 text-center font-medium whitespace-nowrap">
                  <span className="relative inline-flex items-center">
                    {member.nickname}
                    {operators.includes(member.nickname) && (
                      <Crown className="w-3 h-3 text-yellow-500 absolute -top-2 -right-3" />
                    )}
                  </span>
                </td>
                <td className="py-3 px-2 text-center whitespace-nowrap text-xs text-muted-foreground">
                  {member.name || "-"}
                </td>
                <td className="py-3 px-2 text-center whitespace-nowrap">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 text-xs bg-transparent"
                    onClick={() => {
                      setSelectedMemberId(member.memberId)
                      setSelectedMemberNick(member.nickname)
                      setShowManagePopup(true)
                    }}
                  >
                    관리
                  </Button>
                </td>
                <td className="py-3 px-2 text-center whitespace-nowrap">
                  <span className={`px-2 py-0.5 rounded text-xs ${getAttendanceStyle(member.attendanceStatus)}`}>
                    {getAttendanceLabel(member.attendanceStatus)}
                  </span>
                </td>
                <td className="py-3 px-2 text-center whitespace-nowrap text-xs">{member.equipment}</td>
                <td className="py-3 px-2 text-center whitespace-nowrap">{member.tonnage}</td>
                <td className="py-3 px-2 text-center whitespace-nowrap text-xs">{member.garage}</td>
                <td className="py-3 px-2 text-center whitespace-nowrap">
                  <a href={`tel:${member.phone}`} className="text-primary hover:underline">
                    {member.phone}
                  </a>
                </td>
                <td className="py-3 px-2 text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-1">
                    <span className="text-xs">{member.account}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(member.account)
                        alert("계좌정보가 복사되었습니다.")
                      }}
                      className="p-1 hover:bg-muted rounded"
                      title="계좌 복사"
                    >
                      <Copy className="w-3 h-3 text-muted-foreground" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Member manage popup */}
      {showManagePopup && selectedMemberId && selectedMemberNick && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-lg w-full max-w-sm">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="font-semibold">회원 관리</h3>
              <button
                onClick={() => {
                  setShowManagePopup(false)
                  setSelectedMemberId(null)
                  setSelectedMemberNick(null)
                }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4">
              <p className="text-sm text-muted-foreground mb-4">
                <span className="font-medium text-foreground">{selectedMemberNick}</span> 님
              </p>
              <div className="space-y-2">
                {(() => {
                  const isManager = operators.includes(selectedMemberNick)
                  return (
                    <Button
                      variant="outline"
                      className="w-full justify-start bg-transparent"
                      onClick={() => {
                        const newRole = isManager ? "member" : "manager"
                        updateMemberRole(group.id, selectedMemberId, newRole)
                        if (isManager) {
                          alert(`${selectedMemberNick} 님의 운영자 지정이 철회되었습니다.`)
                        } else {
                          alert(`${selectedMemberNick} 님이 운영자로 지정되었습니다.`)
                        }
                        setShowManagePopup(false)
                        setSelectedMemberId(null)
                        setSelectedMemberNick(null)
                      }}
                    >
                      <Users className="w-4 h-4 mr-2" />
                      {isManager ? "운영자 지정철회" : "운영자 지정"}
                    </Button>
                  )
                })()}
                <Button
                  variant="outline"
                  className="w-full justify-start text-red-500 hover:text-red-600 hover:bg-red-50 bg-transparent"
                  onClick={() => {
                    if (
                      confirm(
                        `${selectedMemberNick} 님을 모임방에서 강퇴하시겠습니까?\n\n강퇴된 회원은 장비고 전체 회원으로는 유지되지만, 이 모임방에는 다시 승인을 받아야 가입할 수 있습니다.`
                      )
                    ) {
                      removeMember(group.id, selectedMemberId)
                      alert(`${selectedMemberNick} 님이 모임방에서 강퇴되었습니다.`)
                      setShowManagePopup(false)
                      setSelectedMemberId(null)
                      setSelectedMemberNick(null)
                    }
                  }}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  회원 강퇴
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-4">* 방장만 운영자 지정 및 회원 강퇴가 가능합니다.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
