"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { ChevronLeft, Upload, ImageIcon } from "lucide-react"
import { useGroupDetail, useGroupActions, useGroupMembers } from "@/hooks/use-groups"
interface Group { id: string; name: string; logoType: string | null; logoValue: string | null; description: string | null; isPublic: boolean; isRecruiting: boolean; equipment: string | null; leaderId: string; leaderName: string; memberCount: number; maxMembers: number; createdAt: string; bankInfo?: unknown; joinCondition?: string; rankingCriteria?: string | null; region?: string | null }
const DEFAULT_GROUP_LOGOS = ["/images/group-logos/logo-01.jpg", "/images/group-logos/logo-02.jpg", "/images/group-logos/logo-03.jpg", "/images/group-logos/logo-04.jpg", "/images/group-logos/logo-05.jpg", "/images/group-logos/logo-06.jpg", "/images/group-logos/logo-07.jpg"]

interface GroupManageProps {
  group: Group
  onBack: () => void
}

export function GroupManage({ group, onBack }: GroupManageProps) {
  const { updateGroup } = useGroupActions()
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const [data, setData] = React.useState({
    name: group.name,
    logoType: group.logoType,
    logoValue: group.logoValue || "0",
    isPublic: group.isPublic,
    equipment: group.equipment,
    isRecruiting: group.isRecruiting,
    rankingCriteria: group.rankingCriteria || null,
    joinCondition: group.joinCondition || "",
    region: group.region || "",
    description: group.description || "",
  })

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      alert("이미지는 2MB 이하만 업로드 가능합니다.")
      return
    }
    const reader = new FileReader()
    reader.onload = (ev) => {
      const result = ev.target?.result as string
      setData({ ...data, logoType: "upload", logoValue: result })
    }
    reader.readAsDataURL(file)
  }

  const handleSave = async () => {
    if (!data.name.trim()) {
      alert("모임방 이름을 입력해주세요.")
      return
    }
    await updateGroup(group.id, data)
    alert("모임방 정보가 저장되었습니다.")
    onBack()
  }

  const renderLogoPreview = () => {
    if (data.logoType === "default") {
      const idx = Number(data.logoValue) || 0
      const src = DEFAULT_GROUP_LOGOS[idx] || DEFAULT_GROUP_LOGOS[0]
      return (
        <div className="w-16 h-16 rounded-xl overflow-hidden border border-border">
          <img src={src} alt="로고 미리보기" className="w-full h-full object-cover" />
        </div>
      )
    }
    if (data.logoType === "text") {
      return (
        <div className="w-16 h-16 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary font-bold text-2xl">
          {data.logoValue || "?"}
        </div>
      )
    }
    if (data.logoType === "upload" && data.logoValue.startsWith("data:")) {
      return (
        <div className="w-16 h-16 rounded-xl overflow-hidden border border-border">
          <img src={data.logoValue} alt="업로드 로고" className="w-full h-full object-cover" />
        </div>
      )
    }
    return (
      <div className="w-16 h-16 rounded-xl bg-muted border border-border flex items-center justify-center">
        <ImageIcon className="w-6 h-6 text-muted-foreground" />
      </div>
    )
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
        {/* 모임방 이름 */}
        <div>
          <Label className="text-sm font-medium">모임방 이름</Label>
          <div className="relative mt-2">
            <Input
              value={data.name}
              onChange={(e) => setData({ ...data, name: e.target.value.slice(0, 20) })}
              maxLength={20}
              placeholder="모임방 이름을 입력하세요"
              className="pr-12"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              {data.name.length}/20
            </span>
          </div>
        </div>

        {/* 로고 */}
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
                onClick={() => {
                  if (opt.value === "default") {
                    setData({ ...data, logoType: "default", logoValue: data.logoType === "default" ? data.logoValue : "0" })
                  } else if (opt.value === "text") {
                    setData({ ...data, logoType: "text", logoValue: data.logoType === "text" ? data.logoValue : data.name.charAt(0) || "" })
                  } else {
                    setData({ ...data, logoType: "upload", logoValue: data.logoType === "upload" ? data.logoValue : "" })
                  }
                }}
                className={`flex-1 py-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                  data.logoType === opt.value ? "border-primary bg-primary/10 text-primary" : "border-border"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-start gap-4">
            {renderLogoPreview()}
            <div className="flex-1">
              {data.logoType === "default" && (
                <div className="grid grid-cols-4 gap-2">
                  {DEFAULT_GROUP_LOGOS.map((src, idx) => (
                    <button
                      key={idx}
                      onClick={() => setData({ ...data, logoValue: String(idx) })}
                      className={`w-full aspect-square rounded-lg overflow-hidden border-2 transition-colors ${
                        data.logoValue === String(idx) ? "border-primary ring-2 ring-primary/30" : "border-border"
                      }`}
                    >
                      <img src={src} alt={`기본 로고 ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {data.logoType === "text" && (
                <div>
                  <Input
                    value={data.logoValue}
                    onChange={(e) => {
                      const val = e.target.value.slice(0, 2)
                      setData({ ...data, logoValue: val })
                    }}
                    maxLength={2}
                    placeholder="한글자 입력"
                    className="text-center text-lg font-bold"
                  />
                  <p className="text-xs text-muted-foreground mt-1">1~2글자를 입력하세요</p>
                </div>
              )}

              {data.logoType === "upload" && (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                  <Button
                    variant="outline"
                    className="w-full bg-transparent"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {data.logoValue ? "이미지 변경" : "이미지 업로드"}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-1">2MB 이하 이미지 파일</p>
                </div>
              )}
            </div>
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
