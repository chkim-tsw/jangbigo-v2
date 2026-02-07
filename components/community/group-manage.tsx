"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { ChevronLeft } from "lucide-react"
import { useGroupStore, type Group } from "@/lib/group-store"

interface GroupManageProps {
  group: Group
  onBack: () => void
}

export function GroupManage({ group, onBack }: GroupManageProps) {
  const updateGroup = useGroupStore((s) => s.updateGroup)

  const [data, setData] = React.useState({
    name: group.name,
    logoType: group.logoType,
    isPublic: group.isPublic,
    equipment: group.equipment,
    isRecruiting: group.isRecruiting,
    rankingCriteria: group.rankingCriteria,
    joinCondition: group.joinCondition,
    region: group.region,
    description: group.description,
  })

  const handleSave = () => {
    updateGroup(group.id, data)
    alert("모임방 정보가 저장되었습니다.")
    onBack()
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
        <button onClick={onBack} className="text-xl">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-semibold text-lg">모임방 관리</h1>
      </header>

      <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-6">
        <div>
          <Label className="text-sm font-medium">모임방 이름</Label>
          <Input className="mt-2 bg-muted" value={data.name} disabled />
          <p className="text-xs text-muted-foreground mt-1">모임방 이름은 수정할 수 없습니다.</p>
        </div>

        <div>
          <Label className="text-sm font-medium">로고</Label>
          <div className="flex gap-3 mt-2">
            {([
              { value: "default" as const, label: "기본" },
              { value: "text" as const, label: "텍스트" },
              { value: "upload" as const, label: "업로드" },
            ]).map((opt) => (
              <button
                key={opt.value}
                onClick={() => setData({ ...data, logoType: opt.value })}
                className={`flex-1 py-3 rounded-lg border-2 transition-colors ${
                  data.logoType === opt.value ? "border-primary bg-primary/10" : "border-border"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="text-sm font-medium">공개 여부</Label>
          <div className="flex gap-3 mt-2">
            {[true, false].map((val) => (
              <button
                key={String(val)}
                onClick={() => setData({ ...data, isPublic: val })}
                className={`flex-1 py-3 rounded-lg border-2 transition-colors ${
                  data.isPublic === val ? "border-primary bg-primary/10" : "border-border"
                }`}
              >
                {val ? "공개" : "비공개"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="text-sm font-medium">운영장비</Label>
          <div className="flex gap-3 mt-2">
            {([
              { value: "sky" as const, label: "스카이" },
              { value: "ladder" as const, label: "사다리" },
              { value: "both" as const, label: "둘다" },
            ]).map((opt) => (
              <button
                key={opt.value}
                onClick={() => setData({ ...data, equipment: opt.value })}
                className={`flex-1 py-3 rounded-lg border-2 transition-colors ${
                  data.equipment === opt.value ? "border-primary bg-primary/10" : "border-border"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="text-sm font-medium">신규회원 모집</Label>
          <div className="flex gap-3 mt-2">
            {[true, false].map((val) => (
              <button
                key={String(val)}
                onClick={() => setData({ ...data, isRecruiting: val })}
                className={`flex-1 py-3 rounded-lg border-2 transition-colors ${
                  data.isRecruiting === val ? "border-primary bg-primary/10" : "border-border"
                }`}
              >
                {val ? "모집중" : "모집종료"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="text-sm font-medium">순위 결정 기준</Label>
          <div className="flex gap-3 mt-2">
            {([
              { value: "cumulative" as const, label: "누적" },
              { value: "recent90" as const, label: "최근 90일" },
            ]).map((opt) => (
              <button
                key={opt.value}
                onClick={() => setData({ ...data, rankingCriteria: opt.value })}
                className={`flex-1 py-3 rounded-lg border-2 transition-colors ${
                  data.rankingCriteria === opt.value ? "border-primary bg-primary/10" : "border-border"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {data.rankingCriteria === "cumulative"
              ? "전체 누적 점수를 실시간으로 계산해 순위 결정"
              : "최근 90일 누적 점수로 순위 결정 (90일 지나면 점수 소멸)"}
          </p>
        </div>

        <div>
          <Label className="text-sm font-medium">가입조건</Label>
          <Input
            className="mt-2"
            value={data.joinCondition}
            onChange={(e) => setData({ ...data, joinCondition: e.target.value })}
          />
        </div>

        <div>
          <Label className="text-sm font-medium">주 활동지역</Label>
          <Input
            className="mt-2"
            value={data.region}
            onChange={(e) => setData({ ...data, region: e.target.value })}
          />
        </div>

        <div>
          <Label className="text-sm font-medium">모임방 소개</Label>
          <Textarea
            className="mt-2"
            rows={4}
            maxLength={300}
            value={data.description}
            onChange={(e) => setData({ ...data, description: e.target.value })}
          />
          <p className="text-xs text-muted-foreground mt-1">{data.description.length}/300자</p>
        </div>
      </div>

      <div className="shrink-0 p-4 border-t border-border bg-card">
        <Button onClick={handleSave} className="w-full h-12 text-base font-semibold">
          저장하기
        </Button>
      </div>
    </div>
  )
}
