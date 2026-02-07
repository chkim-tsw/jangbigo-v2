"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/ui/card"
import { X, AlertTriangle, Truck, Check } from "lucide-react"
import { useGroupStore, type Group, type JoinRequestVehicle } from "@/lib/group-store"
import { useAuthStore } from "@/lib/auth-store"
import { useVehicleStore, type Vehicle } from "@/lib/vehicle-store"

interface GroupJoinRequestModalProps {
  group: Group
  onClose: () => void
}

function getEquipmentTypeKey(v: Vehicle): "sky" | "ladder" {
  return v.equipmentType === "고소작업차" ? "sky" : "ladder"
}

function getEquipmentLabel(v: Vehicle): string {
  return v.equipmentType === "고소작업차" ? "스카이" : "사다리"
}

export function GroupJoinRequestModal({ group, onClose }: GroupJoinRequestModalProps) {
  const submitJoinRequest = useGroupStore((s) => s.submitJoinRequest)
  const user = useAuthStore((s) => s.user)
  const getVehiclesByOwner = useVehicleStore((s) => s.getVehiclesByOwner)

  const myVehicles = user ? getVehiclesByOwner(user.id) : []
  const hasNoVehicles = myVehicles.length === 0

  // 모임방 운영 장비 타입
  const groupRunsSky = group.equipment === "sky" || group.equipment === "both"
  const groupRunsLadder = group.equipment === "ladder" || group.equipment === "both"
  const isBothEquipment = group.equipment === "both"

  // 장비 타입별 내 차량 분류
  const mySkyVehicles = myVehicles.filter((v) => getEquipmentTypeKey(v) === "sky")
  const myLadderVehicles = myVehicles.filter((v) => getEquipmentTypeKey(v) === "ladder")

  // 장비 타입별 대표 차량 1대씩 선택 (라디오 방식)
  const [selectedSkyVehicleId, setSelectedSkyVehicleId] = React.useState<string | null>(() =>
    groupRunsSky && mySkyVehicles.length > 0 ? mySkyVehicles[0].id : null
  )
  const [selectedLadderVehicleId, setSelectedLadderVehicleId] = React.useState<string | null>(() =>
    groupRunsLadder && myLadderVehicles.length > 0 ? myLadderVehicles[0].id : null
  )

  // 선택된 차량 ID를 Set으로 변환 (기존 로직 호환)
  const selectedVehicleIds = React.useMemo(() => {
    const s = new Set<string>()
    if (selectedSkyVehicleId) s.add(selectedSkyVehicleId)
    if (selectedLadderVehicleId) s.add(selectedLadderVehicleId)
    return s
  }, [selectedSkyVehicleId, selectedLadderVehicleId])

  // 수동 입력 (차량이 없는 장비 타입용)
  const [manualSkyTonnage, setManualSkyTonnage] = React.useState("")
  const [manualLadderTonnage, setManualLadderTonnage] = React.useState("")
  const [message, setMessage] = React.useState("")

  const selectVehicle = (vehicleId: string, equipmentType: "sky" | "ladder") => {
    if (equipmentType === "sky") {
      setSelectedSkyVehicleId((prev) => (prev === vehicleId ? null : vehicleId))
    } else {
      setSelectedLadderVehicleId((prev) => (prev === vehicleId ? null : vehicleId))
    }
  }

  // 스카이 쪽 유효 여부
  const skyValid = !groupRunsSky || mySkyVehicles.some((v) => selectedVehicleIds.has(v.id)) || manualSkyTonnage.trim() !== ""
  // 사다리 쪽 유효 여부
  const ladderValid = !groupRunsLadder || myLadderVehicles.some((v) => selectedVehicleIds.has(v.id)) || manualLadderTonnage.trim() !== ""
  // 최소 1개 이상 선택/입력 필수
  const hasAnySelection = selectedVehicleIds.size > 0 || manualSkyTonnage.trim() !== "" || manualLadderTonnage.trim() !== ""

  const canSubmit = hasAnySelection && (isBothEquipment ? (skyValid || ladderValid) : true)

  const handleSubmit = () => {
    if (!user || !hasAnySelection) return

    // 선택된 차량들을 JoinRequestVehicle로 변환
    const vehicles: JoinRequestVehicle[] = []
    for (const vid of selectedVehicleIds) {
      const v = myVehicles.find((mv) => mv.id === vid)
      if (v) {
        vehicles.push({
          vehicleId: v.id,
          plateNumber: v.plateNumber,
          equipmentType: getEquipmentTypeKey(v),
          equipmentLabel: getEquipmentLabel(v),
          tonnage: v.tonnage,
        })
      }
    }
    // 수동 입력 차량 추가
    if (groupRunsSky && manualSkyTonnage.trim() && !mySkyVehicles.some((v) => selectedVehicleIds.has(v.id))) {
      vehicles.push({
        plateNumber: "(수동입력)",
        equipmentType: "sky",
        equipmentLabel: "스카이",
        tonnage: manualSkyTonnage.trim(),
      })
    }
    if (groupRunsLadder && manualLadderTonnage.trim() && !myLadderVehicles.some((v) => selectedVehicleIds.has(v.id))) {
      vehicles.push({
        plateNumber: "(수동입력)",
        equipmentType: "ladder",
        equipmentLabel: "사다리",
        tonnage: manualLadderTonnage.trim(),
      })
    }

    if (vehicles.length === 0) return

    // 대표 장비/톤수 (첫 번째 선택 기준)
    const primaryEquipment = vehicles.map((v) => v.equipmentLabel).join(", ")
    const primaryTonnage = vehicles.map((v) => v.tonnage).join(", ")

    submitJoinRequest({
      groupId: group.id,
      applicantId: user.id,
      applicantName: user.name,
      applicantPhone: user.phone || "",
      equipment: primaryEquipment,
      tonnage: primaryTonnage,
      vehicles,
      message,
    })
    alert("가입 신청이 완료되었습니다.\n방장의 승인을 기다려주세요.")
    onClose()
  }

  const groupEquipmentLabel =
    group.equipment === "sky" ? "스카이" : group.equipment === "ladder" ? "사다리" : "스카이 & 사다리"

  const renderVehicleCard = (v: Vehicle) => {
    const eqType = getEquipmentTypeKey(v)
    const isSelected = eqType === "sky" ? selectedSkyVehicleId === v.id : selectedLadderVehicleId === v.id
    return (
      <button
        key={v.id}
        onClick={() => selectVehicle(v.id, eqType)}
        className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
          isSelected
            ? "border-primary bg-primary/5"
            : "border-border bg-card"
        }`}
      >
        {/* 라디오 스타일 인디케이터 */}
        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
          isSelected ? "border-primary" : "border-muted-foreground/40"
        }`}>
          {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
        </div>
        <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
          isSelected ? "bg-primary text-primary-foreground" : "bg-muted"
        }`}>
          <Truck className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm">{v.plateNumber}</p>
          <p className="text-xs text-muted-foreground">
            {getEquipmentLabel(v)} {v.tonnage}
            {v.maxBoomLength ? ` / ${v.maxBoomLength}` : ""}
            {v.maxFloor ? ` / ${v.maxFloor}` : ""}
          </p>
        </div>
      </button>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-sm p-6 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-lg">가입 신청</h3>
          <button onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-muted-foreground mb-2">
          <strong>{group.name}</strong>에 가입을 신청합니다.
        </p>
        <p className="text-xs text-muted-foreground mb-4">
          운영장비: <span className="font-medium text-foreground">{groupEquipmentLabel}</span>
        </p>

        {group.joinCondition && (
          <div className="bg-muted p-3 rounded-lg mb-4 text-sm">
            <span className="font-medium">가입 조건:</span> {group.joinCondition}
          </div>
        )}

        {/* 차량 없음 경고 */}
        {hasNoVehicles && (
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg mb-4 text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-amber-700 dark:text-amber-400">등록된 차량이 없습니다</p>
              <p className="text-amber-600 dark:text-amber-500 text-xs mt-1">
                더보기 &gt; 차량관리에서 차량을 등록하면 자동으로 연동됩니다.
                아래에서 수동으로 입력해도 신청 가능합니다.
              </p>
            </div>
          </div>
        )}

        {/* 장비 타입별 차량 선택 섹션 */}
        {isBothEquipment ? (
          <div className="space-y-5 mb-4">
            {/* 스카이 섹션 */}
            <div>
              <label className="text-sm font-medium block mb-2">
                스카이 차량 {groupRunsSky && <span className="text-xs text-muted-foreground">(선택)</span>}
              </label>
              {mySkyVehicles.length > 0 ? (
                <div className="space-y-2">
                  {mySkyVehicles.map(renderVehicleCard)}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">등록된 스카이 차량이 없습니다</p>
                  <Input
                    placeholder="스카이 톤수 입력 (예: 1톤, 2.5톤)"
                    value={manualSkyTonnage}
                    onChange={(e) => setManualSkyTonnage(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* 사다리 섹션 */}
            <div>
              <label className="text-sm font-medium block mb-2">
                사다리 차량 {groupRunsLadder && <span className="text-xs text-muted-foreground">(선택)</span>}
              </label>
              {myLadderVehicles.length > 0 ? (
                <div className="space-y-2">
                  {myLadderVehicles.map(renderVehicleCard)}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">등록된 사다리 차량이 없습니다</p>
                  <Input
                    placeholder="사다리 톤수 입력 (예: 1톤, 2.5톤)"
                    value={manualLadderTonnage}
                    onChange={(e) => setManualLadderTonnage(e.target.value)}
                  />
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              * 장비별 대표 차량 1대를 선택합니다. 최소 1개 이상 선택해야 합니다.
            </p>
          </div>
        ) : (
          /* 단일 장비 타입 모임방 */
          <div className="space-y-3 mb-4">
            <label className="text-sm font-medium block">
              대표 차량 선택 <span className="text-destructive">*</span>
            </label>
            {(() => {
              const relevantVehicles = groupRunsSky ? mySkyVehicles : myLadderVehicles
              if (relevantVehicles.length > 0) {
                return (
                  <div className="space-y-2">
                    {relevantVehicles.map(renderVehicleCard)}
                  </div>
                )
              }
              // 매칭되는 차량이 없을 때
              const label = groupRunsSky ? "스카이" : "사다리"
              return (
                <div className="space-y-3">
                  {!hasNoVehicles && (
                    <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg text-sm">
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <p className="text-amber-700 dark:text-amber-400 text-xs">
                        이 모임방은 <strong>{label}</strong> 장비가 필요하지만, 등록된 {label} 차량이 없습니다.
                      </p>
                    </div>
                  )}
                  <Input
                    placeholder={`${label} 톤수 입력 (예: 1톤, 2.5톤)`}
                    value={groupRunsSky ? manualSkyTonnage : manualLadderTonnage}
                    onChange={(e) => groupRunsSky ? setManualSkyTonnage(e.target.value) : setManualLadderTonnage(e.target.value)}
                  />
                </div>
              )
            })()}
          </div>
        )}

        <div className="mb-4">
          <label className="text-sm font-medium mb-1 block">가입 인사 (선택)</label>
          <Textarea
            placeholder="방장에게 전할 메시지를 입력하세요"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1 bg-transparent" onClick={onClose}>
            취소
          </Button>
          <Button className="flex-1" onClick={handleSubmit} disabled={!canSubmit}>
            신청하기
          </Button>
        </div>
      </Card>
    </div>
  )
}
