"use client"

import React from "react"
import { useMyGroups, usePublicGroups } from "@/hooks/use-groups"
interface Group { id: string; name: string; logoType: string | null; logoValue: string | null; description: string | null; isPublic: boolean; isRecruiting: boolean; equipment: string | null; leaderId: string; leaderName: string; memberCount: number; maxMembers: number; createdAt: string; members?: { memberId: string; role: string }[]; joinCondition?: string; useAttendance?: boolean; useLocation?: boolean }
import { GroupList } from "./group-list"
import { GroupCreate } from "./group-create"
import { GroupDetail } from "./group-detail"
import { GroupManage } from "./group-manage"
import { GroupAnnouncements } from "./group-announcements"
import { GroupRanking } from "./group-ranking"
import { GroupMembers } from "./group-members"
import { GroupLocation } from "./group-location"
import { GroupMatchingRules } from "./group-matching-rules"
import { GroupOrderStatus } from "./group-order-status"
import { GroupSettingsSheet } from "./group-settings-sheet"
import { GroupPendingApprovals } from "./group-pending-approvals"
import { GroupJoinRequestModal } from "./group-join-request-modal"

type ViewState =
  | { view: "list" }
  | { view: "create" }
  | { view: "settings" }
  | { view: "detail"; group: Group }
  | { view: "manage"; group: Group }
  | { view: "announcements"; group: Group }
  | { view: "matchingRules"; group: Group }
  | { view: "members"; group: Group }
  | { view: "location"; group: Group }
  | { view: "ranking"; group: Group }
  | { view: "orderStatus"; group: Group }
  | { view: "pendingApprovals"; group: Group }

export function CommunityTab() {
  const [viewStack, setViewStack] = React.useState<ViewState[]>([{ view: "list" }])
  const [globalLocationEnabled, setGlobalLocationEnabled] = React.useState(true)
  const [locationEnabled, setLocationEnabled] = React.useState<Record<string, boolean>>({ "group-seed-test1": true })
  const [joinRequestTarget, setJoinRequestTarget] = React.useState<Group | null>(null)

  const { groups: myGroups } = useMyGroups()
  const { groups: publicGroups } = usePublicGroups()

  const getGroupById = (id: string) => [...myGroups, ...publicGroups].find((g) => g.id === id) ?? null

  const currentView = viewStack[viewStack.length - 1]

  const push = (state: ViewState) => setViewStack((prev) => [...prev, state])
  const pop = () => setViewStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))

  const goToDetail = (group: Group) => push({ view: "detail", group })

  const handleDetailNavigate = (group: Group, subView: string) => {
    switch (subView) {
      case "announcements": push({ view: "announcements", group }); break
      case "matchingRules": push({ view: "matchingRules", group }); break
      case "members": push({ view: "members", group }); break
      case "location": push({ view: "location", group }); break
      case "ranking": push({ view: "ranking", group }); break
      case "orderStatus": push({ view: "orderStatus", group }); break
      case "manage": push({ view: "manage", group }); break
      case "pendingApprovals": push({ view: "pendingApprovals", group }); break
    }
  }

  switch (currentView.view) {
    case "list":
      return (
        <>
          <GroupList
            onCreateGroup={() => push({ view: "create" })}
            onOpenGroupDetail={goToDetail}
            onOpenSettings={() => push({ view: "settings" })}
            onOpenJoinRequest={(group) => setJoinRequestTarget(group)}
          />
          {joinRequestTarget && (
            <GroupJoinRequestModal
              group={joinRequestTarget}
              onClose={() => setJoinRequestTarget(null)}
            />
          )}
        </>
      )

    case "create":
      return (
        <GroupCreate
          onBack={pop}
          onCreated={(groupId) => {
            const group = getGroupById(groupId)
            if (group) {
              setViewStack([{ view: "list" }, { view: "detail", group }])
            } else {
              setViewStack([{ view: "list" }])
            }
          }}
        />
      )

    case "settings":
      return (
        <GroupSettingsSheet
          onBack={pop}
          globalLocationEnabled={globalLocationEnabled}
          setGlobalLocationEnabled={setGlobalLocationEnabled}
          locationEnabled={locationEnabled}
          setLocationEnabled={setLocationEnabled}
        />
      )

    case "detail":
      return (
        <GroupDetail
          group={currentView.group}
          onBack={pop}
          onNavigate={(subView) => handleDetailNavigate(currentView.group, subView)}
        />
      )

    case "manage":
      return <GroupManage group={currentView.group} onBack={pop} />

    case "announcements":
      return <GroupAnnouncements group={currentView.group} onBack={pop} />

    case "matchingRules":
      return <GroupMatchingRules group={currentView.group} onBack={pop} />

    case "members":
      return <GroupMembers group={currentView.group} onBack={pop} />

    case "location":
      return (
        <GroupLocation
          group={currentView.group}
          onBack={pop}
          globalLocationEnabled={globalLocationEnabled}
          locationEnabled={locationEnabled}
          setLocationEnabled={setLocationEnabled}
        />
      )

    case "ranking":
      return <GroupRanking group={currentView.group} onBack={pop} />

    case "orderStatus":
      return <GroupOrderStatus group={currentView.group} onBack={pop} />

    case "pendingApprovals":
      return <GroupPendingApprovals group={currentView.group} onBack={pop} />

    default:
      return null
  }
}
