"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, ChevronRight } from "lucide-react"
import { useMyGroups, usePublicGroups } from "@/hooks/use-groups"
interface Group { id: string; name: string; logoType: string | null; logoValue: string | null; description: string | null; isPublic: boolean; isRecruiting: boolean; equipment: string | null; leaderId: string; leaderName: string; memberCount: number; maxMembers: number; createdAt: string; members?: { memberId: string; role: string }[]; joinCondition?: string; region?: string | null; joinFee?: string | null; monthlyFee?: string | null }
const DEFAULT_GROUP_LOGOS = ["/images/group-logos/logo-01.jpg", "/images/group-logos/logo-02.jpg", "/images/group-logos/logo-03.jpg", "/images/group-logos/logo-04.jpg", "/images/group-logos/logo-05.jpg", "/images/group-logos/logo-06.jpg", "/images/group-logos/logo-07.jpg"]
import { useAuthStore } from "@/lib/auth-store"

interface GroupListProps {
  onCreateGroup: () => void
  onOpenGroupDetail: (group: Group) => void
  onOpenSettings: () => void
  onOpenJoinRequest: (group: Group) => void
}

function GroupAvatar({ group }: { group: Group }) {
  if (group.logoType === "default") {
    const idx = Number.parseInt(group.logoValue || "0") || 0
    const src = DEFAULT_GROUP_LOGOS[idx]
    if (src) {
      return (
        <img
          src={src || "/placeholder.svg"}
          alt={group.name}
          className="w-10 h-10 rounded-full object-cover"
        />
      )
    }
  }
  if (group.logoType === "upload" && group.logoValue) {
    return (
      <img
        src={group.logoValue || "/placeholder.svg"}
        alt={group.name}
        className="w-10 h-10 rounded-full object-cover"
      />
    )
  }
  // text or fallback
  const char = group.logoType === "text" && group.logoValue ? group.logoValue : group.name.charAt(0)
  return (
    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
      {char}
    </div>
  )
}

export { GroupAvatar }

export function GroupList({ onCreateGroup, onOpenGroupDetail, onOpenSettings, onOpenJoinRequest }: GroupListProps) {
  const { groups: myGroupsRaw } = useMyGroups()
  const { groups: publicGroupsRaw } = usePublicGroups()
  const myGroups = myGroupsRaw as unknown as Group[]
  const publicGroups = publicGroupsRaw as unknown as Group[]
  const user = useAuthStore((s) => s.user)

  // 로그인한 유저가 방장이거나 멤버인 모임방 필터링
  // myGroups에 있는 그룹은 현재 사용자가 가입한(또는 개설한) 모임방이므로 모두 표시
  const filteredMyGroups = myGroups.filter((g) =>
    g.leaderId === user?.id || g.members?.some((m: { memberId: string }) => m.memberId === user?.id)
  )
  // myGroups에 있지만 filteredMyGroups에 없는 그룹(다른 사용자가 개설했지만 같은 기기에서 생성된 그룹)
  // 전체 모임방에서는 보이도록 함
  const otherMyGroups = myGroups.filter((g) =>
    !filteredMyGroups.some((fg) => fg.id === g.id)
  )

  // 전체 모임방: publicGroups + otherMyGroups 합친 뒤 중복 제거 (이미 내 모임방에 있는 건 제외)
  const allGroupsMap = new Map<string, Group>()
  for (const g of [...publicGroups, ...otherMyGroups]) {
    if (!allGroupsMap.has(g.id) && !filteredMyGroups.some((fg) => fg.id === g.id)) {
      allGroupsMap.set(g.id, g)
    }
  }
  const allGroups = Array.from(allGroupsMap.values())

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center justify-between px-4 py-3 bg-card border-b border-border">
        <h1 className="font-semibold text-lg">커뮤니티</h1>
        <Button variant="ghost" size="icon" onClick={onCreateGroup}>
          <Plus className="w-5 h-5" />
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-4">
        {/* 내 모임방 */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-medium text-base">내 모임방</h2>
            <Button variant="ghost" size="sm" onClick={onOpenSettings}>
              설정
            </Button>
          </div>
          <div className="space-y-2">
            {filteredMyGroups.map((group) => (
              <Card
                key={`my-${group.id}`}
                className="p-3 cursor-pointer hover:bg-accent/50 transition-colors"
                onClick={() => onOpenGroupDetail(group)}
              >
                <div className="flex items-center gap-3">
                  <GroupAvatar group={group} />
                  <div className="flex-1">
                    <p className="font-medium">{group.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {group.leaderName} | 회원 {group.members?.length || group.memberCount}명
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* 전체 모임방 */}
        <div>
          <h2 className="font-medium text-base mb-3">전체 모임방</h2>
          <div className="space-y-2">
            {allGroups.map((group) => (
              <Card key={`all-${group.id}`} className="p-3">
                <div className="flex items-center gap-3 mb-2">
                  <GroupAvatar group={group} />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{group.name}</p>
                      {group.isRecruiting && (
                        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">모집중</span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {group.region} | {group.equipment === "sky" ? "스카이" : group.equipment === "ladder" ? "사다리" : "스카이 & 사다리"}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-2">{group.description}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-muted-foreground">
                    가입비: {group.joinFee || "없음"} | 월회비: {group.monthlyFee || "없음"}
                  </span>
                  {group.isRecruiting && group.leaderId !== user?.id && !group.members?.some((m: { memberId: string }) => m.memberId === user?.id) && (
                    <Button size="sm" onClick={(e) => { e.stopPropagation(); onOpenJoinRequest(group) }}>
                      가입하기
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
