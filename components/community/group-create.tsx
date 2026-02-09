"use client"

import React, { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ChevronLeft, X, ZoomIn, Upload, Check } from "lucide-react"
import { useGroupActions } from "@/hooks/use-groups"
import { useAuthStore } from "@/lib/auth-store"

// 기본 제공 로고 이미지 (public 폴더)
const LOGO_IMAGES = [
  "/images/group-logos/logo-01.jpg",
  "/images/group-logos/logo-02.jpg",
  "/images/group-logos/logo-03.jpg",
  "/images/group-logos/logo-04.jpg",
  "/images/group-logos/logo-05.jpg",
  "/images/group-logos/logo-06.jpg",
  "/images/group-logos/logo-07.jpg",
]

// 로고 이미지가 로드 실패 시 색상 팔레트로 대체
const LOGO_COLORS = [
  "bg-blue-500",
  "bg-slate-800",
  "bg-orange-500",
  "bg-purple-500",
  "bg-pink-500",
  "bg-indigo-900",
  "bg-gray-800",
]
const LOGO_LABELS = [
  "화살표",
  "NEXT",
  "불사조",
  "연결",
  "RX",
  "방패",
  "EQH",
]

interface GroupCreateProps {
  onBack: () => void
  onCreated: (groupId: string) => void
}

function LogoButton({ idx, src, selected, onClick }: { idx: number; src: string; selected: boolean; onClick: () => void }) {
  const [imgError, setImgError] = React.useState(false)

  return (
    <button
      onClick={onClick}
      className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
        selected ? "border-primary ring-2 ring-primary/30" : "border-border"
      }`}
    >
      {!imgError ? (
        <img
          src={src}
          alt={LOGO_LABELS[idx] || `로고 ${idx + 1}`}
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        <div className={`w-full h-full ${LOGO_COLORS[idx] || "bg-muted"} flex items-center justify-center`}>
          <span className="text-white text-xs font-bold">{LOGO_LABELS[idx] || idx + 1}</span>
        </div>
      )}
      {selected && (
        <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
          <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
            <Check className="w-4 h-4 text-primary-foreground" />
          </div>
        </div>
      )}
    </button>
  )
}

export function GroupCreate({ onBack, onCreated }: GroupCreateProps) {
  const { createGroup } = useGroupActions()
  const user = useAuthStore((s) => s.user)

  const [name, setName] = useState("")
  const [logoType, setLogoType] = useState<"default" | "text" | "upload">("default")
  const [logoValue, setLogoValue] = useState("0")
  const [isPublic, setIsPublic] = useState(true)
  const [equipment, setEquipment] = useState<"sky" | "ladder" | "both">("sky")
  const [joinCondition, setJoinCondition] = useState("")
  const [region, setRegion] = useState("")
  const [description, setDescription] = useState("")
  const [uploadPreview, setUploadPreview] = useState<string | null>(null)
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleCreate = async () => {
    if (!name.trim()) return
    if (!user) return

    const group = await createGroup({
      name: name.trim(),
      logoType,
      logoValue: logoType === "upload" && uploadPreview ? uploadPreview : logoValue,
      isPublic,
      equipment,
      isRecruiting: true,
      joinCondition,
      region,
      description,
      leaderId: user.id,
      leaderName: user.name,
    })
    onCreated(group.id)
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      alert("이미지 파일만 업로드 가능합니다.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("5MB 이하의 이미지만 업로드 가능합니다.")
      return
    }
    const reader = new FileReader()
    reader.onload = (ev) => {
      const result = ev.target?.result as string
      setUploadPreview(result)
      setLogoValue(result)
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* 헤더 */}
      <header className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border shrink-0">
        <button onClick={onBack} className="text-xl" aria-label="뒤로가기">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-semibold text-lg">모임방 개설</h1>
      </header>

      {/* 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* 모임방 이름 */}
        <div>
          <label className="text-sm font-medium mb-1.5 block">
            모임방 이름 <span className="text-destructive">*</span>
          </label>
          <div className="relative">
            <Input
              placeholder="모임방 이름을 입력하세요"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 20))}
              maxLength={20}
              className="pr-12"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              {name.length}/20
            </span>
          </div>
        </div>

        {/* 로고 선택 */}
        <div>
          <label className="text-sm font-medium mb-1.5 block">로고</label>
          <div className="flex gap-2 mb-3">
            {(["default", "text", "upload"] as const).map((type) => (
              <button
                key={type}
                onClick={() => {
                  setLogoType(type)
                  if (type === "default") setLogoValue("0")
                  else if (type === "text") setLogoValue("")
                  else setLogoValue(uploadPreview || "")
                }}
                className={`flex-1 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                  logoType === type
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {type === "default" ? "기본" : type === "text" ? "텍스트" : "업로드"}
              </button>
            ))}
          </div>

          {/* 기본 로고 그리드 */}
          {logoType === "default" && (
            <div className="grid grid-cols-4 gap-3">
              {LOGO_IMAGES.map((src, idx) => (
                <LogoButton
                  key={idx}
                  idx={idx}
                  src={src}
                  selected={logoValue === String(idx)}
                  onClick={() => setLogoValue(String(idx))}
                />
              ))}
            </div>
          )}

          {/* 텍스트 로고 */}
          {logoType === "text" && (
            <div>
              <div className="relative">
                <Input
                  placeholder="텍스트를 입력하세요 (최대 20자)"
                  value={logoValue}
                  onChange={(e) => setLogoValue(e.target.value.slice(0, 20))}
                  maxLength={20}
                  className="text-center text-base pr-12"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  {logoValue.length}/20
                </span>
              </div>
              {logoValue && (
                <div className="mt-3 flex justify-center">
                  <div className="w-20 h-20 rounded-xl bg-muted border border-border flex items-center justify-center">
                    <span className="text-sm font-bold text-foreground truncate px-1">
                      {logoValue}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 업로드 로고 */}
          {logoType === "upload" && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileUpload}
              />
              {!uploadPreview ? (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-border rounded-xl p-8 flex flex-col items-center gap-2 text-muted-foreground hover:border-primary/50 hover:bg-muted/30 transition-colors"
                >
                  <Upload className="w-8 h-8" />
                  <span className="text-sm font-medium">이미지를 선택하세요</span>
                  <span className="text-xs">JPG, PNG (5MB 이하)</span>
                </button>
              ) : (
                <div className="relative">
                  <div
                    className="relative w-full aspect-video rounded-xl overflow-hidden border border-border cursor-pointer group"
                    onClick={() => setLightboxSrc(uploadPreview)}
                  >
                    <img
                      src={uploadPreview || "/placeholder.svg"}
                      alt="업로드된 로고"
                      className="w-full h-full object-contain bg-muted"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 flex items-center justify-center transition-colors">
                      <ZoomIn className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                  <div className="flex gap-2 mt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 bg-transparent"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      다른 이미지 선택
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setUploadPreview(null)
                        setLogoValue("")
                      }}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 공개 여부 */}
        <div>
          <label className="text-sm font-medium mb-1.5 block">
            공개 여부 <span className="text-destructive">*</span>
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => setIsPublic(true)}
              className={`flex-1 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                isPublic ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"
              }`}
            >
              공개
            </button>
            <button
              onClick={() => setIsPublic(false)}
              className={`flex-1 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                !isPublic ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"
              }`}
            >
              비공개
            </button>
          </div>
        </div>

        {/* 운영장비 */}
        <div>
          <label className="text-sm font-medium mb-1.5 block">
            운영장비 <span className="text-destructive">*</span>
          </label>
          <div className="flex gap-2">
            {([
              { value: "sky" as const, label: "스카이" },
              { value: "ladder" as const, label: "사다리" },
              { value: "both" as const, label: "둘다" },
            ]).map((opt) => (
              <button
                key={opt.value}
                onClick={() => setEquipment(opt.value)}
                className={`flex-1 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                  equipment === opt.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 가입조건 */}
        <div>
          <label className="text-sm font-medium mb-1.5 block">가입조건 (선택)</label>
          <Input
            placeholder="예: 차량대 소유자, 경력 3년이상"
            value={joinCondition}
            onChange={(e) => setJoinCondition(e.target.value)}
          />
        </div>

        {/* 주 활동지역 */}
        <div>
          <label className="text-sm font-medium mb-1.5 block">주 활동지역 (선택)</label>
          <Input placeholder="예: 서울, 경기" value={region} onChange={(e) => setRegion(e.target.value)} />
        </div>

        {/* 모임방 소개 */}
        <div>
          <label className="text-sm font-medium mb-1.5 block">모임방 소개 (선택)</label>
          <div className="relative">
            <Textarea
              placeholder="100자 이내로 자세하게 작성해주세요"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 300))}
              maxLength={300}
            />
            <span className="absolute right-3 bottom-3 text-xs text-muted-foreground">
              {description.length}/300
            </span>
          </div>
        </div>

        {/* 하단 여백 (고정 버튼 + 바텀네비 가림 방지) */}
        <div className="h-32" />
      </div>

      {/* 하단 고정 개설 버튼 - 바텀네비(h-16) 위에 위치 */}
      <div className="fixed bottom-16 left-0 right-0 z-40 p-4 bg-card border-t border-border">
        <Button
          className="w-full h-12 text-base rounded-xl"
          onClick={handleCreate}
          disabled={!name.trim()}
        >
          모임방 개설하기
        </Button>
      </div>

      {/* 이미지 확대 라이트박스 */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            className="absolute top-4 right-4 text-white/80 hover:text-white z-10"
            onClick={() => setLightboxSrc(null)}
            aria-label="닫기"
          >
            <X className="w-8 h-8" />
          </button>
          <img
            src={lightboxSrc || "/placeholder.svg"}
            alt="확대 이미지"
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
